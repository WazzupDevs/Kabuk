// Faz 4 step 4.6.11 (docs/SPEC_V4.md §4.F "Adım 4.6.11: Kankimi Çiz"; docs/decisions/kankimi-ciz.md):
// one tells a secret kanki in words, the others build it. The secret and the builds leave the
// server only when the round opens, the secret before that only to the teller and the watchers
// (rule 3). The clock is the server's: a test closes a phase by moving its closesAt into the past.
import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import {
  KANKICIZ,
  type KankicizAnswer,
  type KankicizBuild,
  type KankicizParts,
  type KankicizSecret,
  type KankicizState,
  lookOfParts,
} from '../functions/_shared/pure/kankiciz.ts';
import { deleteFixtureVenues, insertFixtureVenues } from './fixtures/venues.ts';
import { errorBody, waitUntilBlocked } from './helpers.ts';
import { dbUrl, deleteUserByPhone, invoke, sql } from './local.ts';
import { type Person, person, roomRow, rooms, TABLE_PHONES, tableWith } from './people.ts';

let venue: Record<string, string> = {};

beforeAll(async () => {
  await deleteFixtureVenues(sql);
  venue = await insertFixtureVenues(sql);
});

// The frame's tests close every game after each of theirs; this file plays Kankimi Çiz.
beforeEach(async () => {
  await sql`update public.games set is_available = true where id = 'kankiciz'`;
});

afterEach(async () => {
  for (const phone of TABLE_PHONES) await deleteUserByPhone(phone);
});

afterAll(async () => {
  await deleteFixtureVenues(sql);
  await sql.end();
});

const SLOW = 120_000;
const NOTHING: KankicizBuild = { c: null, e: null, h: null, m: null, n: null };
const call = (p: Person, body: Record<string, unknown>) => invoke(p.client, 'kankiciz', body);

type Game = { roomId: string; owner: Person; people: Person[] };
type State = KankicizState & { gameNo: number; lastGame?: Record<string, unknown> };
type Secret = KankicizSecret & { rev: number };

async function table(count: number, watch: number[] = []): Promise<Game> {
  const people = await Promise.all(Array.from({ length: count }, (_, n) => person(venue, n)));
  const [owner, ...others] = people as [Person, ...Person[]];
  const roomId = await tableWith(owner, others);
  expect(await rooms(owner, { action: 'open-game', roomId, concept: 'kankiciz' })).toMatchObject({
    status: 200,
  });
  for (const n of watch) {
    const picked = await rooms(people[n] as Person, { action: 'pick', roomId, pick: 'obs' });
    expect(picked.status).toBe(200);
  }
  return { roomId, owner, people };
}

async function game(count: number, watch: number[] = []): Promise<Game> {
  const g = await table(count, watch);
  expect(await call(g.owner, { action: 'start', roomId: g.roomId })).toEqual({
    status: 200,
    body: { applied: true },
  });
  return g;
}

const state = async (g: Game): Promise<State> => (await roomRow(g.roomId)).game_state as State;

async function secret(g: Game): Promise<Secret> {
  const [row] = await sql`
    select gs.secret from public.game_secrets gs
    join public.rooms r on r.id = gs.room_id
    where gs.room_id = ${g.roomId} and gs.game_no = (r.game_state ->> 'gameNo')::integer
  `;
  return row?.secret as Secret;
}

const by = (g: Game, sid: string): Person => g.people.find((p) => p.sessionId === sid) as Person;

// The round as it stands: who tells, who builds, the secret kanki.
async function round(g: Game) {
  const [s, sec] = await Promise.all([state(g), secret(g)]);
  const teller = by(g, s.tellers[s.round] as string);
  const makers = s.seats
    .filter((x) => x !== teller.sessionId && !s.gone.includes(x))
    .map((x) => by(g, x));
  return { s, sec, teller, makers, target: sec.plan[s.round]?.target as KankicizParts };
}

const submit = (g: Game, p: Person, step: number, build: KankicizBuild) =>
  call(p, { action: 'submit', roomId: g.roomId, step, build });

async function close(g: Game): Promise<void> {
  await sql`
    update public.rooms
    set game_state = game_state || jsonb_build_object(
      'endsAt', now() - interval '1 minute', 'closesAt', now() - interval '1 minute'
    )
    where id = ${g.roomId}
  `;
}

async function runOut(g: Game, p: Person = g.owner): Promise<State> {
  await close(g);
  const res = await call(p, {
    action: 'advance',
    roomId: g.roomId,
    step: (await state(g)).step,
  });
  expect(res).toMatchObject({ status: 200, body: { applied: true } });
  return state(g);
}

const view = async (g: Game, p: Person): Promise<KankicizAnswer> => {
  const res = await call(p, { action: 'view', roomId: g.roomId });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body as KankicizAnswer;
};

describe('kankiciz: a game (§4.6.11)', { timeout: SLOW }, () => {
  it('has everyone tell once at a table of four; the best total wins', async () => {
    const g = await game(5, [4]);
    const watcher = g.people[4] as Person;
    const expected: Record<string, number> = {};
    for (let n = 0; n < 4; n += 1) {
      const r = await round(g);
      expect(r.s).toMatchObject({ phase: 'build', round: n, rounds: 4 });
      const [first, second, third] = r.makers as [Person, Person, Person];
      // All five right, three right, nothing.
      await submit(g, first, r.s.step, r.target);
      await submit(g, second, r.s.step, { ...r.target, c: null, e: null });
      expect((await submit(g, third, r.s.step, NOTHING)).body).toMatchObject({
        applied: true,
        room: { phase: 'reveal' },
      });
      const add = (p: Person, points: number) => {
        expected[p.sessionId] = (expected[p.sessionId] ?? 0) + points;
      };
      add(first, 7);
      add(second, 3);
      add(third, 0);
      add(r.teller, 5);
      const s = await state(g);
      expect(s.scores).toEqual(expected);
      expect(s.reveal?.target).toEqual(r.target);
      for (const p of [r.teller, ...r.makers]) {
        await call(p, { action: 'ready', roomId: g.roomId, step: s.step });
      }
    }
    const r = await roomRow(g.roomId);
    expect(r.concept).toBeNull();
    const last = (r.game_state as State).lastGame?.kankiciz as KankicizState;
    const best = Math.max(...Object.values(expected));
    expect(last).toMatchObject({ phase: 'over', scores: expected });
    expect(last.winners?.every((w) => expected[w] === best)).toBe(true);
    const results = await sql`
      select user_id, score, won from public.game_results
      where room_id = ${g.roomId} and concept = 'kankiciz'
    `;
    expect(results).toHaveLength(4);
    for (const row of results) {
      expect(row.won).toBe(row.score === best);
      expect(row.user_id).not.toBe(watcher.userId);
    }
  });

  it('is the game of the pairs’ history: who leaves while it runs, who stays to the end', async () => {
    const g = await game(4);
    await sql`
      update public.room_members set joined_at = joined_at - interval '4 minutes'
      where room_id = ${g.roomId}
    `;
    const concepts = async () =>
      (await sql`select concept from public.play_history where room_id = ${g.roomId}`).map(
        (row) => row.concept as string,
      );
    const leaver = g.people[3] as Person;
    expect(await rooms(leaver, { action: 'leave', roomId: g.roomId })).toMatchObject({
      status: 200,
    });
    const during = await concepts();
    expect(during.length).toBeGreaterThan(0);
    expect(new Set(during)).toEqual(new Set(['kankiciz']));
    // The game runs to its end, then the owner ends the table.
    for (let n = 0; n < 12 && (await roomRow(g.roomId)).concept; n += 1) await runOut(g);
    expect((await state(g)).lastGame).toMatchObject({ concept: 'kankiciz', abandoned: false });
    expect(await rooms(g.owner, { action: 'end' })).toMatchObject({
      status: 200,
    });
    const after = await concepts();
    expect(after.length).toBeGreaterThan(during.length);
    expect(new Set(after)).toEqual(new Set(['kankiciz']));
  });

  it('has a table of three tell twice, and starts neither with two nor for a guest', async () => {
    const g = await table(3, [2]);
    expect(await call(g.owner, { action: 'start', roomId: g.roomId })).toMatchObject({
      body: errorBody('not_enough_players'),
    });
    await rooms(g.people[2] as Person, { action: 'pick', roomId: g.roomId, pick: null });
    expect(await call(g.people[1] as Person, { action: 'start', roomId: g.roomId })).toMatchObject({
      body: errorBody('not_owner'),
    });
    await call(g.owner, { action: 'start', roomId: g.roomId });
    const s = await state(g);
    expect(s.rounds).toBe(6);
    expect(s.tellers).toEqual([...s.seats, ...s.seats]);
  });
});

describe('kankiciz: leaks (rules 3 and 4)', { timeout: SLOW }, () => {
  it('sends the secret kanki to the teller and a watcher only, and no build before the reveal', async () => {
    const g = await game(5, [4]);
    const { s, teller, makers, target } = await round(g);
    const [a, b] = makers as [Person, Person];
    expect((await view(g, teller)).view).toEqual({ role: 'teller', target });
    expect((await view(g, g.people[4] as Person)).view).toEqual({ role: 'watcher', target });
    expect((await view(g, a)).view).toEqual({ role: 'maker', build: null });

    const sent = await submit(g, a, s.step, target);
    expect(sent.body).toMatchObject({ applied: true, view: { role: 'maker', build: target } });
    expect((await view(g, b)).view).toEqual({ role: 'maker', build: null });
    // The row every phone at the table reads.
    const { data } = await b.client.from('rooms').select('game_state').eq('id', g.roomId).single();
    const open = data?.game_state as unknown as State;
    expect(open.done).toEqual([a.sessionId]);
    expect(open.reveal).toBeNull();
    expect(Object.keys(open).sort()).toEqual(
      [
        ...[
          'best',
          'closesAt',
          'done',
          'endsAt',
          'fulls',
          'gameNo',
          'gone',
          'options',
          'phase',
          'points',
          'ready',
        ],
        ...['reveal', 'round', 'rounds', 'scores', 'seats', 'step', 'tellers', 'winners'],
      ].sort(),
    );
    const direct = await b.client.from('game_secrets').select('*');
    expect(direct.data ?? []).toEqual([]);
  });

  it('shows nothing to one who left the game, nor to a stranger', async () => {
    const g = await game(4);
    const { makers } = await round(g);
    // Leaving the game alone is not the owner's.
    const left = makers.find((p) => p !== g.owner) as Person;
    await rooms(left, { action: 'leave-game', roomId: g.roomId });
    expect((await view(g, left)).view).toEqual({ role: 'out' });
    const stranger = await person(venue, 5);
    expect(await call(stranger, { action: 'view', roomId: g.roomId })).toMatchObject({
      body: errorBody('not_in_room'),
    });
  });

  it('keeps the server’s functions from a signed-in person', async () => {
    const g = await game(3);
    const p = g.people[1] as Person;
    const res = await p.client.rpc('kankiciz_read', {
      target_user_id: p.userId,
      target_room_id: g.roomId,
    });
    expect(res.error?.code).toBe('42501');
  });

  it('tells the start what everyone at the table wears, so the secret kanki is nobody’s', async () => {
    const g = await table(3);
    const looks = await sql`
      select capsule_look from public.profiles where id in ${sql(g.people.map((p) => p.userId))}
    `;
    const [row] = await sql`
      select public.kankiciz_pregame_read(${g.owner.userId}::uuid, ${g.roomId}::uuid) as page
    `;
    expect((row?.page as { looks: string[] }).looks.sort()).toEqual(
      looks.flatMap((l) => (l.capsule_look ? [l.capsule_look as string] : [])).sort(),
    );
  });
});

describe('kankiciz: the actions', { timeout: SLOW }, () => {
  it('refuses the teller’s build, a part not on offer and a build after the phase closed', async () => {
    const g = await game(4);
    const { s, teller, makers, target } = await round(g);
    const a = makers[0] as Person;
    expect(await submit(g, teller, s.step, target)).toMatchObject({
      body: errorBody('not_player'),
    });
    expect(await submit(g, a, s.step, { ...target, h: 'astronot' })).toMatchObject({
      body: errorBody('bad_request'),
    });
    await close(g);
    expect(await submit(g, a, s.step, target)).toMatchObject({ body: { applied: false } });
    expect((await secret(g)).builds).toEqual({});
  });

  it('counts every build when all phones send at the same moment', async () => {
    const g = await game(8);
    const { s, makers, target, teller } = await round(g);
    const sent = await Promise.all(makers.map((p) => submit(g, p, s.step, target)));
    expect(sent.map((r) => (r.body as KankicizAnswer).applied)).toEqual(Array(7).fill(true));
    const after = await state(g);
    expect(after.phase).toBe('reveal');
    expect(after.scores[teller.sessionId]).toBe(5);
    for (const p of makers) expect(after.scores[p.sessionId]).toBe(KANKICIZ.fullBonus + 5);
    expect(lookOfParts(after.reveal?.target as KankicizParts)).toBe(lookOfParts(target));
  });
});

describe('kankiciz: the clock (IDEMPOTENT_CALLS)', { timeout: SLOW }, () => {
  it('changes nothing with an early advance, and the same call twice gives the same state', async () => {
    const g = await game(4);
    const { s, makers, target } = await round(g);
    const a = makers[0] as Person;
    const adv = (step: number) => call(a, { action: 'advance', roomId: g.roomId, step });
    expect(await adv(s.step)).toMatchObject({ status: 200, body: { applied: false } });
    expect(await state(g)).toEqual(s);
    expect(await view(g, a)).toEqual(await view(g, a));

    await submit(g, a, s.step, target);
    const once = await state(g);
    expect(await submit(g, a, s.step, NOTHING)).toMatchObject({
      status: 200,
      body: { applied: false, view: { role: 'maker', build: target } },
    });
    expect(await state(g)).toEqual(once);

    const reveal = await runOut(g, a);
    expect(reveal.phase).toBe('reveal');
    expect(await adv(s.step)).toMatchObject({ body: { applied: false } });
    expect(await state(g)).toEqual(reveal);

    const ready = () => call(a, { action: 'ready', roomId: g.roomId, step: reveal.step });
    expect(await ready()).toMatchObject({ body: { applied: true } });
    const waited = await state(g);
    expect(await ready()).toMatchObject({ body: { applied: false } });
    expect(await state(g)).toEqual(waited);
    expect(await runOut(g)).toMatchObject({ phase: 'build', round: 1 });
  });

  it('moves once when several phones advance at the same moment', async () => {
    const g = await game(4);
    const { s } = await round(g);
    await close(g);
    const all = await Promise.all(
      g.people.map((p) => call(p, { action: 'advance', roomId: g.roomId, step: s.step })),
    );
    expect(all.filter((r) => (r.body as KankicizAnswer).applied)).toHaveLength(1);
    expect(await state(g)).toMatchObject({ phase: 'reveal', step: s.step + 1 });
  });
});

describe('kankiciz: leaving', { timeout: SLOW }, () => {
  it('of the teller drops the round at once', async () => {
    const g = await game(4);
    const { s, teller, makers, target } = await round(g);
    await submit(g, makers[0] as Person, s.step, target);
    // The table's owner may leave only with the table ("Oyunu bitir" is theirs): leave it here.
    await rooms(teller, { action: 'leave', roomId: g.roomId });
    await call(makers[1] as Person, { action: 'advance', roomId: g.roomId, step: s.step });
    const now = await state(g);
    expect(now).toMatchObject({ phase: 'build', round: 1, gone: [teller.sessionId] });
    expect(Object.values(now.scores)).toEqual([0, 0, 0, 0]);
  });

  it('of the last maker everyone waits for opens the round without them', async () => {
    const g = await game(4);
    const { s, makers, target } = await round(g);
    const [a, b, c] = makers as [Person, Person, Person];
    await submit(g, a, s.step, target);
    await submit(g, b, s.step, NOTHING);
    await rooms(c, { action: 'leave', roomId: g.roomId });
    await call(a, { action: 'advance', roomId: g.roomId, step: s.step });
    const now = await state(g);
    expect(now.phase).toBe('reveal');
    expect(Object.keys(now.reveal?.builds ?? {}).sort()).toEqual([a.sessionId, b.sessionId].sort());
  });

  it('abandons the game below two players: no results', async () => {
    const g = await game(3);
    await rooms(g.people[1] as Person, { action: 'leave-game', roomId: g.roomId });
    expect((await roomRow(g.roomId)).concept).toBe('kankiciz');
    await rooms(g.people[2] as Person, { action: 'leave-game', roomId: g.roomId });
    const r = await roomRow(g.roomId);
    expect(r.concept).toBeNull();
    expect((r.game_state as State).lastGame).toMatchObject({
      concept: 'kankiciz',
      abandoned: true,
    });
    expect(await sql`select 1 from public.game_results where room_id = ${g.roomId}`).toHaveLength(
      0,
    );
  });
});

// Rule 10: check-in → rooms → game_players → game_secrets. A write takes the table, then the secret;
// a leaving holds the table while it stamps game_players and its trigger takes the secret.
describe('kankiciz: locks (rule 10)', { timeout: SLOW }, () => {
  it('lets a write and a leaving wait for each other in the table’s order; nothing deadlocks', async () => {
    for (const leaveFirst of [true, false]) {
      const g = await game(4);
      const { s, sec, makers, target } = await round(g);
      const leaves = makers.find((p) => p !== g.owner) as Person;
      const stays = makers.find((p) => p !== leaves) as Person;
      const asJson = (x: unknown) => sql.json(x as never);
      const next = { ...s, done: [stays.sessionId] };
      const nextSecret = { ...sec, builds: { [stays.sessionId]: target } };
      const first = postgres(dbUrl, { max: 1, onnotice: () => {} });
      const second = postgres(dbUrl, { max: 1, onnotice: () => {} });
      const writing = (q: postgres.Sql | postgres.TransactionSql) =>
        q`select (public.kankiciz_commit(
          ${stays.userId}::uuid, ${g.roomId}::uuid, ${asJson(s)}::jsonb, ${sec.rev},
          ${stays.sessionId}::uuid, 'before', ${asJson(next)}::jsonb, ${asJson(nextSecret)}::jsonb
        ) ->> 'ok')::boolean as ok`;
      const leaving = (q: postgres.Sql | postgres.TransactionSql) =>
        q`select (public.rooms_leave_game(${leaves.userId}::uuid, ${g.roomId}::uuid)).id`;
      try {
        let later: Promise<unknown> = Promise.resolve();
        await first.begin(async (tx) => {
          await (leaveFirst ? leaving(tx) : writing(tx));
          later = (leaveFirst ? writing(second) : leaving(second))
            .execute()
            .catch((err: unknown) => err);
          await waitUntilBlocked(leaveFirst ? 'kankiciz_commit' : 'rooms_leave_game');
        });
        expect(await later).toMatchObject([leaveFirst ? { ok: false } : { id: g.roomId }]);
      } finally {
        await Promise.all([first.end(), second.end()]);
      }
      const now = await state(g);
      expect(now.gone).toEqual([leaves.sessionId]);
      expect(now.done).toEqual(leaveFirst ? [] : [stays.sessionId]);
      for (const phone of TABLE_PHONES) await deleteUserByPhone(phone);
    }
  });

  it('lets a start wait for the page’s closing; nothing deadlocks', async () => {
    const g = await table(3);
    const first = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      let later: Promise<{ status: number; body: unknown }> = Promise.resolve({
        status: 0,
        body: null,
      });
      await first.begin(async (tx) => {
        await tx`select (public.rooms_end_game(${g.owner.userId}::uuid, ${g.roomId}::uuid)).id`;
        later = call(g.owner, { action: 'start', roomId: g.roomId });
        await waitUntilBlocked('kankiciz_start');
      });
      expect(await later).toMatchObject({ body: errorBody('no_game') });
    } finally {
      await first.end();
    }
    expect((await roomRow(g.roomId)).concept).toBeNull();
  });
});
