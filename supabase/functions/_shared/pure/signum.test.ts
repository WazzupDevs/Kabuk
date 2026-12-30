import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { prepareTerms } from './profanity.ts';
import {
  actionKey,
  answerOffer,
  cleanPregame,
  approveCaptain,
  dealKey,
  decideAction,
  dropFromPregame,
  emptyPregame,
  expired,
  isBoardWord,
  leaveGame,
  offerCaptain,
  pickWords,
  pregameAgain,
  publicState,
  randomOffer,
  repeatOf,
  respond,
  seatsAtStart,
  SIGNUM,
  SIGNUM_IDEMPOTENT_ACTIONS,
  type SignumActor,
  type SignumDecision,
  type SignumKind,
  type SignumPicks,
  type SignumRequest,
  type SignumSeat,
  type SignumSecret,
  type SignumState,
  type SignumTeam,
  startGame,
  tilesLeft,
  tooAlike,
  validateClue,
  viewFor,
  volunteer,
  withTries,
} from './signum.ts';

const profanity = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '../../../../content/profanity-tr.json'), 'utf8'),
) as { terms: string[]; wholeWords: string[] };
const terms = prepareTerms(profanity.terms, profanity.wholeWords);

// A seeded generator (mulberry32): the same seed, the same game.
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 26 letters × 26: words that are never too alike for one board (each a different first four).
const POOL = Array.from({ length: 260 }, (_, i) => {
  const a = String.fromCharCode(97 + (i % 26));
  const b = String.fromCharCode(97 + Math.floor(i / 26));
  return `${a}${b}${a}${b}x`;
});

const CHANNELS = { a: 'chan-a', b: 'chan-b' };

const SEATS: SignumSeat[] = [
  { sid: 'ada', team: 'a', role: 'captain' },
  { sid: 'bora', team: 'a', role: 'guesser' },
  { sid: 'cem', team: 'a', role: 'guesser' },
  { sid: 'deniz', team: 'b', role: 'captain' },
  { sid: 'ece', team: 'b', role: 'guesser' },
  { sid: 'fuat', team: 'b', role: 'guesser' },
];

const T0 = new Date('2026-11-05T12:00:00.000Z');
const later = (seconds: number) => new Date(T0.getTime() + seconds * 1000);

const actor = (sid: string): SignumActor => ({
  sid,
  seat: SEATS.find((s) => s.sid === sid) ?? null,
});

function newGame(seed = 1) {
  const started = startGame(
    { gameNo: 1, seats: SEATS, pool: POOL, now: T0, channels: CHANNELS },
    rng(seed),
  );
  if ('error' in started) throw new Error(started.error);
  return started;
}

type Game = { state: SignumState; secret: SignumSecret };

function act(game: Game, sid: string, request: SignumRequest, now = T0): SignumDecision {
  return decideAction(game.state, game.secret, actor(sid), request, now, terms);
}

function apply(game: Game, sid: string, request: SignumRequest, now = T0): Game {
  const d = act(game, sid, request, now);
  if (d.kind !== 'applied') throw new Error(`not applied: ${JSON.stringify(d)}`);
  return { state: d.state, secret: d.secret };
}

// A game in its first guess: everyone ready, the starter's captain gave a clue for 2.
function inGuess(seed = 1): Game & { team: 'a' | 'b'; captain: string; guessers: string[] } {
  let g: Game = newGame(seed);
  for (const s of SEATS) {
    const d = act(g, s.sid, { action: 'ready', step: g.state.step });
    if (d.kind === 'applied') g = { state: d.state, secret: d.secret };
  }
  const team = g.state.turn;
  const captain = SEATS.find((s) => s.team === team && s.role === 'captain')?.sid ?? '';
  g = apply(g, captain, { action: 'clue', step: g.state.step, word: 'Yaz', n: 2, actionId: 'c1' });
  const guessers = SEATS.filter((s) => s.team === team && s.role === 'guesser').map((s) => s.sid);
  return { ...g, team, captain, guessers };
}

const tileOf = (secret: SignumSecret, kind: SignumKind, skip: number[] = []) =>
  secret.key.findIndex((k, i) => k === kind && !skip.includes(i));

describe('SIGNUM', () => {
  it('deals 9, 8, 7 and 1 on 25 tiles', () => {
    expect(SIGNUM.starterTiles + SIGNUM.otherTiles + SIGNUM.neutralTiles + SIGNUM.blackTiles).toBe(
      SIGNUM.tiles,
    );
  });

  it('lists only actions decideAction knows as idempotent', () => {
    expect([...SIGNUM_IDEMPOTENT_ACTIONS].sort()).toEqual(
      ['advance', 'clue', 'end-turn', 'point', 'ready', 'reveal'].sort(),
    );
  });
});

describe('the board', () => {
  it('gives the starter 9 and the other team 8, for any seed', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const key = dealKey(seed % 2 ? 'a' : 'b', rng(seed));
      const count = (k: SignumKind) => key.filter((x) => x === k).length;
      const starter = seed % 2 ? 'a' : 'b';
      expect(count(starter)).toBe(9);
      expect(count(starter === 'a' ? 'b' : 'a')).toBe(8);
      expect(count('n')).toBe(7);
      expect(count('x')).toBe(1);
    }
  });

  it('starts either team', () => {
    const starters = new Set(Array.from({ length: 50 }, (_, i) => newGame(i + 1).state.starter));
    expect(starters).toEqual(new Set(['a', 'b']));
  });

  it('never puts two too-alike words on one board', () => {
    const pool = [...POOL, 'Balık', 'Balıkçı', 'Kale', 'Kalem', 'Masa', 'Masal'];
    for (let seed = 1; seed <= 300; seed++) {
      const words = pickWords(pool, rng(seed));
      expect(words).toHaveLength(25);
      const w = words ?? [];
      for (let i = 0; i < w.length; i++) {
        for (let j = i + 1; j < w.length; j++) expect(tooAlike(w[i] ?? '', w[j] ?? '')).toBe(false);
      }
    }
  });

  it('says no board when 25 distinct valid words cannot be found, whatever the count (A-15)', () => {
    // 300 words, but only 20 different starts.
    const pool = Array.from({ length: 300 }, (_, i) => `kele${'abcdefghijklmnopqrst'[i % 20]}${i}`);
    expect(pool.length).toBeGreaterThanOrEqual(SIGNUM.minPool);
    expect(pickWords(pool, rng(1))).toBeNull();
    const started = startGame(
      { gameNo: 1, seats: SEATS, pool, now: T0, channels: CHANNELS },
      rng(1),
    );
    expect(started).toEqual({ error: 'content_unavailable' });
  });

  it('keeps words that are not one word of letters off the board', () => {
    expect(isBoardWord('Spor salonu')).toBe(false);
    expect(isBoardWord('AVM2')).toBe(false);
    expect(isBoardWord('Su')).toBe(false);
    expect(isBoardWord('Kaşık')).toBe(true);
  });
});

describe('startGame', () => {
  it('needs the pool, two of each team and one captain each', () => {
    const start = (seats: SignumSeat[], pool = POOL) =>
      startGame({ gameNo: 1, seats, pool, now: T0, channels: CHANNELS }, rng(1));
    expect(start(SEATS, POOL.slice(0, SIGNUM.minPool - 1))).toEqual({
      error: 'content_unavailable',
    });
    expect(start(SEATS.slice(0, 3))).toEqual({ error: 'not_enough_players' });
    const noCaptain = SEATS.map((s) =>
      s.sid === 'deniz' ? { ...s, role: 'guesser' as const } : s,
    );
    expect(start(noCaptain)).toEqual({ error: 'captain_missing' });
    const twoCaptains = SEATS.map((s) =>
      s.sid === 'ece' ? { ...s, role: 'captain' as const } : s,
    );
    expect(start(twoCaptains)).toEqual({ error: 'captain_missing' });
  });

  it('opens with the role cards and a 30 s clock', () => {
    const { state } = newGame();
    expect(state.phase).toBe('role');
    expect(state.step).toBe(1);
    expect(Date.parse(state.endsAt ?? '') - T0.getTime()).toBe(SIGNUM.roleSeconds * 1000);
    expect(state.board.every((t) => t.open === null)).toBe(true);
  });
});

describe('validateClue', () => {
  const board = ['Sınav', 'Balık', 'Kale'];
  it('takes one word of letters and a number from 1 to 4', () => {
    expect(validateClue('Bayram', 2, board, terms)).toBe('ok');
    expect(validateClue(' Bayram ', 4, board, terms)).toBe('ok');
    expect(validateClue('Bayram', 0, board, terms)).toBe('bad_request');
    expect(validateClue('Bayram', 5, board, terms)).toBe('bad_request');
    expect(validateClue('Bayram', 1.5, board, terms)).toBe('bad_request');
  });

  it('refuses more than one word, marks, digits and spaced letters', () => {
    expect(validateClue('okul kapısı', 1, board, terms)).toBe('bad_clue');
    expect(validateClue('o k u l', 1, board, terms)).toBe('bad_clue');
    expect(validateClue('yaz!', 1, board, terms)).toBe('bad_clue');
    expect(validateClue('yaz2', 1, board, terms)).toBe('bad_clue');
    expect(validateClue('a', 1, board, terms)).toBe('bad_clue');
  });

  it('refuses profanity', () => {
    expect(validateClue('siktir', 1, board, terms)).toBe('bad_clue');
  });

  it('refuses a board word: equal, either one the start of the other, in any case (A-4)', () => {
    expect(validateClue('sınav', 1, board, terms)).toBe('clue_on_board');
    expect(validateClue('SINAV', 1, board, terms)).toBe('clue_on_board');
    expect(validateClue('Sinav', 1, board, terms)).toBe('clue_on_board');
    expect(validateClue('Sınavlar', 1, board, terms)).toBe('clue_on_board');
    expect(validateClue('Balıkçı', 1, board, terms)).toBe('clue_on_board');
    expect(validateClue('Kal', 1, board, terms)).toBe('clue_on_board');
    expect(validateClue('Kalp', 1, board, terms)).toBe('ok');
  });
});

describe('phases', () => {
  it('starts the clues once everyone is ready, with the starter', () => {
    let g: Game = newGame();
    for (const s of SEATS.slice(0, -1)) g = apply(g, s.sid, { action: 'ready', step: 1 });
    expect(g.state.phase).toBe('role');
    g = apply(g, 'fuat', { action: 'ready', step: 1 });
    expect(g.state.phase).toBe('clue');
    expect(g.state.turn).toBe(g.state.starter);
    expect(Date.parse(g.state.endsAt ?? '') - T0.getTime()).toBe(SIGNUM.clueSeconds * 1000);
  });

  it('a ready sent twice changes nothing', () => {
    const g = apply(newGame(), 'ada', { action: 'ready', step: 1 });
    expect(act(g, 'ada', { action: 'ready', step: 1 })).toEqual({ kind: 'noop' });
  });

  it('a clue gives n + 1 guesses and 60 s for the whole turn', () => {
    const g = inGuess();
    expect(g.state.phase).toBe('guess');
    expect(g.state.guessesLeft).toBe(3);
    const start = Date.parse(g.state.endsAt ?? '');
    const own = tileOf(g.secret, g.team);
    const marked = apply(g, g.guessers[0] ?? '', {
      action: 'point',
      step: g.state.step,
      tile: own,
      seq: 1,
    });
    const opened = apply(
      marked,
      g.guessers[0] ?? '',
      { action: 'reveal', step: marked.state.step, tile: own, actionId: 'r1' },
      later(10),
    );
    expect(opened.state.phase).toBe('guess');
    expect(opened.state.guessesLeft).toBe(2);
    // The clock does not start again on an opened tile.
    expect(Date.parse(opened.state.endsAt ?? '')).toBe(start);
  });

  it('a clue nobody gave in time passes the turn to the other team’s clue', () => {
    let g: Game = newGame();
    for (const s of SEATS) g = apply(g, s.sid, { action: 'ready', step: g.state.step });
    const team = g.state.turn;
    const d = act(g, 'bora', { action: 'advance', step: g.state.step }, later(SIGNUM.clueSeconds));
    expect(d.kind).toBe('applied');
    if (d.kind !== 'applied') return;
    expect(d.state.phase).toBe('clue');
    expect(d.state.turn).not.toBe(team);
  });

  it('an advance before the time, or for an old step, changes nothing', () => {
    const g = newGame();
    expect(act(g, 'bora', { action: 'advance', step: 1 }, later(5))).toEqual({ kind: 'noop' });
    expect(act(g, 'bora', { action: 'advance', step: 0 }, later(60))).toEqual({ kind: 'noop' });
  });

  it('a guess may end with no tile opened', () => {
    const g = inGuess();
    const ended = apply(g, g.guessers[0] ?? '', {
      action: 'end-turn',
      step: g.state.step,
      actionId: 'e1',
    });
    expect(ended.state.phase).toBe('clue');
    expect(ended.state.turn).not.toBe(g.team);
  });
});

describe('reveal', () => {
  function revealKind(kind: SignumKind | 'own' | 'other', seed = 1) {
    const g = inGuess(seed);
    const k: SignumKind =
      kind === 'own' ? g.team : kind === 'other' ? (g.team === 'a' ? 'b' : 'a') : kind;
    const tile = tileOf(g.secret, k);
    const who = g.guessers[0] ?? '';
    const marked = apply(g, who, { action: 'point', step: g.state.step, tile, seq: 1 });
    const d = act(marked, who, { action: 'reveal', step: marked.state.step, tile, actionId: 'r' });
    return { g, d, tile };
  }

  it('a neutral tile ends the turn', () => {
    const { d } = revealKind('n');
    expect(d.kind === 'applied' && d.result).toMatchObject({ outcome: 'neutral' });
    expect(d.kind === 'applied' && d.state.phase).toBe('clue');
  });

  it('the other team’s tile counts for them and ends the turn', () => {
    const { g, d } = revealKind('other');
    if (d.kind !== 'applied') throw new Error();
    expect(d.result).toMatchObject({ outcome: 'opponent' });
    const other = g.team === 'a' ? 'b' : 'a';
    expect(tilesLeft(d.state, d.secret.key, other)).toBe(
      tilesLeft(g.state, g.secret.key, other) - 1,
    );
    expect(d.state.turn).toBe(other);
  });

  it('the black card loses the game for the team that opened it', () => {
    const { g, d } = revealKind('x');
    if (d.kind !== 'applied') throw new Error();
    expect(d.state.phase).toBe('over');
    expect(d.state.winner).toBe(g.team === 'a' ? 'b' : 'a');
    expect(d.state.reason).toBe('black');
  });

  it('a team whose last tile opens wins, even when the other team opened it', () => {
    const g = inGuess();
    const other: SignumTeam = g.team === 'a' ? 'b' : 'a';
    // Every tile of the other team open but one.
    const theirs = g.secret.key.map((k, i) => (k === other ? i : -1)).filter((i) => i >= 0);
    const last = theirs.pop() ?? -1;
    const board = g.state.board.map((t, i) => (theirs.includes(i) ? { ...t, open: other } : t));
    const near: Game = { state: { ...g.state, board }, secret: g.secret };
    const who = g.guessers[0] ?? '';
    const marked = apply(near, who, { action: 'point', step: near.state.step, tile: last, seq: 1 });
    const d = act(marked, who, {
      action: 'reveal',
      step: marked.state.step,
      tile: last,
      actionId: 'r',
    });
    if (d.kind !== 'applied') throw new Error();
    expect(d.state.phase).toBe('over');
    expect(d.state.winner).toBe(other);
    expect(d.state.reason).toBe('cards');
    // A-7: the key opens to the table at the end.
    expect(publicState(d.state).key).toEqual(g.secret.key);
  });

  it('opens only the tile the guesser’s own mark is on', () => {
    const g = inGuess();
    const [first = '', second = ''] = g.guessers;
    const tile = tileOf(g.secret, 'n');
    const marked = apply(g, first, { action: 'point', step: g.state.step, tile, seq: 1 });
    expect(
      act(marked, second, { action: 'reveal', step: marked.state.step, tile, actionId: 'x' }),
    ).toEqual({
      kind: 'error',
      code: 'not_pointed',
    });
  });
});

describe('races and repeats', () => {
  it('of two valid reveals on different tiles for one step, only the first applies', () => {
    const g = inGuess();
    const [ece = '', fuat = ''] = g.guessers;
    const t8 = tileOf(g.secret, g.team);
    const t14 = tileOf(g.secret, g.team, [t8]);
    let m = apply(g, ece, { action: 'point', step: g.state.step, tile: t8, seq: 1 });
    m = apply(m, fuat, { action: 'point', step: m.state.step, tile: t14, seq: 1 });
    const step = m.state.step;
    // Both sent for the same step; the room's lock lets one through first.
    const first = act(m, ece, { action: 'reveal', step, tile: t8, actionId: 'e1' });
    if (first.kind !== 'applied') throw new Error();
    const afterFirst: Game = { state: first.state, secret: first.secret };
    const second = act(afterFirst, fuat, { action: 'reveal', step, tile: t14, actionId: 'f1' });
    expect(second).toMatchObject({ kind: 'not_applied', reason: 'stale_step', changed: false });
    expect(afterFirst.state.board[t14]?.open).toBeNull();
    // Fuat's mark stays; with the new step his reveal goes through.
    expect(afterFirst.secret.marks[g.team][fuat]?.tile).toBe(t14);
    expect(
      act(afterFirst, fuat, {
        action: 'reveal',
        step: afterFirst.state.step,
        tile: t14,
        actionId: 'f2',
      }).kind,
    ).toBe('applied');
  });

  it('of two reveals on the same tile, the second does not apply', () => {
    const g = inGuess();
    const [ece = '', fuat = ''] = g.guessers;
    const t = tileOf(g.secret, g.team);
    let m = apply(g, ece, { action: 'point', step: g.state.step, tile: t, seq: 1 });
    m = apply(m, fuat, { action: 'point', step: m.state.step, tile: t, seq: 1 });
    const step = m.state.step;
    const first = act(m, ece, { action: 'reveal', step, tile: t, actionId: 'e1' });
    if (first.kind !== 'applied') throw new Error();
    const second = act({ state: first.state, secret: first.secret }, fuat, {
      action: 'reveal',
      step,
      tile: t,
      actionId: 'f1',
    });
    expect(second).toMatchObject({ kind: 'not_applied', reason: 'stale_step' });
  });

  it('the same actionId with the same request answers the first result, even after the turn', () => {
    const g = inGuess();
    const who = g.guessers[0] ?? '';
    const t = tileOf(g.secret, 'n');
    const m = apply(g, who, { action: 'point', step: g.state.step, tile: t, seq: 1 });
    const request: SignumRequest = {
      action: 'reveal',
      step: m.state.step,
      tile: t,
      actionId: 'r1',
    };
    const first = act(m, who, request);
    if (first.kind !== 'applied') throw new Error();
    // The neutral tile ended the turn; the record stays.
    expect(first.state.phase).toBe('clue');
    const again = act({ state: first.state, secret: first.secret }, who, request, later(500));
    expect(again).toEqual({ kind: 'replayed', result: first.result });
  });

  it('the same actionId with other parameters is a conflict', () => {
    const g = inGuess();
    const [ece = ''] = g.guessers;
    const t = tileOf(g.secret, g.team);
    const m = apply(g, ece, { action: 'point', step: g.state.step, tile: t, seq: 1 });
    const done = apply(m, ece, { action: 'reveal', step: m.state.step, tile: t, actionId: 'r1' });
    const other = tileOf(done.secret, g.team, [t]);
    expect(
      act(done, ece, { action: 'reveal', step: m.state.step, tile: other, actionId: 'r1' }),
    ).toEqual({ kind: 'error', code: 'action_id_conflict' });
    expect(act(done, ece, { action: 'end-turn', step: m.state.step, actionId: 'r1' })).toEqual({
      kind: 'error',
      code: 'action_id_conflict',
    });
  });

  it('keys a record by person and id so that no pair can take another pair’s key', () => {
    expect(actionKey('a:b', 'c')).not.toBe(actionKey('a', 'b:c'));
  });

  it('someone else’s actionId neither replays their result nor says it was used', () => {
    const g = inGuess();
    const [ece = '', fuat = ''] = g.guessers;
    const t = tileOf(g.secret, g.team);
    const m = apply(g, ece, { action: 'point', step: g.state.step, tile: t, seq: 1 });
    const done = apply(m, ece, { action: 'reveal', step: m.state.step, tile: t, actionId: 'r1' });
    // Fuat sends Ece's id for her request: a request of his own, judged as any other.
    expect(
      act(done, fuat, { action: 'reveal', step: m.state.step, tile: t, actionId: 'r1' }),
    ).toMatchObject({ kind: 'not_applied', reason: 'stale_step' });
    // A captain with a guesser's id is turned away on the role, never answered from the record.
    expect(
      act(done, g.captain, { action: 'reveal', step: m.state.step, tile: t, actionId: 'r1' }),
    ).toEqual({ kind: 'error', code: 'not_guesser' });
  });

  it('a clue sent again answers the first result; with another number it is a conflict', () => {
    let g: Game = newGame();
    for (const s of SEATS) g = apply(g, s.sid, { action: 'ready', step: g.state.step });
    const captain = SEATS.find((s) => s.team === g.state.turn && s.role === 'captain')?.sid ?? '';
    const request: SignumRequest = {
      action: 'clue',
      step: g.state.step,
      word: 'Yaz',
      n: 2,
      actionId: 'c',
    };
    const first = act(g, captain, request);
    if (first.kind !== 'applied') throw new Error();
    const after: Game = { state: first.state, secret: first.secret };
    expect(act(after, captain, request)).toEqual({ kind: 'replayed', result: first.result });
    expect(act(after, captain, { ...request, n: 3 })).toEqual({
      kind: 'error',
      code: 'action_id_conflict',
    });
  });

  it('every action meant for IDEMPOTENT_CALLS changes nothing the second time', () => {
    const g = inGuess();
    const who = g.guessers[0] ?? '';
    const t = tileOf(g.secret, g.team);
    const cases: { sid: string; game: Game; request: SignumRequest; now?: Date }[] = [];
    const point: SignumRequest = { action: 'point', step: g.state.step, tile: t, seq: 5 };
    cases.push({ sid: who, game: g, request: point });
    const marked = apply(g, who, point);
    cases.push({
      sid: who,
      game: marked,
      request: { action: 'reveal', step: marked.state.step, tile: t, actionId: 'i1' },
    });
    cases.push({
      sid: who,
      game: marked,
      request: { action: 'end-turn', step: marked.state.step, actionId: 'i2' },
    });
    cases.push({ sid: 'bora', game: newGame(), request: { action: 'ready', step: 1 } });
    cases.push({
      sid: 'bora',
      game: newGame(),
      request: { action: 'advance', step: 1 },
      now: later(30),
    });
    let ready: Game = newGame();
    for (const s of SEATS) ready = apply(ready, s.sid, { action: 'ready', step: ready.state.step });
    const captain =
      SEATS.find((s) => s.team === ready.state.turn && s.role === 'captain')?.sid ?? '';
    cases.push({
      sid: captain,
      game: ready,
      request: { action: 'clue', step: ready.state.step, word: 'Kış', n: 1, actionId: 'i3' },
    });

    const seen = new Set<string>();
    for (const c of cases) {
      seen.add(c.request.action);
      const first = act(c.game, c.sid, c.request, c.now);
      expect(first.kind).toBe('applied');
      if (first.kind !== 'applied') continue;
      const after: Game = { state: first.state, secret: first.secret };
      const second = act(after, c.sid, c.request, c.now);
      // Nothing to write the second time: a replay of the first answer, or nothing at all.
      expect(['replayed', 'noop']).toContain(second.kind);
      if (second.kind === 'replayed') expect(second.result).toEqual(first.result);
    }
    expect([...seen].sort()).toEqual([...SIGNUM_IDEMPOTENT_ACTIONS].sort());
  });
});

describe('point and its seq', () => {
  it('the same seq and tile is a repeat; the same seq with another tile is a conflict', () => {
    const g = inGuess();
    const who = g.guessers[0] ?? '';
    const [t1, t2] = [tileOf(g.secret, 'n'), tileOf(g.secret, 'n', [tileOf(g.secret, 'n')])];
    const m = apply(g, who, { action: 'point', step: g.state.step, tile: t1, seq: 7 });
    expect(act(m, who, { action: 'point', step: m.state.step, tile: t1, seq: 7 })).toEqual({
      kind: 'replayed',
      result: { action: 'point', tile: t1, seq: 7 },
    });
    expect(act(m, who, { action: 'point', step: m.state.step, tile: t2, seq: 7 })).toEqual({
      kind: 'error',
      code: 'seq_conflict',
    });
    expect(act(m, who, { action: 'point', step: m.state.step, tile: null, seq: 7 })).toEqual({
      kind: 'error',
      code: 'seq_conflict',
    });
  });

  it('an older seq never comes back over a newer mark', () => {
    const g = inGuess();
    const who = g.guessers[0] ?? '';
    const t9 = tileOf(g.secret, 'n');
    const t8 = tileOf(g.secret, 'n', [t9]);
    const m = apply(g, who, { action: 'point', step: g.state.step, tile: t9, seq: 10 });
    expect(act(m, who, { action: 'point', step: m.state.step, tile: t8, seq: 9 })).toMatchObject({
      kind: 'not_applied',
      reason: 'outdated',
      changed: false,
    });
    expect(m.secret.marks[g.team][who]?.tile).toBe(t9);
  });

  it('keeps the last seq when the turn clears the marks', () => {
    const g = inGuess();
    const who = g.guessers[0] ?? '';
    const t = tileOf(g.secret, 'n');
    const m = apply(g, who, { action: 'point', step: g.state.step, tile: t, seq: 42 });
    const ended = apply(m, who, { action: 'end-turn', step: m.state.step, actionId: 'e' });
    expect(ended.secret.marks[g.team][who]).toEqual({ tile: null, seq: 42, sent: t });
    // The view gives the phone its seq back after a restart.
    expect(viewFor(actor(who), ended.secret)).toMatchObject({ mySeq: 42, marks: {} });
    // An old point from before the turn ended is still outdated, never a fresh mark.
    expect(
      act(ended, who, { action: 'point', step: ended.state.step, tile: t, seq: 41 }),
    ).toMatchObject({
      kind: 'not_applied',
      reason: 'outdated',
    });
  });

  it('a point does not change the open state and notifies only the team', () => {
    const g = inGuess();
    const d = act(g, g.guessers[0] ?? '', { action: 'point', step: g.state.step, tile: 0, seq: 1 });
    if (d.kind !== 'applied') throw new Error();
    expect(d.state).toBe(g.state);
    expect(d.notifyTeam).toBe(g.team);
  });
});

describe('a phase whose time ran out', () => {
  it('applies no action, and moves on in the same go even before any advance', () => {
    const g = inGuess();
    const who = g.guessers[0] ?? '';
    const t = tileOf(g.secret, g.team);
    const m = apply(g, who, { action: 'point', step: g.state.step, tile: t, seq: 1 });
    const late = later(SIGNUM.clueSeconds + SIGNUM.guessSeconds + 1);
    expect(expired(m.state, late)).toBe(true);
    for (const request of [
      { action: 'reveal', step: m.state.step, tile: t, actionId: 'late' },
      { action: 'end-turn', step: m.state.step, actionId: 'late2' },
      { action: 'point', step: m.state.step, tile: t, seq: 2 },
    ] satisfies SignumRequest[]) {
      const d = act(m, who, request, late);
      expect(d).toMatchObject({ kind: 'not_applied', reason: 'phase_expired', changed: true });
      if (d.kind !== 'not_applied') continue;
      expect(d.state.board[t]?.open).toBeNull();
      expect(d.state.phase).toBe('clue');
      expect(d.state.turn).not.toBe(g.team);
      // An advance after it, for the old step, changes nothing.
      expect(
        act(
          { state: d.state, secret: d.secret },
          'bora',
          { action: 'advance', step: m.state.step },
          late,
        ),
      ).toEqual({
        kind: 'noop',
      });
    }
  });

  it('a late clue is not applied and the turn has passed', () => {
    let g: Game = newGame();
    for (const s of SEATS) g = apply(g, s.sid, { action: 'ready', step: g.state.step });
    const captain = SEATS.find((s) => s.team === g.state.turn && s.role === 'captain')?.sid ?? '';
    const d = act(
      g,
      captain,
      { action: 'clue', step: g.state.step, word: 'Yaz', n: 1, actionId: 'late' },
      later(SIGNUM.roleSeconds + SIGNUM.clueSeconds + 1),
    );
    expect(d).toMatchObject({ kind: 'not_applied', reason: 'phase_expired' });
    if (d.kind === 'not_applied') expect(d.secret.actions.late).toBeUndefined();
  });
});

describe('who may act', () => {
  it('turns away the wrong role, the other team and observers', () => {
    const g = inGuess();
    const other = g.team === 'a' ? 'b' : 'a';
    const otherGuesser = SEATS.find((s) => s.team === other && s.role === 'guesser')?.sid ?? '';
    const step = g.state.step;
    expect(act(g, otherGuesser, { action: 'point', step, tile: 0, seq: 1 })).toEqual({
      kind: 'error',
      code: 'not_your_turn',
    });
    expect(act(g, g.captain, { action: 'reveal', step, tile: 0, actionId: 'a' })).toEqual({
      kind: 'error',
      code: 'not_guesser',
    });
    expect(act(g, g.captain, { action: 'point', step, tile: 0, seq: 1 })).toEqual({
      kind: 'error',
      code: 'not_guesser',
    });
    expect(
      act(g, g.guessers[0] ?? '', { action: 'clue', step, word: 'Yaz', n: 1, actionId: 'b' }),
    ).toEqual({
      kind: 'error',
      code: 'not_captain',
    });
    expect(
      decideAction(
        g.state,
        g.secret,
        { sid: 'gul', seat: null },
        { action: 'end-turn', step, actionId: 'c' },
        T0,
        terms,
      ),
    ).toEqual({ kind: 'error', code: 'not_player' });
  });
});

describe('who may act, further', () => {
  const gul: SignumActor = { sid: 'gul', seat: null };

  it('an observer may do nothing but an advance', () => {
    const g = inGuess();
    const step = g.state.step;
    const requests: SignumRequest[] = [
      { action: 'ready', step },
      { action: 'clue', step, word: 'Yaz', n: 1, actionId: 'o1' },
      { action: 'point', step, tile: 0, seq: 1 },
      { action: 'reveal', step, tile: 0, actionId: 'o2' },
      { action: 'end-turn', step, actionId: 'o3' },
    ];
    for (const request of requests) {
      expect(decideAction(g.state, g.secret, gul, request, T0, terms)).toEqual({
        kind: 'error',
        code: 'not_player',
      });
    }
  });

  it('the team whose turn it is not may not give a clue, reveal or end the turn', () => {
    let g: Game = newGame();
    for (const s of SEATS) g = apply(g, s.sid, { action: 'ready', step: g.state.step });
    const other = g.state.turn === 'a' ? 'b' : 'a';
    const otherCaptain = SEATS.find((s) => s.team === other && s.role === 'captain')?.sid ?? '';
    expect(
      act(g, otherCaptain, {
        action: 'clue',
        step: g.state.step,
        word: 'Yaz',
        n: 1,
        actionId: 'x',
      }),
    ).toEqual({ kind: 'error', code: 'not_your_turn' });
    const guess = inGuess();
    const rival = SEATS.find((s) => s.team !== guess.team && s.role === 'guesser')?.sid ?? '';
    expect(
      act(guess, rival, { action: 'reveal', step: guess.state.step, tile: 0, actionId: 'y' }),
    ).toEqual({ kind: 'error', code: 'not_your_turn' });
    expect(
      act(guess, rival, { action: 'end-turn', step: guess.state.step, actionId: 'z' }),
    ).toEqual({
      kind: 'error',
      code: 'not_your_turn',
    });
  });

  it('nothing moves a game that is over', () => {
    const g = inGuess();
    const over = leaveGame(g.state, g.secret, g.captain, 'game', T0, 'new-channel');
    const done: Game = { state: over.state, secret: over.secret };
    expect(act(done, 'bora', { action: 'advance', step: done.state.step }, later(999))).toEqual({
      kind: 'noop',
    });
    expect(
      act(done, g.guessers[0] ?? '', { action: 'end-turn', step: done.state.step, actionId: 'q' }),
    ).toMatchObject({ kind: 'not_applied', reason: 'stale_step', changed: false });
  });
});

describe('words compared the way trText does (rule 7)', () => {
  it('a circumflexed board word is the same word as its plain spelling', () => {
    expect(validateClue('kar', 1, ['Kâr', 'Sınav'], terms)).toBe('clue_on_board');
    expect(tooAlike('kâr', 'Kar')).toBe(true);
    for (let seed = 1; seed <= 50; seed++) {
      const words = pickWords([...POOL, 'Kâr', 'Kar'], rng(seed)) ?? [];
      expect(
        words.filter((w) => ['kar', 'kâr'].includes(w.toLocaleLowerCase('tr-TR'))).length,
      ).toBeLessThanOrEqual(1);
    }
  });
});

describe('startGame input', () => {
  it('refuses a seat list with the same person twice or a bad team', () => {
    const twice = [...SEATS, { sid: 'bora', team: 'a' as const, role: 'guesser' as const }];
    expect(
      startGame({ gameNo: 1, seats: twice, pool: POOL, now: T0, channels: CHANNELS }, rng(1)),
    ).toEqual({
      error: 'bad_request',
    });
    const bad = SEATS.map((s) => (s.sid === 'cem' ? { ...s, team: 'c' as unknown as 'a' } : s));
    expect(
      startGame({ gameNo: 1, seats: bad, pool: POOL, now: T0, channels: CHANNELS }, rng(1)),
    ).toEqual({
      error: 'bad_request',
    });
  });
});

describe('leaving', () => {
  it('a captain leaving ends the game with no winner, and says so', () => {
    const g = inGuess();
    const out = leaveGame(g.state, g.secret, g.captain, 'game', T0, 'new-channel');
    expect(out.state.phase).toBe('over');
    expect(out.state.winner).toBeNull();
    expect(out.state.reason).toBe('captain_left');
    expect(out.event).toEqual({ type: 'captain_left', team: g.team, via: 'game' });
  });

  it('a team left without a guesser ends the game; one guesser fewer does not', () => {
    const g = inGuess();
    const [first = '', second = ''] = g.guessers;
    const one = leaveGame(g.state, g.secret, first, 'table', T0, 'new-channel');
    expect(one.state.phase).toBe('guess');
    expect(one.event).toBeNull();
    expect(
      Object.keys(one.secret.marks[g.team]).every(
        (sid) => one.secret.marks[g.team][sid]?.tile === null || sid !== first,
      ),
    ).toBe(true);
    const two = leaveGame(one.state, one.secret, second, 'table', T0, 'new-channel');
    expect(two.state.reason).toBe('team_empty');
    expect(two.event).toEqual({ type: 'team_empty', team: g.team, via: 'table' });
  });

  it('the last one not ready leaving starts the clues', () => {
    let g: Game = newGame();
    for (const s of SEATS.filter((s) => s.sid !== 'fuat'))
      g = apply(g, s.sid, { action: 'ready', step: 1 });
    const out = leaveGame(g.state, g.secret, 'fuat', 'game', T0, 'new-channel');
    expect(out.state.phase).toBe('clue');
  });
});

describe('what leaves the server', () => {
  const keyFields = (v: object) => Object.keys(v).sort();

  it('gives the key to captains only; a guesser’s and an observer’s view has no key field', () => {
    const g = inGuess();
    const captain = viewFor(actor(g.captain), g.secret);
    expect(keyFields(captain)).toEqual(['channel', 'key', 'marks', 'role', 'team']);
    expect(keyFields(viewFor(actor(g.guessers[0] ?? ''), g.secret))).toEqual([
      'channel',
      'marks',
      'mySeq',
      'role',
      'team',
    ]);
    expect(viewFor({ sid: 'gul', seat: null }, g.secret)).toEqual({ role: 'observer' });
  });

  it('a team sees its own marks only', () => {
    const g = inGuess();
    const who = g.guessers[0] ?? '';
    const m = apply(g, who, { action: 'point', step: g.state.step, tile: 3, seq: 1 });
    const other = SEATS.find((s) => s.team !== g.team && s.role === 'guesser')?.sid ?? '';
    const otherCaptain = SEATS.find((s) => s.team !== g.team && s.role === 'captain')?.sid ?? '';
    expect(viewFor(actor(other), m.secret)).toMatchObject({ marks: {} });
    expect(viewFor(actor(otherCaptain), m.secret)).toMatchObject({ marks: {} });
    expect(viewFor(actor(g.captain), m.secret)).toMatchObject({ marks: { [who]: 3 } });
  });

  it('never puts a closed tile’s kind in the open state, over many random games', () => {
    let opened = 0;
    let over = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const r = rng(seed * 7919);
      let g: Game = newGame(seed);
      let now = T0;
      for (let move = 0; move < 200 && g.state.phase !== 'over'; move++) {
        // Mostly a few seconds; now and then long enough for the phase's time to run out.
        now = new Date(now.getTime() + (r() < 0.05 ? 95_000 : Math.floor(r() * 4_000)));
        const step = g.state.step;
        const turn = g.state.turn;
        const turnSeats = SEATS.filter((s) => s.team === turn);
        // Mostly the one whose move it is; sometimes anyone (they are turned away).
        const seat: SignumSeat =
          r() < 0.15
            ? (SEATS[Math.floor(r() * SEATS.length)] as SignumSeat)
            : g.state.phase === 'clue'
              ? (turnSeats.find((s) => s.role === 'captain') as SignumSeat)
              : g.state.phase === 'guess'
                ? (turnSeats.filter((s) => s.role === 'guesser')[Math.floor(r() * 2)] as SignumSeat)
                : (SEATS[Math.floor(r() * SEATS.length)] as SignumSeat);
        const closed = g.state.board
          .map((t, i) => (t.open === null ? i : -1))
          .filter((i) => i >= 0);
        const tile = closed[Math.floor(r() * closed.length)] ?? 0;
        const mark = g.secret.marks[seat.team][seat.sid];
        const pick = r();
        const request: SignumRequest =
          g.state.phase === 'role'
            ? { action: 'ready', step }
            : g.state.phase === 'clue'
              ? {
                  action: 'clue',
                  step,
                  word: `ipucu${'abcdefgh'[move % 8]}`,
                  n: 1 + (move % 4),
                  actionId: `c${seed}-${move}`,
                }
              : pick < 0.03
                ? { action: 'advance', step }
                : pick < 0.08
                  ? { action: 'end-turn', step, actionId: `e${seed}-${move}` }
                  : mark?.tile != null && pick < 0.7
                    ? { action: 'reveal', step, tile: mark.tile, actionId: `r${seed}-${move}` }
                    : { action: 'point', step, tile, seq: (mark?.seq ?? 0) + 1 };
        const d = decideAction(g.state, g.secret, actor(seat.sid), request, now, terms);
        if (d.kind === 'applied' || (d.kind === 'not_applied' && d.changed)) {
          g = { state: d.state, secret: d.secret };
        }
        const open = publicState(g.state);
        const text = JSON.stringify(open);
        open.board.forEach((t, i) => {
          // A tile carries its word and, only once opened, its kind.
          expect(Object.keys(t).sort()).toEqual(['open', 'word']);
          if (t.open !== null) expect(t.open).toBe(g.secret.key[i]);
          else expect(g.state.board[i]?.open).toBeNull();
        });
        if (open.phase !== 'over') {
          expect(open.key).toBeNull();
          expect(text).not.toContain('"marks"');
          expect(text).not.toContain('"actions"');
          expect(text).not.toContain('"seq"');
        }
        expect(keyFieldsOf(open)).toEqual(PUBLIC_FIELDS);
      }
      opened += g.state.board.filter((t) => t.open !== null).length;
      if (g.state.phase === 'over') over++;
    }
    // The walk really plays: tiles open and games end.
    expect(opened).toBeGreaterThan(500);
    expect(over).toBeGreaterThanOrEqual(50);
  });

  it('keeps only its own fields even when the state carries more', () => {
    const g = inGuess();
    const dirty = { ...g.state, secret: g.secret, key: g.secret.key } as SignumState;
    const open = publicState(dirty);
    expect(keyFieldsOf(open)).toEqual(PUBLIC_FIELDS);
    expect(open.key).toBeNull();
  });
});

const PUBLIC_FIELDS = [
  'board',
  'clue',
  'endsAt',
  'gameNo',
  'guessesLeft',
  'key',
  'phase',
  'ready',
  'reason',
  'seats',
  'starter',
  'step',
  'turn',
  'winner',
];
const keyFieldsOf = (v: object) => Object.keys(v).sort();

describe('choosing captains', () => {
  const picks: SignumPicks = { ada: 'a', bora: 'a', cem: 'a', deniz: 'b', ece: 'b', gul: 'obs' };

  it('makes who accepts an offer the captain at once, no longer a candidate', () => {
    const stood = volunteer(emptyPregame(), picks, 'deniz', true);
    if ('error' in stood) throw new Error();
    const offered = offerCaptain(stood, picks, true, 'deniz');
    if ('error' in offered) throw new Error();
    expect(offered.offers.b).toBe('deniz');
    expect(offered.captains.b).toBeNull();
    const accepted = answerOffer(offered, picks, 'deniz', true);
    if ('error' in accepted) throw new Error();
    expect(accepted).toEqual({
      candidates: { a: [], b: [] },
      offers: { a: null, b: null },
      captains: { a: null, b: 'deniz' },
    });
  });

  it('an offer accepted takes the place of the captain before', () => {
    const p = { ...emptyPregame(), captains: { a: null, b: 'ece' } };
    const offered = offerCaptain(p, picks, true, 'deniz');
    if ('error' in offered) throw new Error();
    expect(offered.captains.b).toBe('ece');
    const accepted = answerOffer(offered, picks, 'deniz', true);
    if ('error' in accepted) throw new Error();
    expect(accepted.captains.b).toBe('deniz');
  });

  it('no one but the owner offers or approves', () => {
    const stood = volunteer(emptyPregame(), picks, 'deniz', true);
    if ('error' in stood) throw new Error();
    expect(offerCaptain(stood, picks, false, 'deniz')).toEqual({ error: 'not_owner' });
    expect(approveCaptain(stood, picks, false, 'b', 'deniz')).toEqual({ error: 'not_owner' });
    const approved = approveCaptain(stood, picks, true, 'b', 'deniz');
    if ('error' in approved) throw new Error();
    expect(approved.captains.b).toBe('deniz');
  });

  it('a no clears the offer and makes no candidate', () => {
    const offered = offerCaptain(emptyPregame(), picks, true, 'ece');
    if ('error' in offered) throw new Error();
    const declined = answerOffer(offered, picks, 'ece', false);
    if ('error' in declined) throw new Error();
    expect(declined.offers.b).toBeNull();
    expect(declined.candidates.b).toEqual([]);
    expect(answerOffer(declined, picks, 'ece', true)).toEqual({ error: 'no_offer' });
  });

  it('the owner approves only a candidate of that team', () => {
    const p = volunteer(emptyPregame(), picks, 'ada', true);
    if ('error' in p) throw new Error();
    expect(approveCaptain(p, picks, true, 'a', 'bora')).toEqual({ error: 'not_candidate' });
    expect(approveCaptain(p, picks, true, 'b', 'ada')).toEqual({ error: 'not_candidate' });
    expect(volunteer(p, picks, 'gul', true)).toEqual({ error: 'not_in_team' });
    expect(offerCaptain(p, picks, false, 'bora')).toEqual({ error: 'not_owner' });
  });

  it('a random choice is an offer the person can still turn down', () => {
    const p = randomOffer(emptyPregame(), picks, true, 'a', rng(3));
    if ('error' in p) throw new Error();
    expect(['ada', 'bora', 'cem']).toContain(p.offers.a);
    expect(p.captains.a).toBeNull();
  });

  it('a random choice never falls on who is the captain already', () => {
    const p = { ...emptyPregame(), captains: { a: null, b: 'ece' } };
    for (let i = 0; i < 8; i++) {
      const offered = randomOffer(p, picks, true, 'b', rng(i));
      if ('error' in offered) throw new Error();
      expect(offered.offers.b).toBe('deniz');
    }
  });

  it('seats come only from approved captains still on their team', () => {
    let p = emptyPregame();
    for (const sid of ['ada', 'deniz']) {
      const v = volunteer(p, picks, sid, true);
      if ('error' in v) throw new Error();
      p = v;
    }
    expect(seatsAtStart(p, picks)).toBeNull();
    for (const [team, sid] of [
      ['a', 'ada'],
      ['b', 'deniz'],
    ] as const) {
      const v = approveCaptain(p, picks, true, team, sid);
      if ('error' in v) throw new Error();
      p = v;
    }
    const seats = seatsAtStart(p, picks) ?? [];
    expect(
      seats
        .filter((s) => s.role === 'captain')
        .map((s) => s.sid)
        .sort(),
    ).toEqual(['ada', 'deniz']);
    expect(seats.some((s) => s.sid === 'gul')).toBe(false);
    // Deniz moved to Mor: Pembe has no captain any more.
    expect(seatsAtStart(p, { ...picks, deniz: 'a' })).toBeNull();
    const dropped = dropFromPregame(p, 'deniz');
    expect(dropped.captains.b).toBeNull();
    expect(dropped.candidates.b).toEqual([]);
  });

  it('a replay brings the last captains back as candidates, not captains', () => {
    const p = pregameAgain({ a: 'ada', b: 'deniz' });
    expect(p.captains).toEqual({ a: null, b: null });
    expect(p.candidates).toEqual({ a: ['ada'], b: ['deniz'] });
  });
});

describe('the team channel', () => {
  it('only the team’s own view carries its channel; an observer’s has none', () => {
    const g = inGuess();
    expect(viewFor(actor(g.captain), g.secret)).toMatchObject({ channel: CHANNELS[g.team] });
    const rival = SEATS.find((s) => s.team !== g.team) as SignumSeat;
    expect(viewFor(actor(rival.sid), g.secret)).toMatchObject({
      channel: CHANNELS[rival.team],
    });
    expect(JSON.stringify(viewFor({ sid: 'gul', seat: null }, g.secret))).not.toContain('chan-');
    // Never in the open state.
    expect(JSON.stringify(publicState(g.state))).not.toContain('chan-');
  });

  it('changes for the team someone leaves, and only for that team', () => {
    const g = inGuess();
    const [first = ''] = g.guessers;
    const out = leaveGame(g.state, g.secret, first, 'game', T0, 'chan-new');
    const other = g.team === 'a' ? 'b' : 'a';
    expect(out.secret.channels[g.team]).toBe('chan-new');
    expect(out.secret.channels[other]).toBe(CHANNELS[other]);
    // The one who left has no seat, so no view with any channel.
    expect(viewFor({ sid: first, seat: null }, out.secret)).toEqual({ role: 'observer' });
  });
});

describe('respond', () => {
  it('builds every answer from the result, the open state and the caller’s view only', () => {
    const g = inGuess();
    const who = g.guessers[0] ?? '';
    const view = viewFor(actor(who), g.secret);
    const d = act(g, who, { action: 'point', step: g.state.step, tile: 2, seq: 1 });
    if (d.kind !== 'applied') throw new Error();
    const answers = [
      respond(d, d.state, view),
      respond({ kind: 'replayed', result: d.result }, d.state, view),
      respond({ kind: 'noop' }, g.state, view),
      respond({ kind: 'busy' }, g.state, view),
      respond(
        {
          kind: 'not_applied',
          reason: 'stale_step',
          state: g.state,
          secret: g.secret,
          changed: false,
        },
        g.state,
        view,
      ),
    ];
    for (const answer of answers) {
      const text = JSON.stringify(answer);
      expect(
        Object.keys(answer).every((k) =>
          ['applied', 'replayed', 'reason', 'result', 'room', 'view'].includes(k),
        ),
      ).toBe(true);
      expect(text).not.toContain('"actions"');
      expect(text).not.toContain('"secret"');
      // A seq only as the caller's own (the point's result, the view's mySeq); marks are tiles.
      // The caller's own seq is 0 before the point and 1 after it; nobody else's is ever here.
      for (const [, seq] of text.matchAll(/"(?:seq|mySeq)":(\d+)/g))
        expect(['0', '1']).toContain(seq);
      if ('marks' in answer.view) {
        expect(Object.values(answer.view.marks).every((t) => typeof t === 'number')).toBe(true);
      }
      expect(answer.room.key).toBeNull();
      expect('key' in answer.view).toBe(false);
    }
    expect(answers.map((a) => (a.applied ? 'applied' : a.reason))).toEqual([
      'applied',
      'applied',
      'unchanged',
      'busy',
      'stale_step',
    ]);
  });
});

describe('cleanPregame', () => {
  it('drops a candidacy, an offer or a captaincy of someone no longer on that team', () => {
    const p = {
      candidates: { a: ['ada', 'bora'], b: ['deniz'] },
      offers: { a: 'cem', b: 'ece' },
      captains: { a: 'ada', b: 'deniz' },
    };
    const picks: SignumPicks = { ada: 'b', bora: 'a', cem: 'obs', deniz: 'b', ece: 'b' };
    expect(cleanPregame(p, picks)).toEqual({
      candidates: { a: ['bora'], b: ['deniz'] },
      offers: { a: null, b: 'ece' },
      captains: { a: null, b: 'deniz' },
    });
  });
});

describe('withTries (B-2)', () => {
  it('stops at the first write that holds, and answers busy after three that did not', async () => {
    const calls: number[] = [];
    const held = await withTries(
      3,
      (n) => {
        calls.push(n);
        return Promise.resolve(n === 2 ? 'written' : null);
      },
      () => Promise.resolve('busy'),
    );
    expect([held, calls]).toEqual(['written', [1, 2]]);
    const tried: number[] = [];
    const busy = await withTries(
      3,
      (n) => {
        tried.push(n);
        return Promise.resolve(null);
      },
      () => Promise.resolve('busy'),
    );
    expect([busy, tried]).toEqual(['busy', [1, 2, 3]]);
  });
});

describe('repeatOf', () => {
  it('answers a repeat after the game ended, as during it, and only the same person’s', () => {
    const g = inGuess();
    const who = g.guessers[0] ?? '';
    const t = tileOf(g.secret, 'x');
    const m = apply(g, who, { action: 'point', step: g.state.step, tile: t, seq: 1 });
    const request: SignumRequest = {
      action: 'reveal',
      step: m.state.step,
      tile: t,
      actionId: 'end',
    };
    const ended = act(m, who, request);
    if (ended.kind !== 'applied') throw new Error();
    expect(ended.state.phase).toBe('over');
    expect(repeatOf(ended.secret, who, request)).toEqual({
      kind: 'replayed',
      result: ended.result,
    });
    expect(repeatOf(ended.secret, who, { ...request, tile: 0 })).toEqual({
      kind: 'error',
      code: 'action_id_conflict',
    });
    expect(repeatOf(ended.secret, g.guessers[1] ?? '', request)).toBeNull();
    expect(repeatOf(ended.secret, who, { action: 'point', step: 1, tile: 0, seq: 1 })).toBeNull();
  });
});

describe('pickWords and the written card', () => {
  it('uses a card as it is written, or not at all', () => {
    const odd = [' Kale', 'Kale\u200b', 'ＫＡＬＥ'];
    for (let seed = 1; seed <= 20; seed++) {
      const words = pickWords([...POOL, ...odd], rng(seed)) ?? [];
      expect(words.every((w) => POOL.includes(w))).toBe(true);
    }
  });
});
