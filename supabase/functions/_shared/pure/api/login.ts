import type { LoginMode } from '../firebaseToken.ts';

// Request and response shapes of the `login` Edge Function (docs/decisions/firebase-sms.md), shared
// with the mobile app. Called without a session.

// Which sign-in the app shows: `firebase` (Firebase sends the SMS) or `otp` (today's Supabase
// code). The server decides, so a Firebase outage is answered without a new build.
// With `phone`, the answer is for that number: the project's test numbers (OTP_TEST_PHONES) and the
// store review account (REVIEW_PHONE) keep the Supabase code, whose fixed code no SMS carries.
export type LoginModeRequest = { action: 'mode'; phone?: string };
// `codeViaLogin`: such a number while the project signs in through Firebase; its code is asked for
// with `code` below, not from Auth.
export type LoginModeResponse = { mode: LoginMode; codeViaLogin?: true };

// Asks for the Supabase code of a number that keeps it in Firebase mode, with the server's key, so
// that Auth's public endpoint can be closed with a captcha (docs/decisions/giris-guvenligi.md).
// Every other number, and every number in code mode, answers forbidden; a second request within a
// minute rate_limited.
export type LoginCodeRequest = { action: 'code'; phone: string };
export type LoginCodeResponse = { ok: true };

// The ID token Firebase gave the app after the code was verified. The answer is the Supabase
// session of that number (a new account is opened as the code sign-in opens it). A token that is
// not a fresh phone sign-in of our Firebase project answers unauthorized; a number that may not
// sign up (not a Turkish mobile, banned) answers signup_not_allowed; a second sign-in of the same
// number within a minute answers rate_limited.
export type LoginFirebaseRequest = { action: 'firebase'; idToken: string };
export type LoginFirebaseResponse = {
  session: { accessToken: string; refreshToken: string; expiresAt: number };
};

export type LoginRequest = LoginModeRequest | LoginCodeRequest | LoginFirebaseRequest;
