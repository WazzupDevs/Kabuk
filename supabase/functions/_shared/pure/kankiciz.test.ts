import { describe, expect, it } from 'vitest';

import { normalizeLook } from './capsule.ts';
import {
  decideAction,
  forbiddenWords,
  hitsOf,
  KANKICIZ,
  KANKICIZ_FAMILIES,
  KANKICIZ_SLOTS,
  type KankicizBuild,
  type KankicizParts,
  type KankicizRequest,
  type KankicizSecret,
  type KankicizState,
  lookOfParts,
  makersOf,
  partName,
  partsOfLook,
  pointsFor,
  publicState,
  roundsFor,
  slotPool,
  startGame,
  tellerOf,
  viewFor,
} from './kankiciz.ts';

const NOW = new Date('2026-12-22T20:00:00.000Z');
const later = (iso: string, ms = 0) => new Date(Date.parse(iso) + ms);

// A repeatable random (mulberry32).
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

type Game = { state: KankicizState; secret: KankicizSecret };

const ids = (n: number) => Array.from({ length: n }, (_, i) => `s${i}`);
const start = (players: number, seed = 1, avoid: string[] = []): Game =>
  startGame({ seats: ids(players), avoid, random: seeded(seed), now: NOW });

const target = (g: Game): KankicizParts =>
  (g.secret.plan[g.state.round] as Game['secret']['plan'][0]).target;

// The round's kanki with `wrong` slots left wrong (an option that is not the right one).
function build(g: Game, wrong: number): KankicizBuild {
  const t = target(g);
  const out: KankicizBuild = { ...t };
  for (const slot of KANKICIZ_SLOTS.slice(0, wrong)) {
    out[slot] = g.state.options[slot].find((id) => id !== t[slot]) as string;
  }
  return out;
}

function act(g: Game, sid: string, request: KankicizRequest, now = NOW): Game {
  const d = decideAction(g.state, g.secret, sid, request, now);
  if (d.kind !== 'applied') throw new Error(JSON.stringify(d));
  return { state: d.state, secret: d.secret };
}
const submit = (g: Game, sid: string, b: KankicizBuild, now = NOW) =>
  act(g, sid, { action: 'submit', step: g.state.step, build: b }, now);
const advance = (g: Game) =>
  act(g, 's0', { action: 'advance', step: g.state.step }, later(g.state.closesAt));

function playRound(g: Game, wrong = 0): Game {
  let next = g;
  for (const s of makersOf(g.state)) next = submit(next, s, build(g, wrong));
  return next;
}

describe('the parts', () => {
  it('are all in the catalogue, once each, enough for eight different rounds', () => {
    for (const slot of KANKICIZ_SLOTS) {
      const pool = slotPool(slot);
      expect(new Set(pool).size).toBe(pool.length);
      expect(pool.length).toBeGreaterThanOrEqual(KANKICIZ.maxPlayers);
      for (const id of pool) expect(partName(slot, id), `${slot}:${id}`).not.toBe('');
      for (const family of KANKICIZ_FAMILIES[slot]) {
        expect(pool.length - family.length).toBeGreaterThanOrEqual(KANKICIZ.optionCount);
      }
    }
  });

  it('make a look code the capsule draws as it is, and read back from one', () => {
    const t = target(start(4));
    expect(normalizeLook(lookOfParts(t))).toBe(lookOfParts(t));
    expect(partsOfLook(lookOfParts(t))).toEqual(t);
    expect(partsOfLook('c:mor e:klasik f:kare')).toEqual({
      c: 'mor',
      e: 'klasik',
      h: null,
      m: null,
      n: null,
    });
    expect(lookOfParts({ c: 'mor', e: null, h: null, m: null, n: null })).toBe('c:mor');
  });
});

describe('the deal', () => {
  it('gives eight different options with the right one and three of its family', () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const g = start(8, seed);
      for (const { target: t, options } of g.secret.plan) {
        for (const slot of KANKICIZ_SLOTS) {
          const o = options[slot];
          expect(new Set(o).size).toBe(KANKICIZ.optionCount);
          expect(o).toHaveLength(KANKICIZ.optionCount);
          expect(o).toContain(t[slot]);
          const family = KANKICIZ_FAMILIES[slot].find((f) => f.includes(t[slot])) ?? [];
          expect(o.filter((id) => family.includes(id))).toHaveLength(
            1 + Math.min(KANKICIZ.lookAlikes, family.length - 1),
          );
        }
      }
    }
  });

  it('does not make a part the right one twice in a game', () => {
    const g = start(8, 3);
    for (const slot of KANKICIZ_SLOTS) {
      expect(new Set(g.secret.plan.map((r) => r.target[slot])).size).toBe(8);
    }
  });

  it('never deals a kanki somebody at the table wears, whatever is on their face', () => {
    const first = lookOfParts(target(start(4, 7)));
    const again = start(4, 7, [`${first} f:kare`]);
    expect(lookOfParts(target(again))).not.toBe(first);
  });

  it('has everyone tell once, at a table of three twice', () => {
    expect([3, 4, 8].map(roundsFor)).toEqual([6, 4, 8]);
    expect(start(3).state.tellers).toEqual(['s0', 's1', 's2', 's0', 's1', 's2']);
    expect(start(5).state.tellers).toEqual(ids(5));
  });
});

describe('a round', () => {
  it('opens as soon as every maker is done and gives the points', () => {
    let g = start(4);
    const round = g;
    g = submit(g, 's1', build(round, 0));
    g = submit(g, 's2', build(round, 2));
    expect(g.state.phase).toBe('build');
    expect(g.state.done).toEqual(['s1', 's2']);
    g = submit(g, 's3', { c: null, e: null, h: null, m: null, n: null });
    expect(g.state.phase).toBe('reveal');
    expect(g.state.reveal?.target).toEqual(target(round));
    expect(g.state.reveal?.hits).toEqual({ s1: 5, s2: 3, s3: 0 });
    // Five right and the bonus, three right, none; the teller what the best maker got right.
    expect(g.state.points).toEqual({ s0: 5, s1: 7, s2: 3, s3: 0 });
    expect(g.state.scores).toEqual({ s0: 5, s1: 7, s2: 3, s3: 0 });
  });

  it('gives 1 a part and 2 more for all five', () => {
    expect([0, 1, 4, 5].map(pointsFor)).toEqual([0, 1, 4, 7]);
    const g = start(3);
    expect(hitsOf(build(g, 2), target(g))).toBe(3);
  });

  it('takes one build from each; a second changes nothing', () => {
    const g = submit(start(4), 's1', build(start(4), 0));
    expect(
      decideAction(g.state, g.secret, 's1', { action: 'submit', step: 1, build: build(g, 5) }, NOW),
    ).toEqual({ kind: 'noop' });
  });

  it('refuses the teller, a watcher and a part that is not on offer', () => {
    const g = start(4);
    const by = (sid: string, b: KankicizBuild) =>
      decideAction(g.state, g.secret, sid, { action: 'submit', step: 1, build: b }, NOW);
    expect(by('s0', build(g, 0))).toEqual({ kind: 'error', code: 'not_player' });
    expect(by('x', build(g, 0))).toEqual({ kind: 'error', code: 'not_player' });
    expect(by('s1', { ...build(g, 0), h: 'astronot' })).toEqual({
      kind: 'error',
      code: 'bad_request',
    });
  });

  it('takes what the phones send at the end, for the grace seconds, and nothing after', () => {
    const g = start(4);
    const inGrace = submit(g, 's1', build(g, 0), later(g.state.endsAt, 1000));
    expect(inGrace.state.done).toEqual(['s1']);
    expect(
      decideAction(
        g.state,
        g.secret,
        's1',
        { action: 'submit', step: 1, build: build(g, 0) },
        later(g.state.closesAt),
      ),
    ).toEqual({ kind: 'noop' });
  });

  it('moves by the clock only once it closed, one phase at a time', () => {
    const g = start(4);
    const by = (now: Date, step = 1) =>
      decideAction(g.state, g.secret, 'x', { action: 'advance', step }, now).kind;
    expect(by(later(g.state.endsAt))).toBe('noop');
    expect(by(later(g.state.closesAt), 2)).toBe('noop');
    expect(by(later(g.state.closesAt))).toBe('applied');
    const reveal = advance(g);
    expect(reveal.state.phase).toBe('reveal');
    expect(reveal.state.points).toEqual({ s0: 0, s1: 0, s2: 0, s3: 0 });
  });

  it('goes on when everyone is ready, with new parts and an empty easel', () => {
    let g = playRound(start(3));
    for (const s of ['s0', 's1']) g = act(g, s, { action: 'ready', step: 2 });
    expect(g.state.phase).toBe('reveal');
    g = act(g, 's2', { action: 'ready', step: 2 });
    expect(g.state).toMatchObject({ phase: 'build', step: 3, round: 1, done: [], reveal: null });
    expect(tellerOf(g.state)).toBe('s1');
    expect(g.state.options).toEqual(g.secret.plan[1]?.options);
    expect(g.secret.builds).toEqual({});
  });
});

describe('the end', () => {
  it('comes after the last round; the highest total wins, equal ones share it', () => {
    let g = start(4);
    for (let n = 0; n < 4; n += 1) g = advance(playRound(g, n === 0 ? 0 : 5));
    expect(g.state.phase).toBe('over');
    expect(g.state.winners).toEqual(['s1', 's2', 's3']);
  });

  it('keeps each player’s best kanki and how many were all right', () => {
    let g = start(4);
    const first = build(g, 0);
    for (let n = 0; n < 4; n += 1) g = advance(playRound(g, n === 0 ? 0 : 3));
    expect(g.state.best.s1).toEqual({ build: first, hits: 5 });
    expect(g.state.best.s0?.hits).toBe(2);
    expect(g.state.fulls).toEqual({ s1: 1, s2: 1, s3: 1 });
  });

  it('has no winner when nobody got anything', () => {
    let g = start(4);
    while (g.state.phase !== 'over') g = advance(g);
    expect(g.state.winners).toEqual([]);
  });
});

describe('leaving', () => {
  const leave = (g: Game, sid: string): Game => ({
    ...g,
    state: { ...g.state, gone: [...g.state.gone, sid] },
  });

  it('of the teller drops the round and passes over their later turns', () => {
    const g = advance(leave(start(3), 's0'));
    expect(g.state).toMatchObject({ phase: 'build', round: 1, scores: { s0: 0, s1: 0, s2: 0 } });
    expect(advance(advance(advance(advance(g)))).state).toMatchObject({ phase: 'build', round: 4 });
  });

  it('of a maker leaves them out of the reveal and of the win', () => {
    let g = start(4);
    const round = g;
    g = submit(g, 's1', build(round, 0));
    g = leave(g, 's1');
    g = submit(g, 's2', build(round, 1));
    g = submit(g, 's3', build(round, 2));
    expect(g.state.phase).toBe('reveal');
    expect(Object.keys(g.state.reveal?.builds ?? {})).toEqual(['s2', 's3']);
    expect(g.state.points).toEqual({ s0: 4, s2: 4, s3: 3 });
  });
});

describe('what leaves the server (rule 3)', () => {
  it('shows the secret kanki to the teller and the watchers, not to a maker or one who left', () => {
    const g = start(4);
    expect(viewFor('s0', g.state, g.secret)).toEqual({ role: 'teller', target: target(g) });
    expect(viewFor('x', g.state, g.secret)).toEqual({ role: 'watcher', target: target(g) });
    expect(viewFor('s1', g.state, g.secret)).toEqual({ role: 'maker', build: null });
    expect(viewFor('s1', { ...g.state, gone: ['s1'] }, g.secret)).toEqual({ role: 'out' });
  });

  it('says who is done while building, never what they built or what is right', () => {
    const g = submit(start(4), 's1', build(start(4), 0));
    const open = publicState({ ...g.state, plan: g.secret.plan } as KankicizState);
    expect(open.reveal).toBeNull();
    expect(open).not.toHaveProperty('plan');
    expect(open.done).toEqual(['s1']);
    expect(viewFor('s1', g.state, g.secret)).toEqual({ role: 'maker', build: build(g, 0) });
    expect(viewFor('s2', g.state, g.secret)).toEqual({ role: 'maker', build: null });
  });

  it('names the words the teller may not say', () => {
    expect(
      forbiddenWords({ c: 'mor', e: 'yildiz', h: 'korsan', m: 'vampir', n: 'papyon' }),
    ).toEqual(['Mor', 'Yıldız göz', 'Korsan şapkası', 'Vampir dişleri', 'Papyon']);
  });
});
