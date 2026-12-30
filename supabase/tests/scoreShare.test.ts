// The skall score and sharing a profile (docs/SPEC_V4.md §4.AL, §4.AM).
import { randomUUID } from 'node:crypto';

import postgres from 'postgres';
import { afterAll, afterEach, describe, expect, it } from 'vitest';

import type { DmInboxResponse, DmProfilesResponse } from '../functions/_shared/pure/api/friends.ts';
import type { ChatProfileView, ProfileView } from '../functions/_shared/pure/api/profile.ts';
import { errorBody, onboarded, PHONES, TEST_AGE, waitUntilBlocked } from './helpers.ts';
import { type Client, dbUrl, deleteUserByPhone, invoke, sql, userIdOf } from './local.ts';

const venues: string[] = [];

afterEach(async () => {
  for (const phone of PHONES) await deleteUserByPhone(phone);
  await sql`delete from public.venues where id = any (${venues.splice(0)}::uuid[])`;
  await sql`delete from public.reports`;
});

afterAll(async () => {
  await sql.end();
});

const OK = { status: 200, body: { ok: true } };
const NOT_FOUND = { status: 404, body: errorBody('not_found') };

// a and b are friends; c is a friend of neither.
async function three() {
  const [a, b, c] = (await Promise.all(
    PHONES.map((phone, i) => onboarded(phone, { displayName: ['Ayşe', 'Burak', 'Cem'][i] })),
  )) as [Client, Client, Client];
  const [aId, bId, cId] = [await userIdOf(a), await userIdOf(b), await userIdOf(c)];
  await sql`select private.make_friends(${aId}, ${bId}, 'request')`;
  const [row] = await sql`select private.thread_of(${aId}, ${bId}) as id`;
  const publicIdOf = async (id: string) =>
    String((await sql`select public_id from public.profiles where id = ${id}`)[0]?.public_id);
  return { a, b, c, aId, bId, cId, threadId: String(row?.id), publicIdOf };
}

const allow = (client: Client, shareProfile: boolean) =>
  invoke(client, 'profile', { action: 'update', shareProfile });
const send = (client: Client, threadId: string, profile: Record<string, unknown>) =>
  invoke(client, 'dm', { action: 'send-profile', threadId, profile });
async function cards(client: Client, messageIds: string[]) {
  const res = await invoke(client, 'dm', { action: 'profiles', messageIds });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as DmProfilesResponse).profiles;
}
const idOf = (res: { body: unknown }) => (res.body as { messageId: string }).messageId;

// c shares with a: both become friends, c lets its profile be shared, a sends it to b.
async function shared() {
  const t = await three();
  await sql`select private.make_friends(${t.aId}, ${t.cId}, 'request')`;
  expect(await allow(t.c, true)).toEqual(OK);
  const res = await send(t.a, t.threadId, { publicId: await t.publicIdOf(t.cId) });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return { ...t, messageId: idOf(res) };
}

describe('the score (§4.AL)', () => {
  // Noon in Istanbul, so many days on: the day's count never waits for the hour.
  const later = (days: number) =>
    `${new Date(Date.now() + (3 + 24 * days) * 3_600_000).toISOString().slice(0, 10)}T12:00:00+03:00`;
  const scoreOf = async (id: string) =>
    Number(
      (await sql`select points from private.profile_scores where user_id = ${id}`)[0]?.points ?? 0,
    );

  it('adds check-ins, finished games and reactions once a day, and never goes down', async () => {
    const { a, aId, bId } = await three();
    const [venue] = await sql`
      insert into public.venues (name, category, city, district, location, source, source_ref)
      select 'Skor Kafe', category, city, district, location, 'test', ${randomUUID()}
      from public.venues where not open_checkin limit 1 returning id`;
    const venueId = String(venue?.id);
    venues.push(venueId);
    const days = await sql`select day from private.score_days`;
    try {
      await sql`delete from private.score_days`;
      await sql`insert into private.score_days (day) values ((now() at time zone 'Europe/Istanbul')::date - 1)`;
      // Two check-ins of one day are one; seven games are five.
      for (const n of [1, 2]) {
        await sql`insert into public.table_sessions
          (user_id, venue_id, alias, headcount, status, expires_at, ended_at)
          values (${aId}, ${venueId}, ${`skor-${n}`}, 1, 'ended', now(), now())`;
      }
      for (let i = 0; i < 7; i++) {
        await sql`insert into public.game_results (user_id, concept, mode) values (${aId}, 'signum', 'signum')`;
      }
      const [post] = await sql`insert into public.venue_posts (venue_id, author_user_id, body)
        values (${venueId}, ${aId}, 'Selam') returning id`;
      const postId = String(post?.id);
      await sql`insert into public.venue_post_likes (post_id, user_id) values (${postId}, ${bId}), (${postId}, ${aId})`;

      // The same day: nothing yet.
      await sql`select private.add_scores()`;
      expect(await scoreOf(aId)).toBe(0);
      await sql`select private.add_scores(${later(1)})`;
      // 10 + 5 × 20 + 1: the own reaction does not count.
      expect(await scoreOf(aId)).toBe(111);
      await sql`select private.add_scores(${later(1)})`;
      expect(await scoreOf(aId)).toBe(111);

      // Taken back and given again: the same one.
      await sql`delete from public.venue_post_likes where post_id = ${postId} and user_id = ${bId}`;
      await sql`select private.add_scores(${later(2)})`;
      expect(await scoreOf(aId)).toBe(111);
      await sql`insert into public.venue_post_likes (post_id, user_id) values (${postId}, ${bId})`;
      await sql`select private.add_scores(${later(3)})`;
      expect(await scoreOf(aId)).toBe(111);

      const own = await invoke(a, 'profile', {
        action: 'get',
        publicId: String(
          (await sql`select public_id from public.profiles where id = ${aId}`)[0]?.public_id,
        ),
      });
      expect(own.body as ProfileView).toMatchObject({
        score: 111,
        friendCount: 1,
        shareable: false,
      });
    } finally {
      await sql`delete from private.score_days`;
      for (const d of days)
        await sql`insert into private.score_days (day) values (${d.day as string})`;
    }
  });
});

describe('sharing a profile (§4.AM)', () => {
  it('sends the own profile without the permission, another only with it', async () => {
    const { a, b, c, aId, cId, threadId, publicIdOf } = await three();
    const own = await send(a, threadId, { own: true });
    expect(own.status, JSON.stringify(own.body)).toBe(200);
    expect((await cards(b, [idOf(own)]))[idOf(own)]).toEqual({
      displayName: 'Ayşe',
      age: TEST_AGE,
      bio: null,
      score: 0,
      photoUrl: null,
      coverUrl: null,
    });

    // The person whose card it is opens their own Profil tab with it.
    expect((await cards(a, [idOf(own)]))[idOf(own)]).toMatchObject({ own: true });

    // Not one a may open: the same answer as an unknown id.
    const target = { publicId: await publicIdOf(cId) };
    await allow(c, true);
    expect(await send(a, threadId, target)).toEqual(NOT_FOUND);
    expect(await send(a, threadId, { publicId: randomUUID() })).toEqual(NOT_FOUND);
    await sql`select private.make_friends(${aId}, ${cId}, 'request')`;
    await allow(c, false);
    expect(await send(a, threadId, target)).toEqual({
      status: 403,
      body: errorBody('profile_not_shared'),
    });
    await allow(c, true);
    expect((await send(a, threadId, target)).status).toBe(200);
  });

  it('shows the card only in its conversation and only while it is let', async () => {
    const { a, b, c, bId, messageId } = await shared();
    expect((await cards(b, [messageId]))[messageId]?.displayName).toBe('Cem');
    expect(await cards(c, [messageId])).toEqual({});
    const opened = await invoke(b, 'profile', { action: 'get', dmMessageId: messageId });
    expect(opened.status).toBe(200);
    expect(opened.body as ChatProfileView).toMatchObject({ displayName: 'Cem', shareable: true });
    expect(JSON.stringify(opened.body)).not.toMatch(/public_?id/i);

    const inbox = async () =>
      ((await invoke(b, 'dm', { action: 'inbox' })).body as DmInboxResponse).threads[0];
    expect(await inbox()).toMatchObject({ lastBody: 'Profil', lastProfile: { name: 'Cem' } });

    await allow(c, false);
    expect(await cards(b, [messageId])).toEqual({});
    expect(await inbox()).toMatchObject({ lastProfile: { name: null } });
    expect(await invoke(b, 'profile', { action: 'get', dmMessageId: messageId })).toEqual(
      NOT_FOUND,
    );
    await allow(c, true);

    // A block of the profiled identity hides it from the blocker alone, as the permission does.
    expect(await invoke(b, 'safety', { action: 'block', dmMessageId: messageId })).toEqual(OK);
    expect(await cards(b, [messageId])).toEqual({});
    expect((await cards(a, [messageId]))[messageId]?.displayName).toBe('Cem');
    const [blocked] = await sql`select scope from public.blocks where blocker_id = ${bId}`;
    expect(blocked?.scope).toBe('profiled');
  });

  it('shows nothing once its owner ended the friendship that opened it', async () => {
    const { a, b, c, aId, messageId, publicIdOf } = await shared();
    expect((await cards(a, [messageId]))[messageId]?.displayName).toBe('Cem');
    const removed = { action: 'remove', publicId: await publicIdOf(aId) };
    expect(await invoke(c, 'friends', removed)).toEqual(OK);
    expect(await cards(a, [messageId])).toEqual({});
    // Never a friend of its owner: as before.
    expect((await cards(b, [messageId]))[messageId]?.displayName).toBe('Cem');
    // A card that shows nothing blocks nobody, and says so.
    expect(await invoke(a, 'safety', { action: 'block', dmMessageId: messageId })).toEqual(
      NOT_FOUND,
    );
  });

  it('keeps no copy and is not edited; deleted, it forgets whose it was', async () => {
    const { a, messageId } = await shared();
    const row = async () =>
      (
        await sql`select body, is_profile, shared_user_id from public.dm_messages where id = ${messageId}`
      )[0];
    expect((await row())?.body).toBe('Profil');
    expect(await invoke(a, 'dm', { action: 'edit', messageId, body: 'Cem' })).toEqual(NOT_FOUND);
    expect(await invoke(a, 'dm', { action: 'delete', messageId })).toEqual(OK);
    expect((await row())?.shared_user_id).toBeNull();
  });

  it('closes the card also where an older decline keeps its row, never for a decline alone', async () => {
    const { a, b, c, aId, bId, cId, messageId, publicIdOf } = await shared();
    // c once declined both; only a became a friend after it.
    for (const from of [aId, bId]) {
      await sql`insert into public.friend_requests
          (from_user_id, to_user_id, encounter_id, status, responded_at)
        values (${from}, ${cId}, gen_random_uuid(), 'declined', now())
        on conflict (from_user_id, to_user_id) do update set status = 'declined'`;
    }
    const removed = { action: 'remove', publicId: await publicIdOf(aId) };
    expect(await invoke(c, 'friends', removed)).toEqual(OK);
    expect(await cards(a, [messageId])).toEqual({});
    expect((await cards(b, [messageId]))[messageId]?.displayName).toBe('Cem');
    const rows = await sql`select status from public.friend_requests where to_user_id = ${cId}`;
    expect(rows.map((r) => r.status)).toEqual(['declined', 'declined']);
  });

  // Rule 4: an answer given to another identity would tie a nick to the name on the card.
  it('leaves a request from an anonymous seat waiting, and answers a named one', async () => {
    const { b, bId, cId, messageId } = await shared();
    const ask = () => invoke(b, 'friends', { action: 'request', dmMessageId: messageId });
    const friendsNow = async () =>
      (await sql`select private.are_friends(${bId}, ${cId}) as yes`)[0]?.yes as boolean;
    const encounter = randomUUID();
    await sql`insert into public.friend_requests (from_user_id, to_user_id, encounter_id)
              values (${cId}, ${bId}, ${encounter})`;
    expect(await ask()).toEqual(OK);
    expect(await friendsNow()).toBe(false);
    const rows = await sql`select status from public.friend_requests
      where ${bId} in (from_user_id, to_user_id) and ${cId} in (from_user_id, to_user_id)`;
    expect(rows.map((r) => r.status)).toEqual(['pending', 'pending']);

    await sql`delete from public.friend_requests`;
    await sql`insert into public.friend_requests (from_user_id, to_user_id, source, venue_chat_context)
              values (${cId}, ${bId}, 'venue_chat', ${sql.json({ venueName: 'X' })})`;
    expect(await ask()).toEqual(OK);
    expect(await friendsNow()).toBe(true);
    const [answered] = await sql`select status from public.friend_requests
      where from_user_id = ${cId} and to_user_id = ${bId}`;
    expect(answered?.status).toBe('accepted');
  });

  it('takes a request like the chats do, and a report', async () => {
    const { b, c, bId, cId, messageId } = await shared();
    const ask = () => invoke(b, 'friends', { action: 'request', dmMessageId: messageId });
    expect(await ask()).toEqual(OK);
    const [request] = await sql`select source, status from public.friend_requests
      where from_user_id = ${bId} and to_user_id = ${cId}`;
    expect(request).toMatchObject({ source: 'venue_chat', status: 'pending' });
    // Not let any more, unknown: the same answer.
    await allow(c, false);
    expect(await ask()).toEqual(OK);
    await allow(c, true);
    expect(
      await invoke(b, 'safety', {
        action: 'report',
        target: 'dm_profile',
        messageId,
        reason: 'harassment',
      }),
    ).toEqual(OK);
    const [report] = await sql`select target_type, reported_user_id from public.reports`;
    expect(report).toMatchObject({ target_type: 'profile', reported_user_id: cId });
  });
});

describe('locks (rule 10)', () => {
  // The day's count holds the score rows, also the ones already there, before any post.
  it('takes the score rows before the posts', async () => {
    const { aId } = await three();
    await sql`insert into private.profile_scores (user_id, points) values (${aId}, 5)
              on conflict (user_id) do update set points = 5`;
    const holder = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const job = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const days = await sql`select day from private.score_days`;
    try {
      await sql`delete from private.score_days where day >= (now() at time zone 'Europe/Istanbul')::date - 1`;
      await sql`insert into private.score_days (day)
                values ((now() at time zone 'Europe/Istanbul')::date - 1) on conflict do nothing`;
      await sql`insert into public.game_results (user_id, concept, mode) values (${aId}, 'signum', 'signum')`;
      let counted: Promise<unknown> = Promise.resolve();
      await holder.begin(async (tx) => {
        await tx`select 1 from private.profile_scores where user_id = ${aId} for update`;
        counted = job`select private.add_scores(
            (date_trunc('day', now(), 'Europe/Istanbul') + interval '1 day 7 hours'))`
          .execute()
          .catch((err: unknown) => err);
        await waitUntilBlocked('add_scores');
      });
      expect(await counted).not.toBeInstanceOf(Error);
    } finally {
      await sql`delete from private.score_days`;
      for (const d of days)
        await sql`insert into private.score_days (day) values (${d.day as string})`;
      await Promise.all([holder.end(), job.end()]);
    }
  });

  // The pair's lock → friend_presses → friend_requests, as from the feed.
  it('locks the pair before the presses when asking from a card', async () => {
    const { bId, cId, messageId } = await shared();
    const holder = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const asker = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      let asked: Promise<unknown> = Promise.resolve();
      await holder.begin(async (tx) => {
        await tx`select private.lock_pair(${bId}, ${cId})`;
        asked =
          asker`select outcome from public.friends_request_shared_profile(${bId}, ${messageId}, 10)`
            .execute()
            .catch((err: unknown) => err);
        await waitUntilBlocked('friends_request_shared_profile');
        expect(await tx`select 1 from public.friend_presses where from_user_id = ${bId}`).toEqual(
          [],
        );
      });
      expect(await asked).toEqual([{ outcome: 'request_created' }]);
    } finally {
      await Promise.all([holder.end(), asker.end()]);
    }
  });
});
