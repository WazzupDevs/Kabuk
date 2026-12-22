import { describe, expect, it } from 'vitest';

import { cupPaths, cupRound, MORE_FROM } from './cupGame.ts';

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

describe('cupRound', () => {
  it('gets harder: more swaps, quicker, then a cup more', () => {
    const first = cupRound(1, seeded(7));
    const fifth = cupRound(5, seeded(7));
    expect(first).toMatchObject({ cups: 3, swapMs: 512 });
    expect(first.swaps).toHaveLength(3);
    expect(fifth.swaps.length).toBeGreaterThan(first.swaps.length);
    expect(fifth.swapMs).toBeLessThan(first.swapMs);
    expect(cupRound(MORE_FROM, seeded(7)).cups).toBe(4);
    const late = cupRound(50, seeded(7));
    expect(late.swaps).toHaveLength(12);
    expect(late.swapMs).toBe(190);
  });

  it('never undoes the step before, and stays on the table', () => {
    for (let seed = 1; seed < 60; seed += 1) {
      const r = cupRound((seed % 9) + 1, seeded(seed));
      expect(r.home).toBeLessThan(r.cups);
      r.swaps.forEach((s, i) => {
        expect(s[0]).toBeLessThan(s[1]);
        expect(s[1]).toBeLessThan(r.cups);
        if (i > 0) expect(s).not.toEqual(r.swaps[i - 1]);
      });
    }
    // A random of exactly 1 still picks a cup.
    expect(cupRound(1, () => 1).home).toBe(2);
  });
});

describe('cupPaths', () => {
  it('follows each cup through the swaps', () => {
    const swaps = [
      [0, 1],
      [1, 2],
    ] as const;
    expect(cupPaths({ cups: 3, home: 0, swaps, swapMs: 1 })).toEqual([
      [0, 1, 2],
      [1, 0, 0],
      [2, 2, 1],
    ]);
  });

  it('keeps one cup in each place at every step', () => {
    const round = cupRound(8, seeded(3));
    const paths = cupPaths(round);
    for (let step = 0; step <= round.swaps.length; step += 1) {
      expect(paths.map((p) => p[step]).sort()).toEqual([0, 1, 2, 3]);
    }
  });
});
