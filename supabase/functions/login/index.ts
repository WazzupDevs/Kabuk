// Firebase phone sign-in (docs/decisions/firebase-sms.md). Firebase sends the SMS and verifies the
// number; this takes the ID token Firebase gave the app and opens the Supabase session of that
// number through Supabase's own code sign-in, so the account, the before_user_created hook (Turkish
// mobile numbers only, banned numbers), bans and sessions stay as they are:
//
// 1. a row in login_bridge_codes names the number (by its key, never the number),
// 2. signInWithOtp asks Supabase for a code; the Send SMS Hook (sms) sees the row, keeps the code
//    in it and sends no SMS,
// 3. the code is read, the row deleted, and verifyOtp gives the session,
// 4. the Firebase user is deleted.
//
// The number, the code and the token are never logged, stored past the call or reported.
import { serviceClient } from '../_shared/auth.ts';
import { dbError } from '../_shared/db.ts';
import { createClient, z } from '../_shared/deps.ts';
import {
  deleteFirebaseUser,
  firebaseProjectId,
  localStack,
  verifyFirebaseIdToken,
} from '../_shared/firebase.ts';
import { handle } from '../_shared/http.ts';
import { BRIDGE_ROW_SECONDS, phoneKey, signInKey } from '../_shared/loginBridge.ts';
import type {
  LoginCodeResponse,
  LoginFirebaseResponse,
  LoginModeResponse,
  LoginRequest,
} from '../_shared/pure/api/login.ts';
import { AppError } from '../_shared/pure/errors.ts';
import {
  keepsCodeSignIn,
  parseLoginMode,
  SIGN_IN_MAX_AGE_SECONDS,
} from '../_shared/pure/firebaseToken.ts';
import { toTrMobileE164 } from '../_shared/pure/phone.ts';

const Body: z.ZodType<LoginRequest> = z.discriminatedUnion('action', [
  z.object({ action: z.literal('mode'), phone: z.string().max(32).optional() }),
  z.object({ action: z.literal('code'), phone: z.string().min(1).max(32) }),
  z.object({ action: z.literal('firebase'), idToken: z.string().min(1).max(4096) }),
]);

const db = serviceClient();
const local = localStack;

// config.toml's [auth.sms.test_otp] code: the local stack's test numbers never reach the hook, so
// there the bridge uses it. A hosted project never does.
const LOCAL_TEST_OTP = '123456';

function anonClient() {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_ANON_KEY');
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_ANON_KEY');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

// Which sign-in a number gets: in Firebase mode the project's test numbers and the review account
// keep the Supabase code (no SMS), asked for through this function.
function modeOf(phone: string | undefined): LoginModeResponse {
  const mode = parseLoginMode(Deno.env.get('LOGIN_MODE'), firebaseProjectId() !== null);
  if (mode === 'otp') return { mode };
  const keep = keepsCodeSignIn(
    phone,
    Deno.env.get('OTP_TEST_PHONES'),
    Deno.env.get('REVIEW_PHONE'),
  );
  return keep ? { mode: 'otp', codeViaLogin: true } : { mode };
}

// Errors of signInWithOtp the person can act on; anything else is ours.
function otpRequestError(error: { message: string; status?: number; code?: string }): AppError {
  if (error.message === 'signup_not_allowed' || error.code === 'user_banned') {
    return new AppError('signup_not_allowed', 'This number cannot sign in.');
  }
  if (error.status === 429 || error.code === 'over_sms_send_rate_limit') {
    return new AppError('rate_limited', 'Try again in a minute.');
  }
  console.error(`login: code request failed (${error.code ?? error.status ?? 'unknown'})`);
  return new AppError('internal', 'Sign-in failed.');
}

async function openSession(phone: string): Promise<LoginFirebaseResponse['session']> {
  const key = await phoneKey(phone);
  const stale = new Date(Date.now() - BRIDGE_ROW_SECONDS * 1000).toISOString();
  const cleared = await db.from('login_bridge_codes').delete().lt('created_at', stale);
  if (cleared.error) throw dbError('login_bridge_codes', cleared.error);
  const opened = await db
    .from('login_bridge_codes')
    .upsert({ phone_key: key, otp: null, created_at: new Date().toISOString() });
  if (opened.error) throw dbError('login_bridge_codes', opened.error);

  const auth = anonClient().auth;
  try {
    // The server's key: Auth asks it for no captcha.
    const asked = await serviceClient().auth.signInWithOtp({ phone });
    if (asked.error) throw otpRequestError(asked.error);

    const read = await db
      .from('login_bridge_codes')
      .select('otp')
      .eq('phone_key', key)
      .maybeSingle();
    if (read.error) throw dbError('login_bridge_codes', read.error);
    const otp = read.data?.otp ?? (local ? LOCAL_TEST_OTP : null);
    if (!otp) {
      // The hook did not keep a code: it is off, or the number is a dashboard test number.
      console.error('login: no bridge code');
      throw new AppError('internal', 'Sign-in failed.');
    }

    const verified = await auth.verifyOtp({ phone, token: otp, type: 'sms' });
    const session = verified.data.session;
    if (verified.error || !session) {
      console.error(`login: code check failed (${verified.error?.code ?? 'no session'})`);
      throw new AppError('internal', 'Sign-in failed.');
    }
    return {
      accessToken: session.access_token,
      refreshToken: session.refresh_token,
      expiresAt: session.expires_at ?? Math.floor(Date.now() / 1000) + session.expires_in,
    };
  } finally {
    const done = await db.from('login_bridge_codes').delete().eq('phone_key', key);
    if (done.error) console.error('login: bridge row not deleted');
  }
}

Deno.serve(
  handle(
    async (_req, raw): Promise<LoginModeResponse | LoginCodeResponse | LoginFirebaseResponse> => {
      const body = Body.parse(raw);
      switch (body.action) {
        case 'mode':
          return modeOf(body.phone);

        case 'code': {
          const phone = toTrMobileE164(body.phone);
          if (!phone || !modeOf(phone).codeViaLogin) {
            throw new AppError('forbidden', 'This number asks Auth or Firebase for its code.');
          }
          const asked = await serviceClient().auth.signInWithOtp({ phone });
          // Asked for less than a minute ago, perhaps by somebody else: the panel's fixed code of that
          // request still opens the account, so this person goes on to the code screen.
          if (asked.error && !/^For security purposes/.test(asked.error.message)) {
            throw otpRequestError(asked.error);
          }
          return { ok: true };
        }

        case 'firebase': {
          const checked = await verifyFirebaseIdToken(body.idToken);
          if (!checked.ok) {
            if (checked.reason === 'phone_not_allowed') {
              throw new AppError('signup_not_allowed', 'This number cannot sign in.');
            }
            throw new AppError('unauthorized', 'Invalid Firebase token.');
          }
          // Firebase has verified the number: only its holder learns that it is banned. Auth refuses
          // it as well when the code is verified (private.guard_auth_user).
          const banned = await db.rpc('phone_is_banned', { target_phone: checked.phone });
          if (banned.error) throw dbError('phone_is_banned', banned.error);
          if (banned.data) throw new AppError('signup_not_allowed', 'This number cannot sign in.');
          // One Firebase sign-in opens one session: a token copied or kept after it is refused,
          // although Firebase would still accept it until it expires. A failed attempt gives the
          // sign-in back, so the person can try again without a new SMS.
          const used = await signInKey(checked.uid, checked.authTime);
          const forget = new Date(Date.now() - 2 * SIGN_IN_MAX_AGE_SECONDS * 1000).toISOString();
          const old = await db.from('login_used_signins').delete().lt('created_at', forget);
          if (old.error) throw dbError('login_used_signins', old.error);
          const marked = await db.from('login_used_signins').insert({ signin_key: used });
          if (marked.error?.code === '23505') {
            throw new AppError('unauthorized', 'This sign-in was already used.');
          }
          if (marked.error) throw dbError('login_used_signins', marked.error);
          let session: LoginFirebaseResponse['session'];
          try {
            session = await openSession(checked.phone);
          } catch (e) {
            await db.from('login_used_signins').delete().eq('signin_key', used);
            throw e;
          }
          await deleteFirebaseUser(checked.uid);
          return { session };
        }
      }
    },
  ),
);
