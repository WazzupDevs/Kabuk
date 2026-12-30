// "Bir söz bırak" on the open table's card (docs/SPEC_V4.md §4.AO). The phone counts with the same
// maximum; the rooms function checks the words before they are written.
import type { FieldCheck } from './profile.ts';
import { containsContact, containsProfanity, type PreparedTerms } from './profanity.ts';

export const LOBBY_WORDS_MAX = 40;

// The tables one rooms/opener-photos call may ask about.
export const OPENER_PHOTOS_MAX = 100;

// One line with inner whitespace collapsed; empty is no words (null). No phone, e-mail, username or
// link (K-34), no profanity.
export function checkLobbyWords(raw: string, terms: PreparedTerms): FieldCheck {
  const value = raw.trim().replace(/\s+/g, ' ');
  if (value === '') return { ok: true, value: null };
  if ([...value].length > LOBBY_WORDS_MAX) return { ok: false, reason: 'length' };
  if (containsContact(value)) return { ok: false, reason: 'contact' };
  if (containsProfanity(value, terms)) return { ok: false, reason: 'profanity' };
  return { ok: true, value };
}
