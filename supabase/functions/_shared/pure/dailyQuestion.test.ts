import { describe, expect, it } from 'vitest';

import { dailyPick, trDayNumber } from './dailyQuestion.ts';

const cards = Array.from({ length: 12 }, (_, i) => ({ key: `k${String(i).padStart(2, '0')}` }));

describe('daily question', () => {
  it('turns the day at midnight in Türkiye', () => {
    const before = Date.parse('2026-12-13T20:59:00Z'); // 23:59 in İstanbul
    const after = Date.parse('2026-12-13T21:01:00Z'); // 00:01 the next day
    expect(trDayNumber(after)).toBe(trDayNumber(before) + 1);
  });

  it('visits every card before one repeats, whatever order the deck comes in', () => {
    const seen = new Set<string>();
    for (let day = 100; day < 112; day += 1) seen.add(dailyPick(cards, day)?.key ?? '');
    expect(seen.size).toBe(12);
    const shuffled = [...cards].reverse();
    expect(dailyPick(shuffled, 105)).toEqual(dailyPick(cards, 105));
  });

  it('is nothing for an empty deck', () => {
    expect(dailyPick([], 3)).toBeNull();
  });
});
