import { KANKICIZ_SLOTS, startGame } from '@shared/kankiciz.ts';
import { describe, expect, it } from 'vitest';

import {
  chosenCount,
  EMPTY_BUILD,
  kankicizMode,
  kankiXml,
  podiumOf,
  readKankicizResult,
  scoreRows,
  tileXml,
} from './kankicizView';

const { state } = startGame({
  seats: ['a', 'b', 'c', 'd'],
  avoid: [],
  random: () => 0.4,
  now: new Date('2026-12-22T18:00:00Z'),
});
const table = { ...state, gameNo: 3 };

describe('what the table shows', () => {
  it('the running game, its page, its end', () => {
    expect(kankicizMode({ concept: 'kankiciz', game_state: table })).toBe('play');
    expect(
      kankicizMode({ concept: null, game_state: { pregame: { concept: 'kankiciz', picks: {} } } }),
    ).toBe('pregame');
    const over = { ...table, phase: 'over' };
    const last = { concept: 'kankiciz', abandoned: false, kankiciz: over };
    expect(kankicizMode({ concept: null, game_state: { gameNo: 3, lastGame: last } })).toBe('end');
    expect(kankicizMode({ concept: null, game_state: {} })).toBeNull();
    expect(kankicizMode({ concept: 'kaupholl', game_state: table })).toBeNull();
  });

  it('a game left half way has no end', () => {
    const last = { concept: 'kankiciz', abandoned: true, kankiciz: table };
    expect(readKankicizResult({ lastGame: last })).toBeNull();
  });
});

describe('the drawings', () => {
  it('stands grey with nothing chosen, and wears what is', () => {
    const plain = kankiXml(EMPTY_BUILD);
    expect(plain).toContain('viewBox="-3 -14 54 80"');
    expect(kankiXml({ ...EMPTY_BUILD, h: 'korsan' })).not.toBe(plain);
  });

  it('draws every option near its own part, each one different', () => {
    for (const slot of KANKICIZ_SLOTS) {
      const drawn = state.options[slot].map((id) => tileXml(EMPTY_BUILD, slot, id));
      expect(new Set(drawn).size).toBe(8);
    }
  });

  it('a tile does not change with the choice made in its own slot', () => {
    const one = tileXml({ ...EMPTY_BUILD, h: 'korsan' }, 'h', 'tac');
    expect(one).toBe(tileXml({ ...EMPTY_BUILD, h: 'kedi' }, 'h', 'tac'));
  });

  it('counts the chosen parts', () => {
    expect(chosenCount(EMPTY_BUILD)).toBe(0);
    expect(chosenCount({ ...EMPTY_BUILD, c: 'mor', n: 'atki' })).toBe(2);
  });
});

describe('the end', () => {
  it('ranks who stayed, the same points on the same place', () => {
    const rows = scoreRows({
      seats: ['a', 'b', 'c', 'd'],
      gone: ['d'],
      scores: { a: 4, b: 9, c: 4, d: 20 },
    });
    expect(rows.map((r) => [r.sid, r.place])).toEqual([
      ['b', 1],
      ['a', 2],
      ['c', 2],
    ]);
    expect(podiumOf(rows).map((p) => p.row.sid)).toEqual(['a', 'b', 'c']);
    expect(podiumOf(rows.slice(0, 2)).map((p) => p.row.sid)).toEqual(['a', 'b']);
  });
});
