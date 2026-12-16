// Günün sorusu (deneme özelliği `daily_question`, docs/decisions/deneme-ozellikleri.md): over the
// venue chat, one question of the Sohbet deck a day, the same for everyone. Read from the deck the
// app may already read (cards, deck 'sohbet'); the light themes only, never the deep one, in a room
// of strangers.
export const DAILY_QUESTION_THEMES = ['isinma', 'film-dizi-muzik', 'hic-yaptin-mi'] as const;

const DAY_MS = 86_400_000;
// The day turns at midnight in Türkiye (UTC+3 all year).
const TR_OFFSET_MS = 3 * 3_600_000;

export function trDayNumber(nowMs: number): number {
  return Math.floor((nowMs + TR_OFFSET_MS) / DAY_MS);
}

// The day's question: the deck sorted by its key, then a stride through it that visits every card
// before one comes back (the stride is prime to the deck's size), so near days never repeat.
export function dailyPick<T extends { key: string }>(cards: readonly T[], day: number): T | null {
  if (cards.length === 0) return null;
  const sorted = [...cards].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  const n = sorted.length;
  let stride = Math.max(1, Math.floor(n * 0.618));
  while (gcd(stride, n) !== 1) stride += 1;
  const index = (((day % n) + n) % n) * stride;
  return sorted[index % n] ?? null;
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}
