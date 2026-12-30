import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  SCORE_POINTS,
  SCORE_STAGES,
  scoreShort,
  scoreStage,
  scoreText,
  toNextStage,
} from './score.ts';

describe('the score (docs/SPEC_V4.md §4.AL)', () => {
  it('has six stages, each from its own number', () => {
    expect(SCORE_STAGES.map((from) => scoreStage(from))).toEqual([1, 2, 3, 4, 5, 6]);
    expect([99, 499, 1499, 4999, 14999].map(scoreStage)).toEqual([1, 2, 3, 4, 5]);
    expect(scoreStage(1_000_000)).toBe(6);
  });

  it('says what is left to the next stage, nothing in the last', () => {
    expect(toNextStage(0)).toBe(100);
    expect(toNextStage(1240)).toBe(260);
    expect(toNextStage(15000)).toBeNull();
  });

  it('writes the thousands with a dot and shortens only from ten thousand', () => {
    expect([0, 860, 1240, 15000, 1234567].map(scoreText)).toEqual([
      '0',
      '860',
      '1.240',
      '15.000',
      '1.234.567',
    ]);
    expect([9999, 10000, 18499, 999999, 1200000].map(scoreShort)).toEqual([
      '9.999',
      '10 B',
      '18,4 B',
      '999,9 B',
      '1,2 Mn',
    ]);
  });

  it('is what the database adds', () => {
    const sql = readFileSync(
      new URL('../../../migrations/20270203090000_score_and_share.sql', import.meta.url),
      'utf8',
    );
    expect(sql).toContain(`${SCORE_POINTS.checkin} * count(distinct`);
    expect(sql).toContain(`${SCORE_POINTS.game} * least(count(*), ${SCORE_POINTS.gamesPerDay})`);
    expect(sql).toMatch(/sum\(c\.more\)::integer as n from counted/);
    expect(SCORE_POINTS.like).toBe(1);
  });
});
