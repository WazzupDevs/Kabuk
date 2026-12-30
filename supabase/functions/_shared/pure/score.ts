// The skall score (docs/SPEC_V4.md §4.AL; the project owner's rule, 30 Aralık 2026). The points are
// added once a day by the database (private.add_scores, 20270203090000_score_and_share.sql, held to
// these numbers by score.test.ts); the phone only writes them.
export const SCORE_POINTS = { checkin: 10, game: 20, gamesPerDay: 5, like: 1 } as const;

// Where each of the capsule's six stages starts.
export const SCORE_STAGES = [0, 100, 500, 1500, 5000, 15000] as const;

export type ScoreStage = 1 | 2 | 3 | 4 | 5 | 6;

export function scoreStage(score: number): ScoreStage {
  return Math.max(1, SCORE_STAGES.filter((from) => score >= from).length) as ScoreStage;
}

// Points left to the next stage; null in the last one.
export function toNextStage(score: number): number | null {
  const next = SCORE_STAGES.find((from) => from > score);
  return next === undefined ? null : next - score;
}

// 5.200; written by hand, since Hermes may lack Turkish number formats.
export function scoreText(score: number): string {
  return String(Math.trunc(score)).replace(/\B(?=(\d{3})+$)/g, '.');
}

// In a narrow place: whole up to 9.999, then thousands with one decimal, cut and never rounded up
// ("18,4 B"), and millions ("1,2 Mn").
export function scoreShort(score: number): string {
  if (score < 10_000) return scoreText(score);
  const [unit, word] = score < 1_000_000 ? [1000, 'B'] : [1_000_000, 'Mn'];
  const tenths = Math.floor((score * 10) / unit);
  const whole = scoreText(Math.floor(tenths / 10));
  return tenths % 10 === 0 ? `${whole} ${word}` : `${whole},${tenths % 10} ${word}`;
}
