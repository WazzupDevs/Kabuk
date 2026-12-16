// Kanki izleri (deneme özelliği `capsule_marks`, migration capsule_marks.sql): the four kind words
// a person may leave on a seat they shared at a table, and the day's limit.
export const CAPSULE_MARKS = ['funny', 'fair', 'master', 'bluff'] as const;

export type CapsuleMark = (typeof CAPSULE_MARKS)[number];

export const CAPSULE_MARKS_DAILY_MAX = 20;

export function isCapsuleMark(value: string): value is CapsuleMark {
  return (CAPSULE_MARKS as readonly string[]).includes(value);
}

export type CapsuleMarkTotal = { mark: CapsuleMark; total: number };

// The rows the database gives, in its order, without a word the app does not know.
export function toMarkTotals(rows: readonly { mark: string; total: number }[]): CapsuleMarkTotal[] {
  return rows.flatMap((r) => (isCapsuleMark(r.mark) ? [{ mark: r.mark, total: r.total }] : []));
}
