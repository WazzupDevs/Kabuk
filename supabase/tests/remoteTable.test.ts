// Uzak Masa (deneme özelliği remote_table; docs/SPEC_V4.md §4.AH): two tables of different venues
// matched by their owners play one Signum, each table a team. What the other table sees is the
// lobby's (name, icon, phone count); the guest plays through signum with the host table's id; no
// pair history between the tables; the locks of rule 10 (both tables by id, the guest's first).
import { readFileSync } from 'node:fs';

import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import type { SignumState, SignumView } from '../functions/_shared/pure/signum.ts';
import { deleteFixtureVenues, insertFixtureVenues } from './fixtures/venues.ts';
import { waitUntilBlocked } from './helpers.ts';
import { dbUrl, deleteUserByPhone, invoke, sql } from './local.ts';
import { leave, type Person, person, roomRow, TABLE_PHONES, tableWith } from './people.ts';

let venue: Record<string, string> = {};
let seededOff: string[] = [];
const SLOW = 120_000;

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const WORDS = Array.from({ length: 220 }, (_, i) => {
  const a = LETTERS[i % 26] ?? 'a';
  const b = LETTERS[Math.floor(i / 26)] ?? 'a';
  return `${a}${b}${a}${b}r`;
});
// Read so the file fails loudly if the seed's place moves (the words are set aside while it runs).
void readFileSync(new URL('../../content/signum-words.json', import.meta.url), 'utf8');

beforeAll(async () => {
  await deleteFixtureVenues(sql);
  venue = await insertFixtureVenues(sql);
  await sql`delete from public.cards where deck = 'signum' and source_key like 'test-remote-%'`;
  await sql`
    insert into public.cards (deck, source_key, word)
    select 'signum', 'test-remote-' || w, w from unnest(${WORDS}::text[]) w
  `;
  const off = await sql`
    update public.cards set is_active = false
    where deck = 'signum' and is_active and source_key not like 'test-remote-%'
    returning source_key
  `;
  seededOff = off.map((r) => r.source_key as string);
});

beforeEach(async () => {
  await sql`update public.games set is_available = true where id = 'signum'`;
});

afterEach(async () => {
  for (const phone of TABLE_PHONES) await deleteUserByPhone(phone);
});

afterAll(async () => {
  await sql`delete from public.cards where deck = 'signum' and source_key like 'test-remote-%'`;
  await sql`
    update public.cards set is_active = true
    where deck = 'signum' and source_key = any(${seededOff}::text[])
  `;
  await deleteFixtureVenues(sql);
  await sql.end();
});

const remote = (p: Person, body: Record<string, unknown>) => invoke(p.client, 'remote', body);

type Tables = {
  host: { roomId: string; people: Person[] };
  guest: { roomId: string; people: Person[] };
};

// Two tables of two in two venues, matched: the first to search waits, the second matches.
async function matched(): Promise<Tables> {
  const a = await Promise.all([0, 1].map((n) => person(venue, n)));
  const b = await Promise.all([2, 3].map((n) => person(venue, n, { key: 'far' })));
  const roomA = await tableWith(a[0] as Person, [a[1] as Person]);
  const roomB = await tableWith(b[0] as Person, [b[1] as Person]);
  expect(await remote(a[0] as Person, { action: 'search', roomId: roomA })).toEqual({
    status: 200,
    body: { state: 'searching' },
  });
  expect(await remote(b[0] as Person, { action: 'search', roomId: roomB })).toEqual({
    status: 200,
    body: { state: 'matched' },
  });
  const hostIsA = roomA > roomB;
  return hostIsA
    ? { host: { roomId: roomA, people: a }, guest: { roomId: roomB, people: b } }
    : { host: { roomId: roomB, people: b }, guest: { roomId: roomA, people: a } };
}

async function matchFor(p: Person, roomId: string): Promise<Record<string, unknown>> {
  const { data, error } = await p.client.rpc('remote_match_for', { target_room_id: roomId });
  if (error) throw error;
  return data as Record<string, unknown>;
}

describe('remote: search and match', { timeout: SLOW }, () => {
  it('waits alone, never matches the same venue, matches another venue', async () => {
    const a = await Promise.all([0, 1].map((n) => person(venue, n)));
    const c = await Promise.all([4, 5].map((n) => person(venue, n)));
    const roomA = await tableWith(a[0] as Person, [a[1] as Person]);
    const roomC = await tableWith(c[0] as Person, [c[1] as Person]);
    expect((await remote(a[0] as Person, { action: 'search', roomId: roomA })).body).toEqual({
      state: 'searching',
    });
    expect((await remote(c[0] as Person, { action: 'search', roomId: roomC })).body).toEqual({
      state: 'searching',
    });
    expect(await matchFor(a[1] as Person, roomA)).toEqual({ state: 'searching' });
    // Not the owner: refused.
    expect((await remote(a[1] as Person, { action: 'search', roomId: roomA })).status).toBe(403);
    // The owner stops looking.
    expect((await remote(a[0] as Person, { action: 'cancel', roomId: roomA })).body).toEqual({
      state: 'none',
    });
    expect(await matchFor(a[0] as Person, roomA)).toEqual({ state: 'none' });
  });

  it('shows the other table as the lobby does: name, icon, phones; no venue, no person', async () => {
    const t = await matched();
    const host = await roomRow(t.host.roomId);
    const seen = await matchFor(t.guest.people[1] as Person, t.guest.roomId);
    expect(seen).toMatchObject({
      state: 'matched',
      host: false,
      hostRoomId: t.host.roomId,
      playing: false,
      game: null,
      opponent: { name: host.name, icon: host.icon, phones: 2 },
    });
    expect(Object.keys(seen.opponent as object).sort()).toEqual(['icon', 'name', 'phones']);
    const text = JSON.stringify(seen);
    for (const p of t.host.people) {
      expect(text).not.toContain(p.sessionId);
      expect(text).not.toContain(p.userId);
    }
    expect(text).not.toContain(host.venue_id);
    // Someone not at either table reads nothing.
    const stranger = await person(venue, 6);
    expect(await matchFor(stranger, t.host.roomId)).toEqual({ state: 'none' });
  });
});

describe('remote: the match’s Signum', { timeout: SLOW }, () => {
  it('starts with each table a team; the guest plays with the host’s id; no pair history', async () => {
    const t = await matched();
    const started = await remote(t.guest.people[0] as Person, {
      action: 'start',
      roomId: t.guest.roomId,
    });
    expect(started).toEqual({ status: 200, body: { applied: true } });
    const host = await roomRow(t.host.roomId);
    expect(host.concept).toBe('signum');
    const st = host.game_state as SignumState;
    for (const p of t.host.people) {
      expect(st.seats.find((s) => s.sid === p.sessionId)?.team).toBe('a');
    }
    for (const p of t.guest.people) {
      expect(st.seats.find((s) => s.sid === p.sessionId)?.team).toBe('b');
    }
    expect(
      st.seats
        .filter((s) => s.role === 'captain')
        .map((s) => s.team)
        .sort(),
    ).toEqual(['a', 'b']);
    // The guest's table carries no game of its own.
    expect((await roomRow(t.guest.roomId)).concept).toBeNull();

    // The guest reads the host's game through signum, its own view only (the key to its captain).
    for (const p of t.guest.people) {
      const res = await invoke(p.client, 'signum', { action: 'view', roomId: t.host.roomId });
      expect(res.status).toBe(200);
      const view = (res.body as { view: SignumView }).view;
      const seat = st.seats.find((s) => s.sid === p.sessionId);
      expect(view.role).toBe(seat?.role);
    }
    // And through remote_match_for, the open state (never the key while it runs).
    const seen = await matchFor(t.guest.people[1] as Person, t.guest.roomId);
    expect(seen.playing).toBe(true);
    expect((seen.game as SignumState).key).toBeNull();
    // The host's people never see the guest table's match fields.
    const hostSeen = await matchFor(t.host.people[1] as Person, t.host.roomId);
    expect(hostSeen).toMatchObject({ host: true, hostRoomId: null, game: null });

    // A guest is ready from its own table.
    expect(
      (
        await invoke((t.guest.people[1] as Person).client, 'signum', {
          action: 'ready',
          roomId: t.host.roomId,
          step: st.step,
        })
      ).status,
    ).toBe(200);

    // Ending the match abandons its game; no pair history between the two tables.
    expect(
      (await remote(t.host.people[0] as Person, { action: 'cancel', roomId: t.host.roomId })).body,
    ).toEqual({ state: 'none' });
    expect((await roomRow(t.host.roomId)).concept).toBeNull();
    const [open] = await sql`
      select count(*)::int as n from public.game_players
      where room_id = ${t.host.roomId} and left_at is null
    `;
    expect(open?.n).toBe(0);
    await sql`update public.room_members set joined_at = joined_at - interval '10 minutes'
              where room_id in (${t.host.roomId}, ${t.guest.roomId})`;
    for (const p of t.host.people) await leave(p, t.host.roomId);
    for (const p of t.guest.people) await leave(p, t.guest.roomId);
    const guestUsers = t.guest.people.map((p) => p.userId);
    const [pairs] = await sql`
      select count(*)::int as n from public.play_history
      where user_id = any(${t.host.people.map((p) => p.userId)}::uuid[])
        and other_user_id = any(${guestUsers}::uuid[])
    `;
    expect(pairs?.n).toBe(0);
  });

  it('a guest leaving its table leaves the game; the last guesser ends it (team_empty)', async () => {
    const t = await matched();
    await remote(t.host.people[0] as Person, { action: 'start', roomId: t.host.roomId });
    const st = (await roomRow(t.host.roomId)).game_state as SignumState;
    const guesser = t.guest.people.find(
      (p) => st.seats.find((s) => s.sid === p.sessionId)?.role === 'guesser',
    ) as Person;
    expect((await leave(guesser, t.guest.roomId)).status).toBe(200);
    const host = await roomRow(t.host.roomId);
    expect(host.concept).toBeNull();
    expect((host.game_state as { lastGame: { signum: SignumState } }).lastGame.signum.reason).toBe(
      'team_empty',
    );
  });
});

describe('remote: one game a table, blocks, the guest’s reads', { timeout: SLOW }, () => {
  it('the guest table starts no game of its own while its people play the host’s', async () => {
    const t = await matched();
    await remote(t.host.people[0] as Person, { action: 'start', roomId: t.host.roomId });
    // Any start road writes a concept or a pre-game page under the guest table's lock: refused.
    await expect(
      sql`update public.rooms set concept = 'kibrit' where id = ${t.guest.roomId}`,
    ).rejects.toThrow(/game_in_progress/);
    await expect(
      sql`update public.rooms
          set game_state = game_state || '{"pregame": {"concept": "signum", "picks": {}}}'::jsonb
          where id = ${t.guest.roomId}`,
    ).rejects.toThrow(/game_in_progress/);
    // Once the host's game is over the guest table may open its own.
    await sql`select (public.rooms_end_game(${(t.host.people[0] as Person).userId}::uuid,
                                            ${t.host.roomId}::uuid)).id`;
    await sql`update public.rooms
              set game_state = game_state || '{"pregame": {"concept": "signum", "picks": {}}}'::jsonb
              where id = ${t.guest.roomId}`;
    expect((await roomRow(t.guest.roomId)).game_state).toHaveProperty('pregame');
  });

  it('never reads the host’s pre-game page from the guest table (rule 4)', async () => {
    const t = await matched();
    await remote(t.host.people[0] as Person, { action: 'start', roomId: t.host.roomId });
    await sql`select (public.rooms_end_game(${(t.host.people[0] as Person).userId}::uuid,
                                            ${t.host.roomId}::uuid)).id`;
    await sql`update public.rooms
              set game_state = game_state || '{"pregame": {"concept": "signum", "picks": {}}}'::jsonb
              where id = ${t.host.roomId}`;
    const guest = t.guest.people[1] as Person;
    await expect(
      sql`select public.signum_pregame_read(${guest.userId}::uuid, ${t.host.roomId}::uuid)`,
    ).rejects.toThrow(/not_in_room/);
    const host = t.host.people[1] as Person;
    await expect(
      sql`select public.signum_pregame_read(${host.userId}::uuid, ${t.host.roomId}::uuid)`,
    ).resolves.toHaveLength(1);
  });

  it('a block between the two tables’ people: no match, no start (rule 5)', async () => {
    const a = await Promise.all([0, 1].map((n) => person(venue, n)));
    const b = await Promise.all([2, 3].map((n) => person(venue, n, { key: 'far' })));
    const roomA = await tableWith(a[0] as Person, [a[1] as Person]);
    const roomB = await tableWith(b[0] as Person, [b[1] as Person]);
    await sql`
      insert into public.blocks (blocker_id, blocked_id, blocked_alias)
      values (${(a[1] as Person).userId}, ${(b[1] as Person).userId}, 'Test Alias')
    `;
    expect((await remote(a[0] as Person, { action: 'search', roomId: roomA })).body).toEqual({
      state: 'searching',
    });
    expect((await remote(b[0] as Person, { action: 'search', roomId: roomB })).body).toEqual({
      state: 'searching',
    });
    // A block written after the match: the start answers as a match that is gone.
    await sql`delete from public.blocks where blocker_id = ${(a[1] as Person).userId}`;
    await remote(a[0] as Person, { action: 'cancel', roomId: roomA });
    expect((await remote(a[0] as Person, { action: 'search', roomId: roomA })).body).toEqual({
      state: 'matched',
    });
    await sql`
      insert into public.blocks (blocker_id, blocked_id, blocked_alias)
      values (${(b[1] as Person).userId}, ${(a[1] as Person).userId}, 'Test Alias')
    `;
    const res = await remote(a[0] as Person, { action: 'start', roomId: roomA });
    expect(res.status).toBe(409);
    expect(JSON.stringify(res.body)).toContain('room_not_available');
    expect((await roomRow(roomA > roomB ? roomA : roomB)).concept).toBeNull();
  });
});

// Rule 10: check-in → both tables by id (the guest's first) → remote_searches → remote_matches.
// A cancel holding both tables and a guest leaving its table wait for each other; none deadlocks.
describe('remote: locks (rule 10)', { timeout: SLOW }, () => {
  it('a cancel and a guest’s leaving wait for each other; nothing deadlocks', async () => {
    for (const cancelFirst of [true, false]) {
      const t = await matched();
      await remote(t.host.people[0] as Person, { action: 'start', roomId: t.host.roomId });
      const owner = t.host.people[0] as Person;
      const leaver = t.guest.people[1] as Person;
      const first = postgres(dbUrl, { max: 1, onnotice: () => {} });
      const second = postgres(dbUrl, { max: 1, onnotice: () => {} });
      const cancelling = (q: postgres.Sql | postgres.TransactionSql) =>
        q`select public.remote_cancel(${owner.userId}::uuid, ${t.host.roomId}::uuid) as s`;
      const leaving = (q: postgres.Sql | postgres.TransactionSql) =>
        q`select (public.rooms_leave(${leaver.userId}::uuid, ${t.guest.roomId}::uuid)).id`;
      try {
        let later: Promise<unknown> = Promise.resolve();
        await first.begin(async (tx) => {
          await (cancelFirst ? cancelling(tx) : leaving(tx));
          later = (cancelFirst ? leaving(second) : cancelling(second))
            .execute()
            .catch((err: unknown) => err);
          await waitUntilBlocked(cancelFirst ? 'rooms_leave' : 'remote_cancel');
        });
        const result = await later;
        expect(result).not.toBeInstanceOf(Error);
      } finally {
        await Promise.all([first.end(), second.end()]);
      }
      expect((await roomRow(t.host.roomId)).concept).toBeNull();
      const [active] = await sql`
        select count(*)::int as n from public.remote_matches
        where status = 'active' and ${t.host.roomId}::uuid in (room_a, room_b)
      `;
      expect(active?.n).toBe(0);
      for (const phone of TABLE_PHONES) await deleteUserByPhone(phone);
    }
  });

  // Each pair: the first holds its locks in a transaction, the second waits on a table; when the
  // first commits the second ends with an answer or a refusal, never a deadlock.
  async function race(
    first: (q: postgres.TransactionSql) => Promise<unknown>,
    second: (q: postgres.Sql) => postgres.PendingQuery<postgres.Row[]>,
    waits: string,
  ): Promise<unknown> {
    const one = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const two = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      let later: Promise<unknown> = Promise.resolve();
      await one.begin(async (tx) => {
        await first(tx);
        later = second(two)
          .execute()
          .catch((err: unknown) => err);
        await waitUntilBlocked(waits);
      });
      return await later;
    } finally {
      await Promise.all([one.end(), two.end()]);
    }
  }
  const notDeadlock = (result: unknown) =>
    expect(String(result instanceof Error ? result.message : '')).not.toMatch(/deadlock/);

  // A Signum write that takes the locks and changes nothing (its read state is not the table's).
  const commit = (q: postgres.Sql | postgres.TransactionSql, p: Person, hostRoomId: string) =>
    q`select public.signum_commit(
        ${p.userId}::uuid, ${hostRoomId}::uuid, '{}'::jsonb, 0, '', '', true,
        '{}'::jsonb, '{}'::jsonb, ''
      ) as r`;
  const closing = (q: postgres.Sql | postgres.TransactionSql, owner: Person) =>
    q`select (public.rooms_end(${owner.userId}::uuid)).id`;

  it('a guest’s Signum write and the host table closing wait for each other', async () => {
    for (const writeFirst of [true, false]) {
      const t = await matched();
      await remote(t.host.people[0] as Person, { action: 'start', roomId: t.host.roomId });
      const writer = t.guest.people[1] as Person;
      const owner = t.host.people[0] as Person;
      const result = writeFirst
        ? await race(
            (tx) => commit(tx, writer, t.host.roomId),
            (q) => closing(q, owner),
            'rooms_end',
          )
        : await race(
            (tx) => closing(tx, owner),
            (q) => commit(q, writer, t.host.roomId),
            'signum_commit',
          );
      notDeadlock(result);
      expect((await roomRow(t.host.roomId)).status).toBe('closed');
      for (const phone of TABLE_PHONES) await deleteUserByPhone(phone);
    }
  });

  it('the guest table closing and a host’s Signum write wait for each other', async () => {
    for (const writeFirst of [true, false]) {
      const t = await matched();
      await remote(t.host.people[0] as Person, { action: 'start', roomId: t.host.roomId });
      const writer = t.host.people[1] as Person;
      const owner = t.guest.people[0] as Person;
      const result = writeFirst
        ? await race(
            (tx) => commit(tx, writer, t.host.roomId),
            (q) => closing(q, owner),
            'rooms_end',
          )
        : await race(
            (tx) => closing(tx, owner),
            (q) => commit(q, writer, t.host.roomId),
            'signum_commit',
          );
      notDeadlock(result);
      expect((await roomRow(t.guest.roomId)).status).toBe('closed');
      expect((await roomRow(t.host.roomId)).concept).toBeNull();
      for (const phone of TABLE_PHONES) await deleteUserByPhone(phone);
    }
  });

  it('both tables closing at once: one waits for the other; the match ends', async () => {
    for (const hostFirst of [true, false]) {
      const t = await matched();
      await remote(t.host.people[0] as Person, { action: 'start', roomId: t.host.roomId });
      const [one, two] = hostFirst
        ? [t.host.people[0] as Person, t.guest.people[0] as Person]
        : [t.guest.people[0] as Person, t.host.people[0] as Person];
      const result = await race(
        (tx) => closing(tx, one),
        (q) => closing(q, two),
        'rooms_end',
      );
      notDeadlock(result);
      expect(result).not.toBeInstanceOf(Error);
      expect((await roomRow(t.host.roomId)).status).toBe('closed');
      expect((await roomRow(t.guest.roomId)).status).toBe('closed');
      const [active] = await sql`
        select count(*)::int as n from public.remote_matches
        where status = 'active' and ${t.host.roomId}::uuid in (room_a, room_b)
      `;
      expect(active?.n).toBe(0);
      for (const phone of TABLE_PHONES) await deleteUserByPhone(phone);
    }
  });
});
