// The venue feed's phone notifications (docs/SPEC_V4.md §4.Y, §4.AB; P2): a reply, a reply to a
// reply, a quote and a reaction go to the owner of the post or reply, format 2 only, under "Akış",
// only while the owner is checked in at the venue; never from a muted identity, across a block or
// for one's own. A reaction's card is updated at most once in 15 minutes. Who left which reaction
// only the owner reads. No venue name anywhere.
import { randomUUID } from 'node:crypto';

import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import type { PushFetchResponse } from '../functions/_shared/pure/api/push.ts';
import type { VenueFeedReactionsResponse } from '../functions/_shared/pure/api/venueFeed.ts';
import { deleteFixtureVenues, FIXTURE_VENUES, insertFixtureVenues } from './fixtures/venues.ts';
import { setTestPhoto, waitUntilBlocked } from './helpers.ts';
import { dbUrl, deleteUserByPhone, invoke, sql } from './local.ts';
import { checkIn, person, type Person, TABLE_PHONES } from './people.ts';
import { waitUntil } from './refusal.ts';

let venue: Record<string, string> = {};

beforeAll(async () => {
  await deleteFixtureVenues(sql);
  venue = await insertFixtureVenues(sql);
});

afterEach(async () => {
  for (const phone of TABLE_PHONES) await deleteUserByPhone(phone);
});

afterAll(async () => {
  await deleteFixtureVenues(sql);
  await sql.end();
});

const OK = { status: 200, body: { ok: true } };
const VENUE_NAMES = FIXTURE_VENUES.map((v) => v.name);

// Phone n at the venue, with a photo (the feed needs one) and a format-2 device key.
async function atVenue(n: number): Promise<Person & { key: string }> {
  const p = await person(venue, n);
  await setTestPhoto(p.client);
  const res = await invoke(p.client, 'account', {
    action: 'register-push',
    token: `ExponentPushToken[feed-push-${n}]`,
    format: 2,
  });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return { ...p, key: (res.body as { deviceKey: string }).deviceKey };
}

const feed = (p: Person, body: Record<string, unknown>) => invoke(p.client, 'venue-feed', body);

async function post(p: Person, body: string, extra: Record<string, unknown> = {}): Promise<string> {
  await sql`update public.venue_post_rate set last_sent_at = '-infinity', count = 0`;
  const res = await feed(p, { action: 'post', venueId: venue['at-anchor'], body, ...extra });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as { postId: string }).postId;
}

async function react(p: Person, postId: string, reaction: string) {
  expect(await feed(p, { action: 'like', postId, reaction })).toEqual(OK);
}

async function outboxOf(p: Person) {
  return sql`
    select id, kind, group_key, content, subject from public.push_outbox
    where user_id = ${p.userId} order by created_at
  `;
}

async function waitForOutbox(p: Person, count = 1): Promise<void> {
  const came = await waitUntil(async () => (await outboxOf(p)).length >= count, 10_000, 100);
  expect(came, 'push_outbox row').toBe(true);
}

// Nothing came: a notification goes right after the response, well within this.
const settle = () => new Promise((resolve) => setTimeout(resolve, 1500));

async function fetched(p: Person & { key: string }): Promise<PushFetchResponse> {
  const res = await invoke(p.client, 'push', { action: 'fetch', deviceKey: p.key });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body as PushFetchResponse;
}

describe('replies and quotes (§4.Y)', () => {
  it('tells the owner who replied, with the reply and the own post, and no venue', async () => {
    const [a, b] = await Promise.all([atVenue(0), atVenue(1)]);
    const root = await post(a, 'Bu akşam canlı müzik var mı?');
    const reply = await post(b, 'haha aynen, saat 9da', { replyTo: root });
    await waitForOutbox(a);
    const { items, lock } = await fetched(a);
    expect(items).toEqual([
      expect.objectContaining({
        kind: 'akis_yanit',
        channel: 'feed',
        group: `feed:${root}`,
        title: 'Kişi 1 gönderine yanıt verdi',
        body: 'haha aynen, saat 9da',
        context: 'Bu akşam canlı müzik var mı?',
        actions: ['reply'],
        ref: reply,
        open: 'post',
        post: root,
        person: { name: 'Kişi 1', photoUrl: expect.stringContaining('token='), anonymous: false },
      }),
    ]);
    expect(lock.feed).toEqual({ title: 'Akış', body: 'Gönderine yeni bir yanıt var' });
    for (const name of VENUE_NAMES) expect(JSON.stringify(items)).not.toContain(name);
    // The writer gets nothing for their own reply.
    await settle();
    expect(await outboxOf(b)).toEqual([]);
  });

  it('tells the answered reply’s owner and the post’s owner, each once', async () => {
    const [a, b, c] = await Promise.all([atVenue(0), atVenue(1), atVenue(2)]);
    const root = await post(a, 'Soru');
    const first = await post(b, 'kapıda sıra var mı?', { replyTo: root });
    await waitForOutbox(a);
    await post(c, 'ben de oradayım', { replyTo: root, answerOf: first });
    await waitForOutbox(b);
    await waitForOutbox(a, 2);
    const [toB] = (await fetched(b)).items;
    expect(toB).toMatchObject({
      title: 'Kişi 2 yanıtına yanıt verdi',
      context: 'Sen: kapıda sıra var mı?',
      group: `feed:${first}`,
      post: root,
    });
    expect((await fetched(a)).items.map((i) => i.title)).toEqual([
      'Kişi 1 gönderine yanıt verdi',
      'Kişi 2 gönderine yanıt verdi',
    ]);
  });

  it('tells the owner of a quoted post', async () => {
    const [a, b] = await Promise.all([atVenue(0), atVenue(1)]);
    const root = await post(a, 'Bu akşam canlı müzik var mı?');
    const quote = await post(b, 'bunu herkes sormuş', { quoteOf: root });
    await waitForOutbox(a);
    expect((await fetched(a)).items).toEqual([
      expect.objectContaining({
        kind: 'akis_alinti',
        title: 'Kişi 1 gönderini alıntıladı',
        body: 'bunu herkes sormuş',
        context: 'Bu akşam canlı müzik var mı?',
        post: quote,
        actions: [],
      }),
    ]);
  });

  it('sends nothing away from the venue, from a muted writer, or with Akış off', async () => {
    const [a, b, c] = await Promise.all([atVenue(0), atVenue(1), atVenue(2)]);
    const root = await post(a, 'Soru');

    // Akış off.
    expect(await invoke(a.client, 'profile', { action: 'update', notifyFeed: false })).toEqual(OK);
    await post(b, 'bir', { replyTo: root });
    await invoke(a.client, 'profile', { action: 'update', notifyFeed: true });

    // Muted: c's posts are hidden for a.
    const cPost = await post(c, 'merhaba');
    expect((await feed(a, { action: 'mute', postId: cPost })).status).toBe(200);
    await post(c, 'iki', { replyTo: root });
    await settle();
    expect(await outboxOf(a)).toEqual([]);

    // Away from the venue: the writer's name reaches only the people there (rule 4).
    await checkIn(a.client, venue, 'near');
    await post(b, 'üç', { replyTo: root });
    await settle();
    expect(await outboxOf(a)).toEqual([]);
  });

  it('sends nothing to an older app', async () => {
    const [a, b] = await Promise.all([atVenue(0), atVenue(1)]);
    expect(
      await invoke(a.client, 'account', {
        action: 'register-push',
        token: 'ExponentPushToken[feed-push-old]',
      }),
    ).toEqual(OK);
    const root = await post(a, 'Soru');
    await post(b, 'yanıt', { replyTo: root });
    await settle();
    expect(await outboxOf(a)).toEqual([]);
  });
});

describe('reactions (§4.Y)', () => {
  it('names one reaction, updates the one card at most every 15 minutes, and names the people', async () => {
    const [a, b, c] = await Promise.all([atVenue(0), atVenue(1), atVenue(2)]);
    const root = await post(a, 'Bu akşam canlı müzik var mı?');
    await react(b, root, 'haha');
    await waitForOutbox(a);
    expect((await fetched(a)).items).toEqual([
      expect.objectContaining({
        kind: 'akis_ifade',
        group: `reaction:${root}`,
        title: 'Kişi 1 gönderine Kahkaha bıraktı',
        body: 'Bu akşam canlı müzik var mı?',
        post: root,
      }),
    ]);

    // Within 15 minutes: no new card.
    await react(c, root, 'love');
    await settle();
    expect(await outboxOf(a)).toHaveLength(1);

    // After it: the card is replaced, naming both, newest first.
    await sql`update public.push_marks set sent_at = now() - interval '16 minutes'
              where user_id = ${a.userId}`;
    await react(c, root, 'wow');
    const replaced = await waitUntil(
      async () => (await outboxOf(a)).some((r) => r.content.title.startsWith('Kişi 2 ve')),
      10_000,
      100,
    );
    expect(replaced).toBe(true);
    const rows = await outboxOf(a);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.content.title).toBe('Kişi 2 ve Kişi 1 gönderine ifade bıraktı');
  });

  it('says nothing for one’s own reaction or a taken-back one', async () => {
    const [a, b] = await Promise.all([atVenue(0), atVenue(1)]);
    const root = await post(a, 'Soru');
    await react(a, root, 'like');
    expect(await feed(b, { action: 'unlike', postId: root })).toEqual(OK);
    await settle();
    expect(await outboxOf(a)).toEqual([]);
  });

  it('lists who left which reaction to the owner only, without an account id', async () => {
    const [a, b, c] = await Promise.all([atVenue(0), atVenue(1), atVenue(2)]);
    const root = await post(a, 'Soru');
    await react(b, root, 'haha');
    await react(c, root, 'love');
    const res = await feed(a, { action: 'reactions', postId: root });
    expect(res.status).toBe(200);
    const list = res.body as VenueFeedReactionsResponse;
    expect(list.total).toBe(2);
    expect(list.reactions.map((r) => [r.displayName, r.reaction])).toEqual([
      ['Kişi 2', 'love'],
      ['Kişi 1', 'haha'],
    ]);
    const text = JSON.stringify(list);
    for (const p of [b, c]) {
      expect(text).not.toContain(p.userId);
      expect(text).not.toContain(p.sessionId);
    }
    // Anyone else: empty, as if there were none.
    expect(await feed(b, { action: 'reactions', postId: root })).toEqual({
      status: 200,
      body: { reactions: [], total: 0 },
    });
    // The owner away from the venue still reads it (the owner's call, 17 Aralık: the profile's own
    // posts are read anywhere); the reaction push does not go there (above).
    await checkIn(a.client, venue, 'near');
    const away = (await feed(a, { action: 'reactions', postId: root })).body as typeof list;
    expect(away.total).toBe(2);
    // From there only the day: the minute would tell that a named person is at the venue now.
    const [day] = await sql`select date_trunc('day', now(), 'Europe/Istanbul') as at`;
    expect(new Set(away.reactions.map((r) => Date.parse(r.createdAt)))).toEqual(
      new Set([(day?.at as Date).getTime()]),
    );
  });
});

describe('checked again at push/fetch (§4.AB)', () => {
  it('drops a feed notification once the owner left, the reply went or its writer is blocked', async () => {
    const [a, b] = await Promise.all([atVenue(0), atVenue(1)]);
    const root = await post(a, 'Soru');
    const reply = await post(b, 'yanıt', { replyTo: root });
    await waitForOutbox(a);

    await sql`insert into public.blocks (blocker_id, blocked_id, blocked_alias)
              values (${a.userId}, ${b.userId}, 'x')`;
    expect((await fetched(a)).items).toEqual([]);
    await sql`delete from public.blocks`;

    await post(b, 'yine', { replyTo: root });
    await waitForOutbox(a);
    expect(await feed(b, { action: 'delete', postId: reply })).toEqual(OK);
    expect((await fetched(a)).items.map((i) => i.body)).toEqual(['yine']);

    await checkIn(a.client, venue, 'near');
    expect((await fetched(a)).items).toEqual([]);
    expect(await outboxOf(a)).toEqual([]);
  });

  it('drops a reaction card once its reaction is taken back, or the own post went', async () => {
    const [a, b, c] = await Promise.all([atVenue(0), atVenue(1), atVenue(2)]);
    const root = await post(a, 'Soru');
    await react(b, root, 'haha');
    await waitForOutbox(a);
    expect(await feed(b, { action: 'unlike', postId: root })).toEqual(OK);
    expect((await fetched(a)).items).toEqual([]);

    await post(c, 'yanıt', { replyTo: root });
    await waitForOutbox(a);
    expect(await feed(a, { action: 'delete', postId: root })).toEqual(OK);
    expect((await fetched(a)).items).toEqual([]);
  });

  // The blocker's side only (C+): the blocked side keeps its card.
  it('drops a reaction card naming someone the recipient blocked since', async () => {
    const [a, b] = await Promise.all([atVenue(0), atVenue(1)]);
    const root = await post(a, 'Soru');
    await react(b, root, 'haha');
    await waitForOutbox(a);
    await sql`insert into public.blocks (blocker_id, blocked_id, blocked_alias)
              values (${b.userId}, ${a.userId}, 'x')`;
    expect((await fetched(a)).items).toHaveLength(1);
    await sql`insert into public.blocks (blocker_id, blocked_id, blocked_alias)
              values (${a.userId}, ${b.userId}, 'x')`;
    expect((await fetched(a)).items).toEqual([]);
  });
});

// C+ (docs/decisions/engelleme.md): a block takes nothing away from the blocked side, so it cannot
// be noticed there (rule 5); the blocker's own list leaves the blocked identity out, the count does
// not (the accepted residual: the blocker knows they blocked someone).
// C+: the blocked one may still reply and react to the blocker's post (nothing goes on their side),
// but no notification crosses the block, either way: contact stays on the account.
// C+ revised (docs/decisions/engelleme.md): a notification of content the recipient sees goes by
// visibility alone; a missing one would name whose nick was blocked.
describe('notifications across a block', () => {
  it('goes on both ways when only the anonymous identity is blocked', async () => {
    const [a, b] = await Promise.all([atVenue(0), atVenue(1)]);
    const root = await post(a, 'Soru');
    const bPost = await post(b, 'Benim');
    await sql`insert into public.blocks (blocker_id, blocked_id, blocked_alias, scope)
              values (${a.userId}, ${b.userId}, 'x', 'anonymous')`;
    await post(b, 'yanıt', { replyTo: root });
    await react(b, root, 'haha');
    await post(a, 'yanıtım', { replyTo: bPost });
    await react(a, bPost, 'love');
    await waitForOutbox(a, 2);
    await waitForOutbox(b, 2);
  });

  it('tells the blocker nothing of the profile it blocked', async () => {
    const [a, b] = await Promise.all([atVenue(0), atVenue(1)]);
    const root = await post(a, 'Soru');
    await sql`insert into public.blocks (blocker_id, blocked_id, blocked_alias, scope)
              values (${a.userId}, ${b.userId}, 'Burak', 'profiled')`;
    await post(b, 'yanıt', { replyTo: root });
    await react(b, root, 'haha');
    await settle();
    expect(await outboxOf(a)).toEqual([]);
  });
});

describe('a block takes no reactions away', () => {
  it('leaves the blocked side alike and keeps the blocked identity off the blocker list', async () => {
    const [a, b, c] = await Promise.all([atVenue(0), atVenue(1), atVenue(2)]);
    const root = await post(a, 'Soru');
    const bPost = await post(b, 'Benim');
    await react(b, root, 'haha');
    await react(c, root, 'love');
    await react(a, bPost, 'like');
    await sql`insert into public.blocks (blocker_id, blocked_id, blocked_alias)
              values (${b.userId}, ${a.userId}, 'x')`;
    const reactions = async (who: typeof a, postId: string) =>
      (await feed(who, { action: 'reactions', postId })).body as VenueFeedReactionsResponse;
    const likesOf = async (who: typeof a, postId: string) =>
      (
        (await feed(who, { action: 'page', venueId: venue['at-anchor'] })).body as {
          posts: { id: string; likes: number }[];
        }
      ).posts.find((p) => p.id === postId)?.likes;
    // a, the blocked one: b's reaction is still there.
    expect((await reactions(a, root)).total).toBe(2);
    expect(await likesOf(a, root)).toBe(2);
    // b, the blocker: a's reaction stays on the post, off b's own list.
    expect((await reactions(b, bPost)).total).toBe(0);
    expect(await likesOf(b, bPost)).toBe(1);
    expect(await sql`select 1 from public.venue_post_likes where post_id = ${bPost}`).toHaveLength(
      1,
    );
  });
});

describe('"Yanıtla" from the shade (§4.AB)', () => {
  it('answers the reply as the app does, and its writer is told', async () => {
    const [a, b] = await Promise.all([atVenue(0), atVenue(1)]);
    const root = await post(a, 'Soru');
    const reply = await post(b, 'kapıda sıra var mı?', { replyTo: root });
    await waitForOutbox(a);
    await sql`update public.venue_post_rate set last_sent_at = '-infinity', count = 0`;
    const res = await invoke(a.client, 'push', {
      action: 'reply',
      deviceKey: a.key,
      postId: reply,
      body: 'yok, boş',
    });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const postId = (res.body as { postId: string }).postId;
    const [row] = await sql`select parent_id, answer_id, body from public.venue_posts
                            where id = ${postId}`;
    expect(row).toEqual({ parent_id: root, answer_id: reply, body: 'yok, boş' });
    await waitForOutbox(b);
    expect((await fetched(b)).items[0]?.title).toBe('Kişi 0 yanıtına yanıt verdi');
  });

  it('checks the text as the app does (rule 7)', async () => {
    const [a, b] = await Promise.all([atVenue(0), atVenue(1)]);
    const root = await post(a, 'Soru');
    const reply = await post(b, 'yanıt', { replyTo: root });
    const res = await invoke(a.client, 'push', {
      action: 'reply',
      deviceKey: a.key,
      postId: reply,
      body: '   ',
    });
    expect(res.status).toBe(400);
  });
});

describe('locks (§4.AB, rule 10)', () => {
  // push_mark_due writes the account's push_marks row alone: it goes while the check-in, the post
  // and the profile are held elsewhere.
  it('marks while the check-in, the post and the profile are held', async () => {
    const a = await atVenue(0);
    const root = await post(a, 'Soru');
    const holder = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      await holder.begin(async (tx) => {
        await tx`select 1 from public.table_sessions where id = ${a.sessionId} for no key update`;
        await tx`select 1 from public.venue_posts where id = ${root} for update`;
        await tx`select 1 from public.profiles where id = ${a.userId} for update`;
        const [row] = await sql`select public.push_mark_due(${a.userId}, ${`reaction:${root}`}, 900)
                                as due`;
        expect(row?.due).toBe(true);
      });
    } finally {
      await holder.end();
    }
  });

  // Two marks of one group at once: the second waits for the first and is then not due.
  it('lets one mark wait for another', async () => {
    const a = await atVenue(0);
    const first = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const second = postgres(dbUrl, { max: 1, onnotice: () => {} });
    let due: unknown;
    try {
      let waited: Promise<unknown> = Promise.resolve();
      await first.begin(async (tx) => {
        await tx`select public.push_mark_due(${a.userId}, 'reaction:x', 900)`;
        waited = second`select public.push_mark_due(${a.userId}, 'reaction:x', 900) as due`
          .execute()
          .then((rows) => {
            due = rows[0]?.due;
          });
        await waitUntilBlocked('push_mark_due');
      });
      await waited;
    } finally {
      await Promise.all([first.end(), second.end()]);
    }
    expect(due).toBe(false);
  });
});

// İfadeler (the owner's call, 17 Aralık; docs/decisions/ifade-listesi.md): each row's age, a
// random key and its friend state; "Ekle" on the key asks as from a post, swallowed alike.
describe('İfadeler: Ekle on a row', () => {
  const reactors = async (p: Person, postId: string) =>
    (await feed(p, { action: 'reactions', postId })).body as VenueFeedReactionsResponse;
  const add = (p: Person, ref: string) =>
    invoke(p.client, 'friends', { action: 'request', venueReactionRef: ref });

  it('asks with the key, shows the own press, takes it back, and never names an account', async () => {
    const [a, b, c] = await Promise.all([atVenue(0), atVenue(1), atVenue(2)]);
    const root = await post(a, 'Soru');
    await react(b, root, 'haha');
    await react(c, root, 'love');
    const before = await reactors(a, root);
    expect(before.reactions.map((r) => [r.friend, r.sentId, typeof r.age])).toEqual([
      [false, null, 'number'],
      [false, null, 'number'],
    ]);
    const text = JSON.stringify(before);
    for (const p of [b, c]) {
      expect(text).not.toContain(p.userId);
      expect(text).not.toContain(p.sessionId);
    }
    expect(text).not.toMatch(/birth|public_?id|nick/i);
    const bRow = before.reactions.find((r) => r.reaction === 'haha');
    const bRef = bRow?.ref ?? '';

    // Ekle: a request named after the feed's venue; the row now waits.
    expect(await add(a, bRef)).toEqual(OK);
    expect(
      await sql`select source from public.friend_requests
                where from_user_id = ${a.userId} and to_user_id = ${b.userId}`,
    ).toEqual([{ source: 'venue_chat' }]);
    const sentId = (await reactors(a, root)).reactions.find((r) => r.ref === bRef)?.sentId;
    expect(sentId).toEqual(expect.any(String));

    // Someone else's key, an unknown one and one across a block: ok, nothing written.
    expect(await add(c, bRef)).toEqual(OK);
    expect(await add(a, randomUUID())).toEqual(OK);
    const cRef = before.reactions.find((r) => r.reaction === 'love')?.ref ?? '';
    await sql`insert into public.blocks (blocker_id, blocked_id, blocked_alias)
              values (${c.userId}, ${a.userId}, 'x')`;
    expect(await add(a, cRef)).toEqual(OK);
    await sql`delete from public.blocks`;
    expect(await sql`select 1 from public.friend_requests`).toHaveLength(1);

    // Bekliyor pressed again takes it back; the row asks again.
    expect(await invoke(a.client, 'friends', { action: 'withdraw', sentId })).toEqual(OK);
    expect((await reactors(a, root)).reactions.find((r) => r.ref === bRef)?.sentId).toBeNull();
    expect(await sql`select 1 from public.friend_requests`).toHaveLength(0);

    // b asking a first: Ekle makes them friends, and the row says so.
    expect(await invoke(b.client, 'friends', { action: 'request', venuePostId: root })).toEqual(OK);
    expect(await add(a, bRef)).toEqual(OK);
    expect((await reactors(a, root)).reactions.find((r) => r.ref === bRef)?.friend).toBe(true);
    expect(await add(a, bRef)).toEqual({
      status: 409,
      body: { error: { code: 'already_friends', message: expect.any(String) } },
    });
  });

  // Rule 10: the reaction and the post are read without a lock; the pair lock first, then the
  // presses and the requests, as friends_request_venue_post.
  it('asks from a row only after taking the pair, locking no check-in and no post', async () => {
    const [a, b] = await Promise.all([atVenue(0), atVenue(1)]);
    const root = await post(a, 'Soru');
    await react(b, root, 'like');
    const ref = (await reactors(a, root)).reactions[0]?.ref ?? '';
    const pair = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const asking = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      let asked: Promise<unknown> = Promise.resolve();
      await pair.begin(async (tx) => {
        await tx`select private.lock_pair(${a.userId}, ${b.userId})`;
        asked = asking`
          select outcome from public.friends_request_venue_reaction(${a.userId}, ${ref}, 10)
        `
          .execute()
          .catch((err: unknown) => err);
        await waitUntilBlocked('friends_request_venue_reaction');
        await tx`set local lock_timeout = '2s'`;
        expect(
          await tx`
            select id from public.table_sessions where user_id in ${tx([a.userId, b.userId])}
            for no key update
          `,
        ).not.toHaveLength(0);
        expect(
          await tx`select id from public.venue_posts where id = ${root} for update`,
        ).toHaveLength(1);
        expect(
          await tx`select 1 from public.venue_post_likes where post_id = ${root} for update`,
        ).toHaveLength(1);
      });
      expect(await asked).toEqual([{ outcome: 'request_created' }]);
    } finally {
      await Promise.all([pair.end(), asking.end()]);
    }
  });
});
