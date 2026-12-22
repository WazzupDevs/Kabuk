// Ortak kanki (deneme özelliği `shared_kanki`, 20270122090000_shared_kanki.sql): one kanki a pair,
// born from the two kimyas, grown only by the nights both sat profiled.
import { randomUUID } from 'node:crypto';

import postgres from 'postgres';
import { afterAll, afterEach, describe, expect, it } from 'vitest';

import type { DmKankiResponse } from '../functions/_shared/pure/api/friends.ts';
import type { SharedKankiBorn } from '../functions/_shared/pure/sharedKanki.ts';
import { errorBody, onboarded, PHONES, waitUntilBlocked } from './helpers.ts';
import { type Client, dbUrl, deleteUserByPhone, invoke, sql, userIdOf } from './local.ts';

afterEach(async () => {
  for (const phone of PHONES) await deleteUserByPhone(phone);
});

afterAll(async () => {
  await sql.end();
});

const NOT_FRIENDS = { status: 403, body: errorBody('not_friends') };

async function friends() {
  const a = await onboarded(PHONES[0]);
  const b = await onboarded(PHONES[1]);
  const aId = await userIdOf(a);
  const bId = await userIdOf(b);
  await sql`select private.make_friends(${aId}, ${bId}, 'request')`;
  const [row] = await sql`select private.thread_of(${aId}, ${bId}) as id`;
  return { a, b, aId, bId, threadId: String(row?.id) };
}

async function kimya(userId: string, film: string, song: string) {
  await sql`
    update public.profiles
    set fav_film_id = 1, fav_film_title = 'F', fav_film_kind = ${film},
        fav_song_id = 1, fav_song_title = 'S', fav_song_artist = 'A',
        fav_song_url = 'https://music.apple.com/x', fav_song_kind = ${song}
    where id = ${userId}`;
}

async function kankiOf(client: Client, threadId: string) {
  const res = await invoke(client, 'dm', { action: 'kanki', threadId });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as DmKankiResponse).kanki;
}

// One shared table's two records, as its end writes them.
async function table(
  aId: string,
  bId: string,
  playedAt: string,
  profiled: { a: boolean; b: boolean } = { a: true, b: true },
) {
  const encounter = randomUUID();
  const write = (owner: string, other: string, otherProfiled: boolean) => sql`
    insert into public.play_history
      (encounter_id, user_id, other_user_id, other_profiled, concept, mode, own_alias, other_alias,
       other_headcount, played_at, available_at)
    values
      (${encounter}, ${owner}, ${other}, ${otherProfiled}, 'tabu', 'voice', 'A', 'B', 1,
       ${playedAt}, ${playedAt})`;
  await write(aId, bId, profiled.b);
  await write(bId, aId, profiled.a);
}

describe('dm/kanki', () => {
  it('waits as an egg until both have a kimya', async () => {
    const { a, b, aId, threadId } = await friends();
    expect(await kankiOf(a, threadId)).toEqual({
      state: 'egg',
      ownReady: false,
      friendReady: false,
    });
    await kimya(aId, 'sc', 'po');
    expect(await kankiOf(a, threadId)).toEqual({
      state: 'egg',
      ownReady: true,
      friendReady: false,
    });
    expect(await kankiOf(b, threadId)).toEqual({
      state: 'egg',
      ownReady: false,
      friendReady: true,
    });
    expect(await sql`select 1 from public.shared_kankis`).toHaveLength(0);
  });

  it('is born once, the same for both, and the same twice changes nothing', async () => {
    const { a, b, aId, bId, threadId } = await friends();
    await kimya(aId, 'sc', 'po');
    await kimya(bId, 'rm', 'tu');
    const [first, theirs] = await Promise.all([kankiOf(a, threadId), kankiOf(b, threadId)]);
    expect(await kankiOf(a, threadId)).toEqual(first);
    const born = first as SharedKankiBorn;
    expect(born.state).toBe('born');
    expect([born.film, born.song]).toEqual(born.ownFilm ? ['sc', 'tu'] : ['rm', 'po']);
    expect(theirs).toEqual({ ...born, ownFilm: !born.ownFilm });
    // New favourites, or none, leave it as it is.
    await kimya(aId, 'kr', 'cz');
    expect(await kankiOf(a, threadId)).toEqual(first);
    expect(JSON.stringify(first)).not.toContain(bId);
  });

  it('grows only with the nights both sat profiled, once a night', async () => {
    const { a, aId, bId, threadId } = await friends();
    await kimya(aId, 'sc', 'po');
    await kimya(bId, 'rm', 'tu');
    const nights = async () => ((await kankiOf(a, threadId)) as SharedKankiBorn).nights;
    expect(await nights()).toBe(0);
    // One of them anonymous: nothing moves, whichever it was (rule 4).
    await table(aId, bId, '2026-12-01T20:00:00+03:00', { a: true, b: false });
    await table(aId, bId, '2026-12-02T20:00:00+03:00', { a: false, b: true });
    expect(await nights()).toBe(0);
    // Two tables of a night that passes midnight are one.
    await table(aId, bId, '2026-12-05T22:00:00+03:00');
    await table(aId, bId, '2026-12-06T01:30:00+03:00');
    expect(await nights()).toBe(1);
    await table(aId, bId, '2026-12-06T20:00:00+03:00');
    expect(await nights()).toBe(2);
    expect(((await kankiOf(a, threadId)) as SharedKankiBorn).tonight).toBe(false);
    await table(aId, bId, new Date(Date.now() - 1000).toISOString());
    expect(((await kankiOf(a, threadId)) as SharedKankiBorn).tonight).toBe(true);
  });

  it('is for the two friends only, and goes with the friendship', async () => {
    const { a, b, aId, bId, threadId } = await friends();
    await kimya(aId, 'sc', 'po');
    await kimya(bId, 'rm', 'tu');
    const c = await onboarded(PHONES[2]);
    expect(await invoke(c, 'dm', { action: 'kanki', threadId })).toEqual(NOT_FRIENDS);
    expect(await sql`select 1 from public.shared_kankis`).toHaveLength(0);
    await kankiOf(a, threadId);
    expect((await a.from('shared_kankis').select('*')).data ?? []).toEqual([]);
    const rpc = await a.rpc('shared_kanki_meet', { viewer: aId, target_thread_id: threadId });
    expect(rpc.error).not.toBeNull();
    await sql`delete from public.friendships where user_a in (${aId}, ${bId})`;
    expect(await invoke(b, 'dm', { action: 'kanki', threadId })).toEqual(NOT_FRIENDS);
    expect(await sql`select 1 from public.shared_kankis`).toHaveLength(0);
  });
});

// Rule 5: a block of the anonymous identity changes nothing between friends (it would name the
// nick); one of the profiled identity answers the blocked side as a removal does.
describe('blocks', () => {
  const blockLast = async (client: Client, ownerId: string) => {
    const [row] = await sql`
      select id from public.play_history where user_id = ${ownerId}
      order by played_at desc limit 1`;
    const res = await invoke(client, 'safety', { action: 'block', historyId: row?.id as string });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
  };

  it('an anonymous one is not seen, a profiled one reads as a removal', async () => {
    const { a, b, aId, bId, threadId } = await friends();
    await kimya(aId, 'sc', 'po');
    await kimya(bId, 'rm', 'tu');
    await table(aId, bId, '2026-12-05T22:00:00+03:00', { a: true, b: false });
    const before = [await kankiOf(a, threadId), await kankiOf(b, threadId)];
    await blockLast(a, aId);
    expect([await kankiOf(a, threadId), await kankiOf(b, threadId)]).toEqual(before);
    await table(aId, bId, '2026-12-06T22:00:00+03:00');
    await blockLast(a, aId);
    expect(await invoke(b, 'dm', { action: 'kanki', threadId })).toEqual(NOT_FRIENDS);
    expect(await sql`select 1 from public.shared_kankis`).toHaveLength(0);
  });
});

// Rule 10: the birth waits for a friendship being ended and then answers not_friends.
describe('locks', () => {
  it('a birth during a removal is no birth', async () => {
    const { a, aId, bId, threadId } = await friends();
    await kimya(aId, 'sc', 'po');
    await kimya(bId, 'rm', 'tu');
    const other = postgres(dbUrl, { max: 1 });
    try {
      let birth: ReturnType<typeof invoke> | undefined;
      await other.begin(async (tx) => {
        await tx`delete from public.friendships where user_a in (${aId}, ${bId})`;
        birth = invoke(a, 'dm', { action: 'kanki', threadId });
        await waitUntilBlocked('shared_kanki_meet');
      });
      expect(await birth).toEqual(NOT_FRIENDS);
    } finally {
      await other.end();
    }
  });
});
