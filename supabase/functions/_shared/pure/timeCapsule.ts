// Zaman kapsülü (deneme özelliği `time_capsule`, docs/SPEC_V4.md §4.AK): a confession, a question or
// a prediction left at a venue for those who come later, who open it and answer. Nameless on both
// sides. The numbers here are the only source: the Edge Function passes them to SQL.
import { containsContact, containsProfanity, type PreparedTerms } from './profanity.ts';

export const TIME_CAPSULE = {
  // A capsule and an answer alike.
  maxLength: 200,
  // A capsule and its answers are deleted this many days after it was left. The clean-up job
  // (20270125090000_venue_capsules.sql) has the same number.
  keepDays: 30,
  // One person: at most this many capsules at a time, this many a day, this many answers a day.
  maxLive: 5,
  maxDaily: 3,
  maxAnswersDaily: 20,
  // A capsule with this many answers waits for nobody any more.
  maxAnswers: 10,
  // Reported by this many different accounts, it is hidden from everyone but its writer.
  hideAfterReports: 3,
} as const;

export const CAPSULE_KINDS = ['confession', 'question', 'prediction'] as const;
export type CapsuleKind = (typeof CAPSULE_KINDS)[number];

export function isCapsuleKind(value: string): value is CapsuleKind {
  return (CAPSULE_KINDS as readonly string[]).includes(value);
}

// Inner whitespace collapsed; null when empty or longer than 200 characters (code points, like the
// database's char_length).
export function prepareCapsuleText(raw: string): string | null {
  const value = raw.trim().replace(/\s+/g, ' ');
  const length = [...value].length;
  return length >= 1 && length <= TIME_CAPSULE.maxLength ? value : null;
}

export type CapsuleTextCheck =
  { ok: true; value: string } | { ok: false; reason: 'length' | 'contact' | 'profanity' };

// Nameless text takes no phone, e-mail, username or link (it would name its writer, or someone
// else) and no profanity (rule 7).
export function checkCapsuleText(raw: string, terms: PreparedTerms): CapsuleTextCheck {
  const value = prepareCapsuleText(raw);
  if (value === null) return { ok: false, reason: 'length' };
  if (containsContact(value)) return { ok: false, reason: 'contact' };
  if (containsProfanity(value, terms)) return { ok: false, reason: 'profanity' };
  return { ok: true, value };
}

// A capsule waiting at the venue, still sealed. Ages are whole days in Türkiye, never a time: an
// hour would point at who was there.
export type WaitingCapsule = { id: string; kind: CapsuleKind; daysAgo: number };
export type OpenedCapsule = WaitingCapsule & { body: string };
export type CapsuleAnswer = { id: string; body: string; daysAgo: number; fromMe: boolean };
// One of the caller's own capsules; the venue's name goes to nobody else (rule 4).
export type OwnCapsule = OpenedCapsule & {
  venueName: string;
  // The check-in it was written at still goes on: nobody can open it yet.
  sealed: boolean;
  answers: number;
  // Answers since its writer last looked.
  fresh: number;
};
