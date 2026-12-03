import type { Gender } from '../gender.ts';

// Request and response shapes of the `account` Edge Function, shared with the mobile app.
// Consents and the profile in one call (docs/SPEC_V3.md §3.1). The display name and the birth date
// may be left out only when the profile already has them (re-consent after a text change); a set
// birth date cannot be changed. Under 18 the account is deleted and the answer is under_age.
// `gender` (docs/SPEC_V3.md §23.D) is written once like the birth date: sign-up sends it (without it
// the answer is bad_request); a re-consent of a complete profile leaves it out.
export type CompleteOnboardingRequest = {
  action: 'complete-onboarding';
  termsVersion: string;
  kvkkVersion: string;
  displayName?: string;
  birthDate?: string;
  gender?: Gender;
};

// The one-time question for an account from before the gender step: written only while it is empty;
// a set gender is changed only by pnpm admin:set-gender.
export type SetGenderRequest = { action: 'set-gender'; gender: Gender };

export type DeleteAccountRequest = { action: 'delete' };

// null clears the token (sign-out). `format: 2` (docs/SPEC_V4.md §4.AB): the phone draws its
// notifications itself and is given a new device key for push/*; the server keeps only its hash, and
// the key before it stops working. Without it (an older app) the phone gets today's pushes and a key
// it had is revoked; a null token revokes it too.
export type RegisterPushRequest = { action: 'register-push'; token: string | null; format?: 2 };

// The bell's list was opened (docs/SPEC_V4.md §4.G): `seenAt` is the newest row's createdAt the
// list showed; what came up to it is no longer new, a row that came after it still is.
export type NotificationsSeenRequest = { action: 'notifications-seen'; seenAt: string };

export type AccountRequest =
  | CompleteOnboardingRequest
  | SetGenderRequest
  | DeleteAccountRequest
  | RegisterPushRequest
  | NotificationsSeenRequest;

// `deviceKey`: only register-push with format 2 and a token.
export type AccountResponse = { ok: true; deviceKey?: string };
