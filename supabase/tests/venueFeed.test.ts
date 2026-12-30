// Venue feed (docs/SPEC_V4.md §4.Y): only accounts with a live check-in at the venue read and
// write; everyone writes with their profile (a photo is required); a reply answers a post, never a
// reply; likes are counted, never named; nothing carries an account id, a profile id or a nick.
import { randomUUID } from 'node:crypto';

import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import type {
  VenueFeedMineResponse,
  VenueFeedPageResponse,
} from '../functions/_shared/pure/api/venueFeed.ts';
import { venueChatChannel } from '../functions/_shared/pure/venueChat.ts';
import { VENUE_FEED, VENUE_FEED_BROADCAST } from '../functions/_shared/pure/venueFeed.ts';
import { deleteFixtureVenues, insertFixtureVenues } from './fixtures/venues.ts';
import {
  checkInAt,
  errorBody,
  onboarded,
  PHONES,
  setTestPhoto,
  waitForBroadcast,
  waitUntilBlocked,
} from './helpers.ts';
import { type Client, dbUrl, deleteUserByPhone, invoke, sql, userIdOf } from './local.ts';

let venue: Record<string, string> = {};
const V = 'at-anchor';
const OK = { status: 200, body: { ok: true } };
const NOT_FOUND = { status: 404, body: errorBody('not_found') };

beforeAll(async () => {
  await deleteFixtureVenues(sql);
  venue = await insertFixtureVenues(sql);
});

afterEach(async () => {
  for (const phone of PHONES) await deleteUserByPhone(phone);
});

afterAll(async () => {
  await deleteFixtureVenues(sql);
  await sql.end();
});

// Three accounts with a photo, checked in at the venue: Ayşe, Burak and Cem.
async function threeAtVenue() {
  const [a, b, c] = (await Promise.all([
    onboarded(PHONES[0], { displayName: 'Ayşe' }),
    onboarded(PHONES[1], { displayName: 'Burak' }),
    onboarded(PHONES[2], { displayName: 'Cem' }),
  ])) as [Client, Client, Client];
  for (const client of [a, b, c]) {
    await setTestPhoto(client);
    await checkInAt(client, venue, V);
  }
  return { a, b, c };
}

function feed(client: Client, body: Record<string, unknown>) {
  return invoke(client, 'venue-feed', body);
}

// Posts without waiting out the limit (the limit has its own test). Returns the post's id.
async function post(client: Client, body: string, replyTo?: string): Promise<string> {
  await sql`update public.venue_post_rate set last_sent_at = '-infinity', count = 0`;
  const res = await feed(client, {
    action: 'post',
    venueId: venue[V],
    body,
    ...(replyTo ? { replyTo } : {}),
  });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as { postId: string }).postId;
}

async function page(client: Client) {
  const res = await feed(client, { action: 'page', venueId: venue[V] });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as VenueFeedPageResponse).posts;
}

async function replies(client: Client, postId: string) {
  const res = await feed(client, { action: 'replies', postId });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as VenueFeedPageResponse).posts;
}

describe('venue feed: who reads and writes', () => {
  it('lets only accounts with a live check-in at the venue read and write, with a photo', async () => {
    const { a, b, c } = await threeAtVenue();
    await post(a, 'Merhaba mekan');
    expect((await page(b)).map((p) => p.body)).toEqual(['Merhaba mekan']);

    // Without a profile photo: reads, writes nothing.
    expect(await invoke(c, 'profile', { action: 'photo-remove' })).toEqual(OK);
    expect(await page(c)).toHaveLength(1);
    expect(await feed(c, { action: 'post', venueId: venue[V], body: 'x' })).toEqual({
      status: 409,
      body: errorBody('photo_required'),
    });

    // Another venue: nothing to read, nothing to write here.
    await checkInAt(b, venue, 'near');
    expect(await page(b)).toEqual([]);
    expect(await feed(b, { action: 'post', venueId: venue[V], body: 'x' })).toEqual({
      status: 409,
      body: errorBody('no_active_table'),
    });

    // Leaving the venue ends access at once; an expired check-in too.
    await invoke(a, 'checkin', { action: 'leave' });
    expect(await page(a)).toEqual([]);
    await sql`update public.table_sessions set expires_at = now() - interval '1 second'
              where user_id = ${await userIdOf(c)}`;
    expect(await page(c)).toEqual([]);
    expect(await sql`select 1 from public.venue_posts`).toHaveLength(1);
  });

  it('writes with the profile whatever the check-in identity, and names no account, profile id or nick', async () => {
    const { a, b } = await threeAtVenue();
    const [mine] = await sql`
      select p.public_id, p.capsule_nick, s.identity_mode
      from public.profiles p join public.table_sessions s on s.user_id = p.id
      where p.id = ${await userIdOf(a)} and s.status = 'active'
    `;
    const id = await post(a, 'Selam');
    const seen = await page(b);
    expect(seen).toEqual([
      {
        id,
        displayName: 'Ayşe',
        photoUrl: expect.stringContaining('token='),
        body: 'Selam',
        createdAt: expect.any(String),
        fromMe: false,
        likes: 0,
        liked: false,
        reaction: null,
        topReactions: [],
        replies: 0,
        quotes: 0,
        lastReply: null,
        quote: null,
        answer: null,
      },
    ]);
    expect((await page(a))[0]?.fromMe).toBe(true);
    const text = JSON.stringify(seen);
    expect(text).not.toContain(await userIdOf(a));
    expect(text).not.toContain(mine?.public_id as string);
    if (mine?.capsule_nick) expect(text).not.toContain(mine.capsule_nick as string);
  });

  it('gives no client a way to the tables or the functions', async () => {
    const { a } = await threeAtVenue();
    const id = await post(a, 'Selam');
    expect((await a.from('venue_posts').select('id')).data ?? []).toEqual([]);
    expect((await a.from('venue_post_likes').select('post_id')).data ?? []).toEqual([]);
    const called = await a.rpc('venue_feed_page_for', {
      target_user_id: await userIdOf(a),
      target_venue_id: venue[V] ?? '',
    });
    expect(called.error).not.toBeNull();
    // The own posts with their venues: the server's only (another account's venue never reaches a
    // client).
    const mineFor = await a.rpc('venue_feed_mine_for', { target_user_id: await userIdOf(a) });
    expect(mineFor.error).not.toBeNull();
    const liked = await a.rpc('venue_feed_like', {
      target_user_id: await userIdOf(a),
      target_post_id: id,
      liked: true,
      window_seconds: 10,
      window_max: 10,
    });
    expect(liked.error).not.toBeNull();
  });

  it('rejects profanity, empty and long posts, and limits the rate', async () => {
    const { a } = await threeAtVenue();
    const send = (body: string) => feed(a, { action: 'post', venueId: venue[V], body });
    expect((await send('amk bu ne')).body).toEqual(errorBody('profanity_rejected'));
    expect((await send('   ')).body).toEqual(errorBody('message_invalid'));
    expect((await send('a'.repeat(VENUE_FEED.maxLength + 1))).body).toEqual(
      errorBody('message_invalid'),
    );
    expect((await send('a'.repeat(VENUE_FEED.maxLength))).status).toBe(200);
    expect((await send('hemen bir daha')).body).toEqual(errorBody('too_soon'));
    await sql`update public.venue_post_rate
              set last_sent_at = '-infinity', count = ${VENUE_FEED.windowMax}`;
    expect((await send('çok fazla')).body).toEqual(errorBody('rate_limited'));
    expect(await sql`select 1 from public.venue_posts`).toHaveLength(1);
  });
});

describe('venue feed: one post per client id', () => {
  it('answers the same clientId with the same post and writes nothing new', async () => {
    const { a, b } = await threeAtVenue();
    const clientId = randomUUID();
    const body = { action: 'post', venueId: venue[V], body: 'bir kez', clientId };
    const first = await feed(a, body);
    expect(first.status, JSON.stringify(first.body)).toBe(200);
    // The repeat is not counted either: no too_soon.
    expect(await feed(a, body)).toEqual(first);
    expect(await page(b)).toHaveLength(1);
    expect(await feed(a, { ...body, body: 'başka' })).toEqual({
      status: 409,
      body: errorBody('client_id_reused'),
    });
  });
});

describe('venue feed: replies', () => {
  it('answers a post, never a reply; the page counts them', async () => {
    const { a, b, c } = await threeAtVenue();
    const id = await post(a, 'Bu akşam kim var?');
    const first = await post(b, 'Ben varım', id);
    await post(c, 'Ben de', id);
    await sql`update public.venue_post_rate set last_sent_at = '-infinity', count = 0`;
    expect(await feed(c, { action: 'post', venueId: venue[V], body: 'x', replyTo: first })).toEqual(
      {
        status: 409,
        body: errorBody('reply_unavailable'),
      },
    );
    expect(
      await feed(c, { action: 'post', venueId: venue[V], body: 'x', replyTo: randomUUID() }),
    ).toEqual({ status: 409, body: errorBody('reply_unavailable') });

    // Replies stay out of the page; the post counts them.
    expect(await page(a)).toEqual([expect.objectContaining({ id, replies: 2 })]);
    // venue-feed/replies, the same when sent twice.
    const listed = await replies(a, id);
    expect(listed.map((r) => [r.displayName, r.body])).toEqual([
      ['Cem', 'Ben de'],
      ['Burak', 'Ben varım'],
    ]);
    expect(await replies(a, id)).toEqual(listed);
    expect(await replies(a, randomUUID())).toEqual([]);
  });

  it('pages posts, the same when sent twice', async () => {
    const { a, b } = await threeAtVenue();
    await post(a, 'bir');
    await post(a, 'iki');
    const first = await page(b);
    expect(first.map((p) => p.body)).toEqual(['iki', 'bir']);
    expect(await page(b)).toEqual(first);
    const older = await feed(b, {
      action: 'page',
      venueId: venue[V],
      before: first[0]?.createdAt,
    });
    expect((older.body as VenueFeedPageResponse).posts.map((p) => p.body)).toEqual(['bir']);
  });
});

describe('venue feed: likes', () => {
  it('counts a like once per person, never names it, the same when sent twice', async () => {
    const { a, b, c } = await threeAtVenue();
    const id = await post(a, 'Selam');
    const heard = waitForBroadcast(a, venueChatChannel(venue[V] ?? ''), VENUE_FEED_BROADCAST);
    await heard.subscribed;
    expect(await feed(b, { action: 'like', postId: id })).toEqual(OK);
    await heard.received;
    await heard.close();
    expect(await feed(b, { action: 'like', postId: id })).toEqual(OK);
    expect(await feed(c, { action: 'like', postId: id })).toEqual(OK);
    expect(await page(b)).toEqual([expect.objectContaining({ likes: 2, liked: true })]);
    const forAuthor = await page(a);
    expect(forAuthor).toEqual([expect.objectContaining({ likes: 2, liked: false })]);
    expect(JSON.stringify(forAuthor)).not.toContain(await userIdOf(b));

    // Taken back, the same when sent twice.
    expect(await feed(b, { action: 'unlike', postId: id })).toEqual(OK);
    expect(await feed(b, { action: 'unlike', postId: id })).toEqual(OK);
    expect(await page(b)).toEqual([expect.objectContaining({ likes: 1, liked: false })]);
    expect(await feed(b, { action: 'like', postId: randomUUID() })).toEqual(NOT_FOUND);

    await sql`update public.venue_post_like_rate set count = ${VENUE_FEED.likeWindowMax}, window_started_at = now()`;
    expect((await feed(b, { action: 'like', postId: id })).body).toEqual(errorBody('rate_limited'));
  });

  it('keeps one reaction per person, replaced by another, with the three most given', async () => {
    const { a, b, c } = await threeAtVenue();
    const id = await post(a, 'Selam');
    expect(await feed(b, { action: 'like', postId: id, reaction: 'haha' })).toEqual(OK);
    expect(await feed(b, { action: 'like', postId: id, reaction: 'haha' })).toEqual(OK);
    expect(await feed(c, { action: 'like', postId: id, reaction: 'love' })).toEqual(OK);
    expect(await feed(a, { action: 'like', postId: id })).toEqual(OK);
    expect(await page(b)).toEqual([
      expect.objectContaining({
        likes: 3,
        liked: true,
        reaction: 'haha',
        topReactions: ['like', 'love', 'haha'],
      }),
    ]);
    // Another kind replaces the first; the count stays one per person.
    expect(await feed(c, { action: 'like', postId: id, reaction: 'haha' })).toEqual(OK);
    const seen = await page(a);
    expect(seen).toEqual([
      expect.objectContaining({ likes: 3, reaction: 'like', topReactions: ['haha', 'like'] }),
    ]);
    expect(JSON.stringify(seen)).not.toContain(await userIdOf(c));
    expect((await feed(b, { action: 'like', postId: id, reaction: 'yuh' })).status).toBe(400);
    expect(await feed(c, { action: 'unlike', postId: id })).toEqual(OK);
    expect(await page(c)).toEqual([
      expect.objectContaining({ likes: 2, liked: false, reaction: null }),
    ]);
  });
});

describe('venue feed: quotes and the last reply', () => {
  it('quotes a visible post of the feed, never a reply, and says when it is gone', async () => {
    const { a, b, c } = await threeAtVenue();
    const original = await post(a, 'Bu akşam kim var?');
    const reply = await post(b, 'Ben', original);
    await sql`update public.venue_post_rate set last_sent_at = '-infinity', count = 0`;
    const quoting = await feed(c, {
      action: 'post',
      venueId: venue[V],
      body: 'Ben de soruyorum',
      quoteOf: original,
      clientId: randomUUID(),
    });
    expect(quoting.status, JSON.stringify(quoting.body)).toBe(200);
    const quoteId = (quoting.body as { postId: string }).postId;

    const seen = await page(b);
    expect(seen.map((p) => [p.body, p.quotes])).toEqual([
      ['Ben de soruyorum', 0],
      ['Bu akşam kim var?', 1],
    ]);
    expect(seen[0]?.quote).toEqual({
      gone: false,
      id: original,
      displayName: 'Ayşe',
      photoUrl: expect.stringContaining('token='),
      body: 'Bu akşam kim var?',
      createdAt: expect.any(String),
    });
    expect(JSON.stringify(seen)).not.toContain(await userIdOf(a));

    // A reply is never quoted, an unknown post neither, and a reply never quotes.
    for (const target of [reply, randomUUID()]) {
      await sql`update public.venue_post_rate set last_sent_at = '-infinity', count = 0`;
      expect(
        await feed(c, { action: 'post', venueId: venue[V], body: 'x', quoteOf: target }),
      ).toEqual({ status: 409, body: errorBody('quote_unavailable') });
    }
    const both = await feed(c, {
      action: 'post',
      venueId: venue[V],
      body: 'x',
      replyTo: original,
      quoteOf: original,
    });
    expect(both.status).toBe(400);

    // Deleted: the quote is gone for everyone, and no longer counted.
    expect(await feed(a, { action: 'delete', postId: original })).toEqual(OK);
    const after = await page(b);
    expect(after.map((p) => p.id)).toEqual([quoteId]);
    expect(after[0]?.quote).toEqual({ gone: true });
  });

  // docs/SPEC_V4.md §4.Y (2 Aralık): a reply names the reply of the same post it answers.
  it('answers a reply of the same post only, and says when it is gone', async () => {
    const { a, b, c } = await threeAtVenue();
    const original = await post(a, 'Bu akşam kim var?');
    const other = await post(a, 'Başka gönderi');
    const first = await post(b, 'Ben', original);
    const elsewhere = await post(b, 'Orada', other);
    const answer = async (client: Client, extra: Record<string, unknown>) => {
      await sql`update public.venue_post_rate set last_sent_at = '-infinity', count = 0`;
      return feed(client, { action: 'post', venueId: venue[V], body: 'Ben de', ...extra });
    };
    const sent = await answer(c, { replyTo: original, answerOf: first });
    expect(sent.status, JSON.stringify(sent.body)).toBe(200);
    const answering = (sent.body as { postId: string }).postId;

    // The replies stay one list; the answering one names the answered reply, nothing more.
    const listed = await replies(a, original);
    expect(listed.map((r) => [r.id, r.answer])).toEqual([
      [answering, { gone: false, id: first, displayName: 'Burak', body: 'Ben' }],
      [first, null],
    ]);
    expect(JSON.stringify(listed)).not.toContain(await userIdOf(b));
    expect(await replies(a, original)).toEqual(listed);

    // Never a reply of another post, the post itself, an unknown one, or without replyTo.
    for (const target of [elsewhere, original, randomUUID()]) {
      expect(await answer(c, { replyTo: original, answerOf: target })).toEqual({
        status: 409,
        body: errorBody('reply_unavailable'),
      });
    }
    expect((await answer(c, { answerOf: first })).status).toBe(400);

    // Muted by the reader: gone for them only. Deleted: gone for everyone.
    expect((await feed(c, { action: 'mute', postId: first })).status).toBe(200);
    expect((await replies(c, original)).map((r) => [r.id, r.answer])).toEqual([
      [answering, { gone: true }],
    ]);
    expect((await replies(a, original))[0]?.answer).toEqual(
      expect.objectContaining({ gone: false, id: first }),
    );
    expect(await feed(b, { action: 'delete', postId: first })).toEqual(OK);
    expect((await replies(a, original)).map((r) => [r.id, r.answer])).toEqual([
      [answering, { gone: true }],
    ]);
  });

  it('hides an answered reply from its blocker or behind a hide, and is the same sent twice', async () => {
    const { a, b, c } = await threeAtVenue();
    const original = await post(a, 'Bu akşam kim var?');
    const first = await post(b, 'Ben', original);
    const answer = async (client: Client, extra: Record<string, unknown>) => {
      await sql`update public.venue_post_rate set last_sent_at = '-infinity', count = 0`;
      return feed(client, {
        action: 'post',
        venueId: venue[V],
        body: 'Ben de',
        replyTo: original,
        ...extra,
      });
    };

    // The same clientId with the same answer: the same reply; with another or none, reused.
    const clientId = randomUUID();
    const sent = await answer(c, { answerOf: first, clientId });
    expect(sent.status, JSON.stringify(sent.body)).toBe(200);
    const answering = (sent.body as { postId: string }).postId;
    expect(await answer(c, { answerOf: first, clientId })).toEqual({
      status: 200,
      body: { postId: answering },
    });
    const second = await post(a, 'Ben yokum', original);
    for (const extra of [{ answerOf: second, clientId }, { clientId }]) {
      expect(await answer(c, extra)).toEqual({
        status: 409,
        body: errorBody('client_id_reused'),
      });
    }

    // Hidden: its writer still sees it, everyone else only that it is gone; no one answers it.
    await sql`update public.venue_posts set hidden_at = now() where id = ${first}`;
    const answerOf = async (client: Client) =>
      (await replies(client, original)).find((r) => r.id === answering)?.answer;
    expect(await answerOf(a)).toEqual({ gone: true });
    expect(await answerOf(b)).toEqual({
      gone: false,
      id: first,
      displayName: 'Burak',
      body: 'Ben',
    });
    expect(await answer(a, { answerOf: first })).toEqual({
      status: 409,
      body: errorBody('reply_unavailable'),
    });
    await sql`update public.venue_posts set hidden_at = null where id = ${first}`;

    // The reader blocked the writer: gone for the reader, and not answerable by them.
    await sql`
      insert into public.blocks (blocker_id, blocked_id, blocked_alias)
      values (${await userIdOf(a)}, ${await userIdOf(b)}, 'x')
    `;
    expect(await answerOf(a)).toEqual({ gone: true });
    expect(await answer(a, { answerOf: first })).toEqual({
      status: 409,
      body: errorBody('reply_unavailable'),
    });
    await sql`delete from public.blocks`;
    // The writer blocked the reader: nothing goes on the blocked side, and they may still answer
    // (C+, the owner's decision, 4 Aralık; docs/decisions/engelleme.md).
    await sql`
      insert into public.blocks (blocker_id, blocked_id, blocked_alias)
      values (${await userIdOf(b)}, ${await userIdOf(a)}, 'x')
    `;
    expect(await answerOf(a)).toMatchObject({ gone: false, id: first });
    expect((await answer(a, { answerOf: first })).status).toBe(200);
    await sql`delete from public.blocks`;

    // Muted by the writer: not answerable by them.
    expect((await feed(a, { action: 'mute', postId: first })).status).toBe(200);
    expect(await answer(a, { answerOf: first })).toEqual({
      status: 409,
      body: errorBody('reply_unavailable'),
    });
  });

  it('carries the newest reply the reader may see', async () => {
    const { a, b, c } = await threeAtVenue();
    const id = await post(a, 'Selam');
    await post(b, 'ilk yanıt', id);
    await post(c, 'son yanıt', id);
    expect((await page(a))[0]?.lastReply).toEqual({
      displayName: 'Cem',
      photoUrl: expect.stringContaining('token='),
      body: 'son yanıt',
      createdAt: expect.any(String),
    });
    await sql`
      insert into public.blocks (blocker_id, blocked_id, blocked_alias)
      values (${await userIdOf(a)}, ${await userIdOf(c)}, 'x')
    `;
    expect((await page(a))[0]).toMatchObject({
      replies: 1,
      lastReply: { displayName: 'Burak', body: 'ilk yanıt' },
    });
  });
});

describe('venue feed: delete, report, mute and block', () => {
  it('lets the author take a post back, with its replies', async () => {
    const { a, b } = await threeAtVenue();
    const id = await post(a, 'Selam');
    const reply = await post(b, 'Merhaba', id);
    expect(await feed(b, { action: 'delete', postId: id })).toEqual(NOT_FOUND);
    expect(await feed(a, { action: 'delete', postId: id })).toEqual(OK);
    expect(await feed(a, { action: 'delete', postId: id })).toEqual(NOT_FOUND);
    expect(await page(b)).toEqual([]);
    expect(await replies(b, id)).toEqual([]);
    expect(await feed(a, { action: 'like', postId: reply })).toEqual(NOT_FOUND);
  });

  it('keeps a copy of a reported post and hides it after enough different reporters', async () => {
    const { a, b, c } = await threeAtVenue();
    const id = await post(a, 'Selam');
    const reply = await post(a, 'Kendime yanıt', id);
    // The author's own report does nothing; the answer is the same.
    expect(await feed(a, { action: 'report', postId: id, reason: 'spam' })).toEqual(OK);
    expect(
      await sql`select 1 from public.reports where venue_post_id in ${sql([id, reply])}`,
    ).toHaveLength(0);
    expect(await feed(b, { action: 'report', postId: reply, reason: 'spam' })).toEqual(OK);
    const [row] = await sql`select * from public.reports where venue_post_id = ${reply}`;
    expect(row).toMatchObject({
      target_type: 'venue_post',
      venue_post_id: reply,
      reason: 'spam',
      reporter_id: await userIdOf(b),
      reported_user_id: await userIdOf(a),
    });
    expect(
      (row?.messages_snapshot as { body: string; reported: boolean }[]).map((m) => [
        m.body,
        m.reported,
      ]),
    ).toEqual([
      ['Selam', false],
      ['Kendime yanıt', true],
    ]);
    // Still shown: one reporter. The same reporter again counts once.
    expect(await feed(b, { action: 'report', postId: reply, reason: 'spam' })).toEqual(OK);
    expect(await replies(c, id)).toHaveLength(1);
    // Enough different reporters (the number is the function's; here two): hidden from everyone
    // but its author.
    const [hidden] = await sql`
      select public.safety_report_venue_post(${await userIdOf(c)}, ${reply}, 'spam', 2) as hidden
    `;
    expect(hidden?.hidden).toBe(true);
    expect(await replies(c, id)).toEqual([]);
    expect(await replies(a, id)).toHaveLength(1);
    expect(await page(c)).toEqual([expect.objectContaining({ id, replies: 0 })]);
  });

  it('mutes the author for the muter only, shared with the chats; a block hides on the blocker side', async () => {
    const { a, b, c } = await threeAtVenue();
    const id = await post(a, 'Selam');
    await post(a, 'Yanıtım', await post(c, 'Cem yazdı'));
    expect(await feed(a, { action: 'mute', postId: id })).toEqual({
      status: 400,
      body: errorBody('bad_request'),
    });
    const muted = await feed(b, { action: 'mute', postId: id });
    expect(muted).toEqual({ status: 200, body: { muteId: expect.any(String) } });
    expect(
      await sql`select profiled, label, look from public.venue_chat_mutes
                where user_id = ${await userIdOf(b)}`,
    ).toEqual([{ profiled: true, label: 'Ayşe', look: null }]);
    // b: Ayşe's post and her reply are gone; everyone else sees them.
    expect(await page(b)).toEqual([expect.objectContaining({ body: 'Cem yazdı', replies: 0 })]);
    expect(await replies(b, id)).toEqual([]);
    expect((await page(a)).map((p) => p.body)).toEqual(['Cem yazdı', 'Selam']);
    expect((await page(c)).map((p) => p.body)).toEqual(['Cem yazdı', 'Selam']);

    await sql`
      insert into public.blocks (blocker_id, blocked_id, blocked_alias)
      values (${await userIdOf(c)}, ${await userIdOf(a)}, 'x')
    `;
    expect((await page(c)).map((p) => [p.body, p.replies])).toEqual([['Cem yazdı', 0]]);
    expect(await feed(c, { action: 'like', postId: id })).toEqual(NOT_FOUND);
    // C+ (docs/decisions/engelleme.md): nothing goes on the blocked side (rule 5).
    expect((await page(a)).map((p) => p.body)).toEqual(['Cem yazdı', 'Selam']);
  });

  // C+ (K-01, docs/decisions/engelleme.md): a post and a reply name their author's profiled
  // identity; the answer is { ok: true } whatever is found.
  it('blocks the profiled author of a post or a reply, only what the blocker can see', async () => {
    const { a, b, c } = await threeAtVenue();
    const id = await post(a, 'Selam');
    const reply = await post(b, 'Yanıt', id);
    const block = (client: Client, venuePostId: string) =>
      invoke(client, 'safety', { action: 'block', venuePostId });
    const rows = async (client: Client) =>
      sql`select blocked_alias, scope from public.blocks
          where blocker_id = ${await userIdOf(client)} order by blocked_alias`;

    // Oneself and an unknown post: nothing written, the same answer.
    expect(await block(a, id)).toEqual(OK);
    expect(await block(a, randomUUID())).toEqual(OK);
    expect(await rows(a)).toEqual([]);

    // Sent twice, one row. A reply first: under a blocked post it is no longer seen.
    expect(await block(c, reply)).toEqual(OK);
    expect(await block(c, id)).toEqual(OK);
    expect(await block(c, id)).toEqual(OK);
    expect(await rows(c)).toEqual([
      { blocked_alias: 'Ayşe', scope: 'profiled' },
      { blocked_alias: 'Burak', scope: 'profiled' },
    ]);
    expect(await page(c)).toEqual([]);
    // Nothing goes on the blocked side.
    expect((await page(a)).map((p) => [p.body, p.replies])).toEqual([['Selam', 1]]);
    expect((await replies(b, id)).map((p) => p.body)).toEqual(['Yanıt']);

    // Away from the venue: nothing to see, nothing written.
    expect((await invoke(b, 'checkin', { action: 'leave' })).status).toBe(200);
    expect(await block(b, id)).toEqual(OK);
    expect(await rows(b)).toEqual([]);
  });
});

// docs/SPEC_V4.md §4.Y: the profile behind a post and a friend request from it, as the venue chat's.
describe('venue feed: the profile and a friend request from a post', () => {
  const profile = (client: Client, venuePostId: string) =>
    invoke(client, 'profile', { action: 'get', venuePostId });
  const request = (client: Client, venuePostId: string) =>
    invoke(client, 'friends', { action: 'request', venuePostId });

  it('opens the profile to someone at the venue, never the profile id, and to nobody else', async () => {
    const { a, b, c } = await threeAtVenue();
    const id = await post(a, 'Selam');
    const reply = await post(a, 'Yanıt', id);
    for (const postId of [id, reply]) {
      const seen = await profile(b, postId);
      expect(seen.status, JSON.stringify(seen.body)).toBe(200);
      expect(seen.body).toMatchObject({ displayName: 'Ayşe', photoUrl: expect.any(String) });
      expect(JSON.stringify(seen.body)).not.toMatch(/public_?id|kapsul|alias/i);
    }
    // Unknown, blocked by the reader, deleted, and after leaving the venue: the same answer.
    expect(await profile(b, randomUUID())).toEqual(NOT_FOUND);
    await sql`
      insert into public.blocks (blocker_id, blocked_id, blocked_alias)
      values (${await userIdOf(c)}, ${await userIdOf(a)}, 'x')
    `;
    expect(await profile(c, id)).toEqual(NOT_FOUND);
    await sql`delete from public.blocks`;
    // The blocked side loses nothing (C+, rule 5): the blocker's post still opens for them.
    await sql`
      insert into public.blocks (blocker_id, blocked_id, blocked_alias)
      values (${await userIdOf(a)}, ${await userIdOf(c)}, 'x')
    `;
    expect((await profile(c, id)).status).toBe(200);
    await sql`delete from public.blocks`;
    expect((await invoke(b, 'checkin', { action: 'leave' })).status).toBe(200);
    expect(await profile(b, id)).toEqual(NOT_FOUND);
    expect(await feed(a, { action: 'delete', postId: id })).toEqual(OK);
    expect(await profile(c, id)).toEqual(NOT_FOUND);
  });

  it('answers the same for a hidden post and a reply whose post is gone', async () => {
    const { a, b } = await threeAtVenue();
    const hidden = await post(a, 'Gizli');
    const parent = await post(a, 'Üst');
    const reply = await post(a, 'Yanıt', parent);
    await sql`update public.venue_posts set hidden_at = now() where id = ${hidden}`;
    await sql`update public.venue_posts set deleted_at = now() where id = ${parent}`;
    for (const postId of [hidden, reply]) {
      expect(await profile(b, postId)).toEqual(NOT_FOUND);
      expect(await request(b, postId)).toEqual(OK);
    }
    expect(await sql`select 1 from public.friend_requests`).toHaveLength(0);
    expect(await sql`select 1 from public.friend_presses`).toHaveLength(0);
  });

  it('sends a request named after the venue, says ok whatever happens, and tells a friend', async () => {
    const { a, b, c } = await threeAtVenue();
    const id = await post(a, 'Selam');
    const [aId, bId] = await Promise.all([userIdOf(a), userIdOf(b)]);
    expect(await request(b, id)).toEqual(OK);
    expect(await request(b, id)).toEqual(OK);
    expect(
      await sql`
      select source, venue_chat_context ->> 'venueName' as venue,
             venue_chat_context ->> 'fromName' as "from"
      from public.friend_requests where from_user_id = ${bId} and to_user_id = ${aId}
    `,
    ).toEqual([{ source: 'venue_chat', venue: 'Test Kafe Çapa', from: 'Burak' }]);
    // The sender's "Gönderdiğin" shows it waiting.
    const sent = await invoke(b, 'friends', { action: 'sent' });
    expect((sent.body as { sent: { name: string }[] }).sent.map((x) => x.name)).toEqual(['Ayşe']);

    // One's own post, an unknown one and one across a block: ok, nothing written.
    expect(await request(a, id)).toEqual(OK);
    expect(await request(c, randomUUID())).toEqual(OK);
    await sql`
      insert into public.blocks (blocker_id, blocked_id, blocked_alias)
      values (${aId}, ${await userIdOf(c)}, 'x')
    `;
    expect(await request(c, id)).toEqual(OK);
    await sql`delete from public.blocks`;
    expect(await sql`select 1 from public.friend_requests`).toHaveLength(1);

    // The author asking back makes them friends; then it says so.
    const back = await post(b, 'Ben de');
    expect(await request(a, back)).toEqual(OK);
    expect(await sql`select source from public.friendships`).toEqual([{ source: 'request' }]);
    expect(await request(b, id)).toEqual({ status: 409, body: errorBody('already_friends') });
    // A friend's profile carries the profile id (rule 4).
    expect((await profile(b, id)).body).toHaveProperty('friendPublicId');
  });
});

describe('venue feed: posts do not expire, deleted ones go for good', () => {
  it('keeps an old post with its replies and likes', async () => {
    const { a, b } = await threeAtVenue();
    const old = await post(a, 'eski');
    await post(b, 'eskiye yanıt', old);
    expect(await feed(b, { action: 'like', postId: old })).toEqual(OK);
    await post(a, 'yeni');
    await sql`update public.venue_posts set created_at = now() - interval '3 days' where id = ${old}`;
    await sql`select private.delete_old_venue_feed(${VENUE_FEED.keepHours})`;
    expect((await page(b)).map((p) => p.body)).toEqual(['yeni', 'eski']);
    expect(await replies(b, old)).toHaveLength(1);
    expect(await sql`select 1 from public.venue_post_likes`).toHaveLength(1);
  });

  it('tells others only the day of a post older than a day, and pages through one day', async () => {
    const { a, b } = await threeAtVenue();
    const old = await post(a, 'eski');
    const older = await post(a, 'daha eski');
    const reply = await post(a, 'yanıt', old);
    await post(a, 'yeni');
    // Three posts of one day, three days ago, at 15:20, 15:10 and (the reply) 15:30 in Istanbul.
    const day = await sql<{ at: Date }[]>`
      select date_trunc('day', now(), 'Europe/Istanbul') - interval '3 days' as at`;
    const start = day[0]?.at as Date;
    const at = (minutes: number) => new Date(start.getTime() + (15 * 60 + minutes) * 60_000);
    await sql`update public.venue_posts set created_at = ${at(20)} where id = ${old}`;
    await sql`update public.venue_posts set created_at = ${at(10)} where id = ${older}`;
    await sql`update public.venue_posts set created_at = ${at(30)} where id = ${reply}`;

    const seen = await page(b);
    expect(seen.map((p) => p.body)).toEqual(['yeni', 'eski', 'daha eski']);
    expect(seen.slice(1).map((p) => Date.parse(p.createdAt))).toEqual([
      start.getTime(),
      start.getTime(),
    ]);
    expect(Date.parse(seen[1]?.lastReply?.createdAt ?? '')).toBe(start.getTime());
    expect((await replies(b, old)).map((p) => Date.parse(p.createdAt))).toEqual([start.getTime()]);
    // The author reads the time.
    expect((await page(a)).slice(1).map((p) => Date.parse(p.createdAt))).toEqual([
      at(20).getTime(),
      at(10).getTime(),
    ]);

    // From a post on: the rest of the same day. A time alone cannot be used to find the hour.
    const from = async (body: Record<string, unknown>) =>
      (
        (await feed(b, { action: 'page', venueId: venue[V], ...body }))
          .body as VenueFeedPageResponse
      ).posts.map((p) => p.body);
    const before = seen[1]?.createdAt;
    expect(await from({ before, beforeId: old })).toEqual(['daha eski']);
    expect(await from({ before })).toEqual([]);
    for (const minutes of [5, 15, 25]) {
      expect(await from({ before: at(minutes).toISOString() })).toEqual(['eski', 'daha eski']);
    }
  });

  it('keeps a post when its check-in is deleted 90 days after it ended', async () => {
    const { a, b } = await threeAtVenue();
    const kept = await post(a, 'kalır');
    await sql`update public.table_sessions
              set status = 'ended', ended_at = now() - interval '91 days'
              where user_id = ${await userIdOf(a)}`;
    await sql`select private.delete_old_checkins()`;
    expect(
      await sql`select 1 from public.table_sessions where user_id = ${await userIdOf(a)}`,
    ).toHaveLength(0);
    expect(await sql`select session_id from public.venue_posts where id = ${kept}`).toEqual([
      { session_id: null },
    ]);
    expect((await page(b)).map((p) => p.body)).toEqual(['kalır']);
  });

  it('removes a deleted post with its replies and likes a day on; a quote of it reads as gone', async () => {
    const { a, b, c } = await threeAtVenue();
    const gone = await post(a, 'silinecek');
    await post(b, 'yanıt', gone);
    expect(await feed(b, { action: 'like', postId: gone })).toEqual(OK);
    await sql`update public.venue_post_rate set last_sent_at = '-infinity', count = 0`;
    const quoting = await feed(c, {
      action: 'post',
      venueId: venue[V],
      body: 'alıntı',
      quoteOf: gone,
    });
    expect(quoting.status, JSON.stringify(quoting.body)).toBe(200);
    expect(await feed(a, { action: 'delete', postId: gone })).toEqual(OK);
    // Not yet a day: the row waits (the report copies and a quote still point at it).
    await sql`select private.delete_old_venue_feed(${VENUE_FEED.keepHours})`;
    expect(await sql`select 1 from public.venue_posts where id = ${gone}`).toHaveLength(1);
    await sql`update public.venue_posts
              set deleted_at = now() - make_interval(hours => ${VENUE_FEED.keepHours + 1})
              where id = ${gone}`;
    await sql`update public.venue_post_rate
              set last_sent_at = now() - make_interval(hours => ${VENUE_FEED.keepHours + 1})`;
    await sql`select private.delete_old_venue_feed(${VENUE_FEED.keepHours})`;
    expect(await sql`select body from public.venue_posts order by body`).toEqual([
      { body: 'alıntı' },
    ]);
    expect(await sql`select 1 from public.venue_post_likes`).toHaveLength(0);
    expect(await sql`select 1 from public.venue_post_rate`).toHaveLength(0);
    expect((await page(b))[0]?.quote).toEqual({ gone: true });
  });
});

describe('venue feed: the day’s count beside the word', () => {
  async function today(client: Client, before?: string) {
    const res = await feed(client, {
      action: 'page',
      venueId: venue[V],
      ...(before ? { before } : {}),
    });
    return (res.body as VenueFeedPageResponse).today;
  }

  it('counts the posts of 24 hours the reader’s own page shows, never a reply, on the first page only', async () => {
    const { a, b, c } = await threeAtVenue();
    expect(await today(b)).toBe(0);
    const old = await post(a, 'eski');
    await sql`update public.venue_posts set created_at = now() - interval '25 hours' where id = ${old}`;
    const id = await post(a, 'yeni');
    await post(c, 'yanıt', id);
    await post(c, 'Cem yazdı');
    expect(await today(b)).toBe(2);
    expect(await today(b, new Date().toISOString())).toBeUndefined();
    // Muted for b only: their number is their page's, nobody else's changes.
    await feed(b, { action: 'mute', postId: id });
    expect(await today(b)).toBe(1);
    expect(await today(a)).toBe(2);
    expect(await today(c)).toBe(2);
  });

  it('is the server’s only', async () => {
    const { a } = await threeAtVenue();
    const called = await a.rpc('venue_feed_today_for', {
      target_user_id: await userIdOf(a),
      target_venue_id: venue[V] ?? '',
    });
    expect(called.error).not.toBeNull();
  });
});

describe('venue feed: the own posts', () => {
  async function mine(client: Client, before?: string) {
    const res = await feed(client, { action: 'mine', ...(before ? { before } : {}) });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return (res.body as VenueFeedMineResponse).posts;
  }

  it('gives the author their own posts with the venue, nobody else’s, the same when sent twice', async () => {
    const { a, b } = await threeAtVenue();
    const first = await post(a, 'ilk');
    await post(a, 'ilke yanıt', first);
    const second = await post(a, 'ikinci');
    await post(b, 'Burak yazdı');
    expect(await feed(b, { action: 'like', postId: second })).toEqual(OK);
    await post(b, 'ikinciye yanıt', second);
    await sql`update public.venue_post_rate set last_sent_at = '-infinity', count = 0`;
    const quoting = await feed(b, {
      action: 'post',
      venueId: venue[V],
      body: 'alıntı',
      quoteOf: second,
      clientId: randomUUID(),
    });
    expect(quoting.status, JSON.stringify(quoting.body)).toBe(200);

    const own = await mine(a);
    // Posts only, newest first, the venue's name with each; replies are counted, never listed.
    expect(own.map((p) => p.body)).toEqual(['ikinci', 'ilk']);
    const [venueRow] = await sql<{ name: string }[]>`
      select name from public.venues where id = ${venue[V] ?? ''}`;
    expect(own[0]).toMatchObject({
      id: second,
      venueId: venue[V],
      venueName: venueRow?.name,
      likes: 1,
      replies: 1,
      // As the feed draws them: the author's own reaction, the top three, the shown quotes.
      reaction: null,
      topReactions: ['like'],
      quotes: 1,
    });
    expect(Object.keys(own[0] ?? {}).sort()).toEqual(
      [
        'body',
        'createdAt',
        'id',
        'likes',
        'quotes',
        'reaction',
        'replies',
        'topReactions',
        'venueId',
        'venueName',
      ].sort(),
    );
    expect(await mine(a)).toEqual(own);
    expect((await mine(a, own[0]?.createdAt)).map((p) => p.body)).toEqual(['ilk']);
    // Another reader gets only their own.
    expect((await mine(b)).map((p) => p.body)).toEqual(['alıntı', 'Burak yazdı']);
  });

  it('drops a deleted post, keeps an old one, and needs no check-in', async () => {
    const { a } = await threeAtVenue();
    const gone = await post(a, 'silinecek');
    const old = await post(a, 'eski');
    await post(a, 'kalan');
    expect(await feed(a, { action: 'delete', postId: gone })).toEqual(OK);
    await sql`update public.venue_posts set created_at = now() - interval '3 days' where id = ${old}`;
    await sql`update public.table_sessions set status = 'ended', ended_at = now() where ended_at is null`;
    expect((await mine(a)).map((p) => p.body)).toEqual(['kalan', 'eski']);
  });

  // The owner's call, 17 Aralık: one's own post takes a reaction away from the venue; anyone
  // else's still needs the check-in.
  it('lets the author react to their own post away from the venue, nobody else’s', async () => {
    const { a, b } = await threeAtVenue();
    const own = await post(a, 'benim');
    const theirs = await post(b, 'onun');
    await sql`update public.table_sessions set status = 'ended', ended_at = now()
              where user_id = ${await userIdOf(a)} and ended_at is null`;
    expect(await feed(a, { action: 'like', postId: own, reaction: 'haha' })).toEqual(OK);
    expect((await mine(a))[0]).toMatchObject({ reaction: 'haha', likes: 1 });
    expect(await feed(a, { action: 'unlike', postId: own })).toEqual(OK);
    expect((await mine(a))[0]).toMatchObject({ reaction: null, likes: 0 });
    expect(await feed(a, { action: 'like', postId: theirs })).toEqual(NOT_FOUND);
    await sql`update public.venue_posts set hidden_at = now() where id = ${theirs}`;
    expect(await feed(a, { action: 'like', postId: theirs })).toEqual(NOT_FOUND);
    expect(await sql`select 1 from public.venue_post_likes`).toHaveLength(0);
  });
});

describe('locks (rule 10)', () => {
  // table_sessions → venue_post_rate → venue_posts: a post waits on the check-in before it
  // touches the rate row.
  it('locks the check-in before the rate row when posting', async () => {
    const { a } = await threeAtVenue();
    await post(a, 'ilk');
    await sql`update public.venue_post_rate set last_sent_at = '-infinity', count = 0`;
    const userId = await userIdOf(a);
    const holder = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const writer = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      let written: Promise<unknown> = Promise.resolve();
      await holder.begin(async (tx) => {
        await tx`select id from public.table_sessions
                 where user_id = ${userId} and status = 'active' for update`;
        written = writer`
          select replayed from public.venue_feed_post_once(
            ${userId}, ${venue[V] ?? ''}, 'ikinci', 0, 600, 10)
        `
          .execute()
          .catch((err: unknown) => err);
        await waitUntilBlocked('venue_feed_post_once');
        // While it waits on the check-in, the rate row is not locked.
        await tx`set local lock_timeout = '1s'`;
        await tx`select user_id from public.venue_post_rate where user_id = ${userId} for update`;
      });
      expect(await written).toEqual([{ replayed: false }]);
    } finally {
      await Promise.all([holder.end(), writer.end()]);
    }
  });

  // table_sessions → venue_post_like_rate → venue_posts → venue_post_likes: a like waits on the
  // check-in before it touches the post.
  it('locks the check-in before the post when liking', async () => {
    const { a, b } = await threeAtVenue();
    const id = await post(a, 'Selam');
    const userId = await userIdOf(b);
    const holder = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const liker = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      let liked: Promise<unknown> = Promise.resolve();
      await holder.begin(async (tx) => {
        await tx`select id from public.table_sessions
                 where user_id = ${userId} and status = 'active' for update`;
        liked = liker`select changed from public.venue_feed_like(${userId}, ${id}, true, 10, 20)`
          .execute()
          .catch((err: unknown) => err);
        await waitUntilBlocked('venue_feed_like');
        // While it waits on the check-in, the post is not locked.
        await tx`set local lock_timeout = '1s'`;
        await tx`select id from public.venue_posts where id = ${id} for update`;
      });
      expect(await liked).toEqual([{ changed: true }]);
    } finally {
      await Promise.all([holder.end(), liker.end()]);
    }
  });

  // table_sessions → venue_posts → venue_post_reports → reports: a report waits on the check-in
  // before it touches the post.
  it('locks the check-in before the post when reporting', async () => {
    const { a, b } = await threeAtVenue();
    const id = await post(a, 'Selam');
    const userId = await userIdOf(b);
    const holder = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const reporter = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      let reported: Promise<unknown> = Promise.resolve();
      await holder.begin(async (tx) => {
        await tx`select id from public.table_sessions
                 where user_id = ${userId} and status = 'active' for update`;
        reported = reporter`
          select public.safety_report_venue_post(${userId}, ${id}, 'spam', 3) as hidden
        `
          .execute()
          .catch((err: unknown) => err);
        await waitUntilBlocked('safety_report_venue_post');
        // While it waits on the check-in, the post is not locked.
        await tx`set local lock_timeout = '1s'`;
        await tx`select id from public.venue_posts where id = ${id} for update`;
      });
      expect(await reported).toEqual([{ hidden: false }]);
      expect(await sql`select 1 from public.reports where venue_post_id = ${id}`).toHaveLength(1);
    } finally {
      await Promise.all([holder.end(), reporter.end()]);
    }
  });
  // friends_request_venue_post: the pair, then the press and the request; no check-in and no post
  // is locked (the feed's own chain starts at the check-in).
  it('asks from a post only after taking the pair, locking no check-in and no post', async () => {
    const { a, b } = await threeAtVenue();
    const id = await post(a, 'Selam');
    const [aId, bId] = await Promise.all([userIdOf(a), userIdOf(b)]);
    const [request] = await sql`
      insert into public.friend_requests (from_user_id, to_user_id, source, venue_chat_context)
      values (${aId}, ${bId}, 'venue_chat', ${sql.json({ venueName: 'X' })})
      returning id
    `;

    const pair = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const asking = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      let asked: Promise<unknown> = Promise.resolve();
      await pair.begin(async (tx) => {
        await tx`select private.lock_pair(${aId}, ${bId})`;
        asked = asking`
          select outcome from public.friends_request_venue_post(${bId}, ${id}, 10)
        `
          .execute()
          .catch((err: unknown) => err);
        await waitUntilBlocked('friends_request_venue_post');
        await tx`set local lock_timeout = '2s'`;
        // It waits for the pair holding nothing: the other side's request, both check-ins and
        // the post are free.
        expect(
          await tx`select id from public.friend_requests where id = ${request?.id} for update`,
        ).toHaveLength(1);
        expect(
          await tx`
            select id from public.table_sessions where user_id in ${tx([aId, bId])}
            for no key update
          `,
        ).not.toHaveLength(0);
        expect(
          await tx`select id from public.venue_posts where id = ${id} for update`,
        ).toHaveLength(1);
      });
      // The author had asked first: the press from the post makes them friends.
      expect(await asked).toEqual([{ outcome: 'friendship_created' }]);
    } finally {
      await Promise.all([pair.end(), asking.end()]);
    }
  });

  // C+ (K-01): the block from a post takes the pair first, then the friendship; no check-in and
  // no post.
  it('blocks from a post only after taking the pair, locking no check-in and no post', async () => {
    const { a, b } = await threeAtVenue();
    const id = await post(a, 'Selam');
    const [aId, bId] = await Promise.all([userIdOf(a), userIdOf(b)]);
    await sql`select private.make_friends(${aId}, ${bId}, 'request')`;

    const pair = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const blocking = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      let blocked: Promise<unknown> = Promise.resolve();
      await pair.begin(async (tx) => {
        await tx`select private.lock_pair(${aId}, ${bId})`;
        blocked = blocking`select public.safety_block_venue_post(${bId}, ${id}) as wrote`
          .execute()
          .catch((err: unknown) => err);
        await waitUntilBlocked('safety_block_venue_post');
        await tx`set local lock_timeout = '2s'`;
        expect(
          await tx`select 1 from public.friendships where ${aId} in (user_a, user_b) for update`,
        ).toHaveLength(1);
        expect(
          await tx`
            select id from public.table_sessions where user_id in ${tx([aId, bId])}
            for no key update
          `,
        ).not.toHaveLength(0);
        expect(
          await tx`select id from public.venue_posts where id = ${id} for update`,
        ).toHaveLength(1);
      });
      expect(await blocked).toEqual([{ wrote: true }]);
      expect(
        await sql`select 1 from public.friendships where ${aId} in (user_a, user_b)`,
      ).toHaveLength(0);
    } finally {
      await Promise.all([pair.end(), blocking.end()]);
    }
  });
});
