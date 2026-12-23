import type { AuthError } from '@supabase/supabase-js';

import type { FirebaseLoginReason } from '@/features/auth/firebaseLogin';

import { tr } from '@/i18n/tr';

// What Auth answers when the database refuses the number the code has just proved: a banned one
// (private.guard_auth_user). The reason never leaves the server.
const NUMBER_REFUSED = 'Error confirming user';

// Messages from the before_user_created hook and Supabase Auth.
export function authErrorMessage(error: AuthError): string {
  // Unsupported (the sign-up hook) and banned numbers read alike; the reason is never shown.
  if (error.message === 'signup_not_allowed' || error.message === NUMBER_REFUSED) {
    return tr.auth.errors.signupNotAllowed;
  }
  if (error.status === 429 || error.code === 'over_sms_send_rate_limit') {
    return tr.auth.errors.tooManyRequests;
  }
  if (error.code === 'otp_expired' || error.code === 'invalid_otp') {
    return tr.auth.errors.invalidCode;
  }
  return tr.common.genericError;
}

// Messages of the sign-in through Firebase (firebaseLogin.ts).
export function firebaseLoginMessage(reason: FirebaseLoginReason): string {
  switch (reason) {
    case 'invalid_phone':
      return tr.auth.errors.invalidPhone;
    case 'invalid_code':
      return tr.auth.errors.invalidCode;
    case 'too_many_requests':
      return tr.auth.errors.tooManyRequests;
    case 'signup_not_allowed':
      return tr.auth.errors.signupNotAllowed;
    default:
      return tr.common.genericError;
  }
}
