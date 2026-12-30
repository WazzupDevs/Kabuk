// Usernames (docs/SPEC_V4.md §4.AN): what a name may be. The same rules run on the phone while it is
// typed and in the profile and friends functions; reserved and rude names are refused by the server
// with the answer of a taken one.
import { type PreparedTerms, containsProfanity } from './profanity.ts';
import { asciiTr } from './trText.ts';

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
// A name changes once in this many days; one that is left is held as long (hold_username).
export const USERNAME_CHANGE_DAYS = 30;
// Whole-name searches ("Arkadaş ekle") and availability checks (saving included) in 24 hours.
export const USERNAME_FINDS_DAILY = 30;
export const USERNAME_CHECKS_DAILY = 200;

const NAME = /^[a-z0-9_]+(?:\.[a-z0-9_]+)*$/;

// What the field keeps of what was typed: the @ and spaces dropped, lower case, ç ğ ı ö ş ü folded.
export function typedUsername(raw: string): string {
  return asciiTr(raw)
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, USERNAME_MAX);
}

// The name as it is stored, or null when it cannot be one: 3–20 letters, digits, dots and
// underscores, with a letter, no dot at an end and no two dots in a row.
export function usernameOf(raw: string): string | null {
  const name = asciiTr(raw).trim().replace(/^@/, '');
  if (name.length < USERNAME_MIN || name.length > USERNAME_MAX) return null;
  return NAME.test(name) && /[a-z]/.test(name) ? name : null;
}

// Names that would speak for the app or for everyone.
const RESERVED = new Set(
  (
    'admin administrator anonim anonymous api bildirim bilgi destek duyuru ekip everyone ' +
    'guvenlik help herkes iletisim info kabuk kanki kapsul kurucu masa mod moderator null official ' +
    'resmi root security semt sistem support system team undefined wazzup yardim yonetici yonetim'
  ).split(' '),
);
const LOOKALIKE: Record<string, string> = { 0: 'o', 1: 'l', 3: 'e', 4: 'a', 5: 's' };
// An anonymous nick written as a username (capsule.ts NICK_PATTERN): it would pass for its owner.
const NICK_LIKE = /^(?:terra|luna|sol)[._]*[a-z]{2}[0-9]{2,3}$/;

export function isReservedUsername(name: string): boolean {
  if (NICK_LIKE.test(name)) return true;
  const joined = name.replace(/[._]/g, '');
  const read = joined.replace(/[01345]/g, (d) => LOOKALIKE[d] ?? d);
  return (
    joined.includes('skall') ||
    read.includes('skall') ||
    RESERVED.has(read) ||
    RESERVED.has(joined.replace(/[0-9]/g, ''))
  );
}

// Words are read with the digits and marks as gaps, and once more with them taken out.
export function isRudeUsername(name: string, terms: PreparedTerms): boolean {
  return (
    containsProfanity(name.replace(/[0-9._]+/g, ' '), terms) ||
    containsProfanity(name.replace(/[0-9._]+/g, ''), terms)
  );
}

// When the name may change again; null when it may now.
export function usernameChangeAt(changedAt: string | null, now: Date): string | null {
  if (!changedAt) return null;
  const next = new Date(new Date(changedAt).getTime() + USERNAME_CHANGE_DAYS * 86_400_000);
  return next > now ? next.toISOString() : null;
}
