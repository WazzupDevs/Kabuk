import { toTrMobileE164 } from './phone.ts';

// Firebase phone sign-in (docs/decisions/firebase-sms.md): Firebase sends the SMS and verifies the
// number; the login function takes the ID token Firebase gave the app, checks it here and opens the
// Supabase session of that number. The signature is checked in the function (jose, Google's keys);
// these are the claims, the same on the local stack and on a hosted project.

// Google's public keys for Firebase ID tokens (RS256).
export const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

export const FIREBASE_ISSUER_PREFIX = 'https://securetoken.google.com/';

// The code was typed (or read from the SMS) at most this long ago. An older token, even one Firebase
// still accepts, opens no session: a token left on a phone is not a way in.
export const SIGN_IN_MAX_AGE_SECONDS = 10 * 60;

// Clock difference allowed between Google and us.
const CLOCK_SKEW_SECONDS = 60;

// The local stack only (integration tests): tokens are signed with this public HS256 key for this
// project id. A hosted project refuses both (like LOCAL_HOOK_SECRET in sms.ts).
export const LOCAL_FIREBASE_PROJECT_ID = 'skall-local';
export const LOCAL_FIREBASE_SECRET =
  'local-only-skall-firebase-test-secret-not-for-hosted-projects';
// The bridge rows' HMAC key there (_shared/loginBridge.ts); a hosted project sets LOGIN_BRIDGE_KEY.
export const LOCAL_LOGIN_BRIDGE_KEY = 'local-only-skall-login-bridge-key';

export type FirebaseRefusal = 'claims' | 'stale' | 'not_phone' | 'phone_not_allowed';

export type CheckedFirebaseToken =
  | { ok: true; uid: string; phone: string; authTime: number }
  | { ok: false; reason: FirebaseRefusal };

function seconds(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

// `phone` is E.164 (+905xxxxxxxxx), only a Turkish mobile number; anything else is refused as the
// before_user_created hook refuses it.
export function checkFirebaseClaims(
  claims: Record<string, unknown>,
  projectId: string,
  nowSeconds: number,
): CheckedFirebaseToken {
  const exp = seconds(claims.exp);
  const iat = seconds(claims.iat);
  const authTime = seconds(claims.auth_time);
  const sub = claims.sub;
  if (
    projectId === '' ||
    claims.iss !== `${FIREBASE_ISSUER_PREFIX}${projectId}` ||
    claims.aud !== projectId ||
    typeof sub !== 'string' ||
    sub === '' ||
    sub.length > 128 ||
    exp === null ||
    iat === null ||
    authTime === null ||
    exp <= nowSeconds ||
    iat > nowSeconds + CLOCK_SKEW_SECONDS ||
    authTime > nowSeconds + CLOCK_SKEW_SECONDS
  ) {
    return { ok: false, reason: 'claims' };
  }
  if (nowSeconds - authTime > SIGN_IN_MAX_AGE_SECONDS) return { ok: false, reason: 'stale' };

  const firebase = claims.firebase;
  const provider =
    typeof firebase === 'object' && firebase !== null
      ? (firebase as { sign_in_provider?: unknown }).sign_in_provider
      : undefined;
  if (provider !== 'phone' || typeof claims.phone_number !== 'string') {
    return { ok: false, reason: 'not_phone' };
  }
  // Firebase gives E.164; only +90 5xx passes (not 0090…, not a national form).
  const phone = claims.phone_number.startsWith('+90') ? toTrMobileE164(claims.phone_number) : null;
  if (phone === null) return { ok: false, reason: 'phone_not_allowed' };
  return { ok: true, uid: sub, phone, authTime };
}

// Which sign-in the app shows (login/mode). Firebase only when the project names it and has a
// Firebase project; anything else is today's Supabase code.
export type LoginMode = 'firebase' | 'otp';

export function parseLoginMode(value: string | undefined, hasFirebaseProject: boolean): LoginMode {
  return value === 'firebase' && hasFirebaseProject ? 'firebase' : 'otp';
}

// Numbers that keep the Supabase code even in Firebase mode: the project's own test numbers
// (Supabase panel → Auth → test numbers; their code never reaches the SMS hook, so the bridge cannot
// serve them) and the store review account. `codePhones` is OTP_TEST_PHONES, numbers separated by
// commas, semicolons or new lines, each in any common spelling (spaces inside a number are fine); `reviewPhone` is REVIEW_PHONE.
export function keepsCodeSignIn(
  phone: string | undefined,
  codePhones: string | undefined,
  reviewPhone: string | undefined,
): boolean {
  const asked = phone ? toTrMobileE164(phone) : null;
  if (asked === null) return false;
  const listed = [...(codePhones ?? '').split(/[,;\n]+/), reviewPhone ?? ''];
  return listed.some((entry) => entry !== '' && toTrMobileE164(entry) === asked);
}
