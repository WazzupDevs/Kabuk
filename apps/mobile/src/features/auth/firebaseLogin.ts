import type { LoginMode } from '@shared/firebaseToken.ts';
import { Platform } from 'react-native';
import { create } from 'zustand';

import { ApiError, callLoginCode, callLoginFirebase, callLoginMode } from '@/lib/api';
import { reportFirebaseLoginFailure } from '@/lib/errorReporting';
import { supabase } from '@/lib/supabase';

// Sign-in through Firebase (docs/decisions/firebase-sms.md): Firebase sends the SMS and checks the
// code; the `login` function trades Firebase's ID token for the Supabase session of the same
// number. A build without Firebase's files (google-services.json, on iOS GoogleService-Info.plist
// too; app.config.ts) has no Firebase app and signs in with the Supabase code as before.

type Firebase = {
  app: typeof import('@react-native-firebase/app');
  auth: typeof import('@react-native-firebase/auth');
};

// React Native Firebase is read here, not at the top: an iOS build without the plist does not
// link it (react-native.config.js), and the module then throws as it loads, which took the phone
// screen down with it. null: no Firebase in this build.
let loaded: Firebase | null | undefined;

function firebase(): Firebase | null {
  if (loaded !== undefined) return loaded;
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return (loaded = null);
  try {
    loaded = {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      app: require('@react-native-firebase/app') as Firebase['app'],
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      auth: require('@react-native-firebase/auth') as Firebase['auth'],
    };
  } catch {
    loaded = null;
  }
  return loaded;
}

// The Firebase of a build that has it; the calls below run only after firebaseReady().
function auth(): Firebase['auth'] {
  const found = firebase();
  if (!found) throw new FirebaseLoginError('internal');
  return found.auth;
}

export function firebaseReady(): boolean {
  const found = firebase();
  if (!found) return false;
  try {
    return found.app.getApps().length > 0;
  } catch {
    return false;
  }
}

// Which sign-in this number gets. The server decides (LOGIN_MODE; the project's test numbers and
// the review account keep the code), so a Firebase outage is answered without a new build; a phone
// without Firebase, or no answer, keeps the way it can.
// 'server' is the code too, asked for through the `login` function (sendServerCode).
export type SignInWay = LoginMode | 'server';

export async function signInWay(phone: string): Promise<SignInWay> {
  if (!firebaseReady()) return 'otp';
  try {
    const answer = await callLoginMode(phone);
    return answer.codeViaLogin ? 'server' : answer.mode;
  } catch {
    return 'firebase';
  }
}

export async function sendServerCode(phone: string): Promise<void> {
  await callLoginCode(phone);
}

// The verification under way on the code screen. Android may read the SMS itself (`code`) or
// verify the number with no SMS at all (`instant`); the code screen then signs in on its own. iOS
// checks the app with a silent push (or a reCAPTCHA page) and always sends the SMS.
type Verification = { verificationId: string | null; code: string | null; instant: boolean };

export const useFirebaseVerification = create<Verification>(() => ({
  verificationId: null,
  code: null,
  instant: false,
}));

// Firebase's verification is reentrant: asked again for the same number before its timeout (60 s
// on Android), it sends no SMS and calls back nothing. Going back from the code screen and pressing
// "Kod gönder" again therefore reuses the verification under way; a send that hears nothing at all
// gives up after SEND_TIMEOUT_MS instead of leaving the button waiting.
const REUSE_MS = 60_000;
// Long enough for the reCAPTCHA page of an app not installed from Play.
const SEND_TIMEOUT_MS = 60_000;
let lastSend: { phone: string; at: number; reusable: boolean } | null = null;

// Sends the code (again, with `resend`); settles once Firebase has sent it or verified the number.
export async function sendFirebaseCode(phone: string, resend = false): Promise<void> {
  const now = Date.now();
  const recent = lastSend?.phone === phone && now - lastSend.at < REUSE_MS;
  if (
    !resend &&
    recent &&
    lastSend?.reusable === true &&
    useFirebaseVerification.getState().verificationId !== null
  ) {
    return;
  }
  // Within the window Firebase answers only a forced resend (a code tried, or the screen left).
  const force = resend || recent;
  lastSend = { phone, at: now, reusable: true };
  useFirebaseVerification.setState({ verificationId: null, code: null, instant: false });
  // The SMS is written in Turkish (Firebase's text; without it the device's or English).
  const { getAuth, setLanguageCode, verifyPhoneNumber } = auth();
  await setLanguageCode(getAuth(), 'tr').catch(() => undefined);
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      reportFirebaseLoginFailure('send-timeout');
      settle(new FirebaseLoginError('internal'));
    }, SEND_TIMEOUT_MS);
    const settle = (error?: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error !== undefined) lastSend = null;
      if (error === undefined) resolve();
      else reject(error instanceof Error ? error : new Error(String(error)));
    };
    verifyPhoneNumber(getAuth(), phone, force).on(
      'state_changed',
      (snapshot) => {
        if (snapshot.state === 'error') return;
        if (snapshot.state === 'verified') {
          useFirebaseVerification.setState({
            verificationId: snapshot.verificationId,
            code: snapshot.code,
            instant: snapshot.code === null,
          });
        } else {
          useFirebaseVerification.setState({ verificationId: snapshot.verificationId });
        }
        settle();
      },
      (error) => settle(firebaseError(error.code)),
    );
  });
}

// Checks the code with Firebase, trades the ID token for the Supabase session and leaves Firebase
// signed out (the server deletes the Firebase user). `code` null: the number was verified without
// an SMS and Firebase holds the credential.
// Android can hear the same SMS twice (Firebase's own retrieval and the SMS Retriever of
// useSmsCode) and the code screen then asks twice; a Firebase code is good for one sign-in, so the
// second ask joins the first instead of spending the code again (and signing the first out).
let pending: Promise<void> | null = null;

export function finishFirebaseSignIn(code: string | null): Promise<void> {
  pending ??= signInOnce(code).finally(() => {
    pending = null;
  });
  return pending;
}

async function signInOnce(code: string | null): Promise<void> {
  const { verificationId } = useFirebaseVerification.getState();
  // A code tried is a code Firebase may have spent: sending again asks for a new SMS.
  if (lastSend) lastSend.reusable = false;
  const { getAuth, getIdToken, PhoneAuthProvider, signInWithCredential, signOut } = auth();
  const firebaseAuth = getAuth();
  // The native side takes the credential it holds when both are missing (instant verification).
  const credential =
    code === null
      ? PhoneAuthProvider.credential(null as unknown as string, null as unknown as string)
      : PhoneAuthProvider.credential(verificationId ?? '', code);
  try {
    const { user } = await signInWithCredential(firebaseAuth, credential).catch(
      (error: unknown) => {
        throw firebaseError(errorCode(error));
      },
    );
    const idToken = await getIdToken(user);
    const { session } = await callLoginFirebase(idToken);
    const { error } = await supabase.auth.setSession({
      access_token: session.accessToken,
      refresh_token: session.refreshToken,
    });
    if (error) throw new FirebaseLoginError('internal');
    // The code is spent: the next sign-in of this number asks Firebase anew.
    lastSend = null;
    useFirebaseVerification.setState({ verificationId: null, code: null, instant: false });
  } finally {
    await signOut(firebaseAuth).catch(() => undefined);
  }
}

export type FirebaseLoginReason =
  'invalid_phone' | 'invalid_code' | 'too_many_requests' | 'signup_not_allowed' | 'internal';

export class FirebaseLoginError extends Error {
  readonly reason: FirebaseLoginReason;

  constructor(reason: FirebaseLoginReason) {
    super(reason);
    this.name = 'FirebaseLoginError';
    this.reason = reason;
  }
}

function errorCode(error: unknown): string | null {
  return typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : null;
}

function firebaseError(code: string | null): FirebaseLoginError {
  switch (code) {
    case 'auth/invalid-phone-number':
    case 'auth/missing-phone-number':
      return new FirebaseLoginError('invalid_phone');
    case 'auth/invalid-verification-code':
    case 'auth/missing-verification-code':
    case 'auth/invalid-verification-id':
    case 'auth/code-expired':
    case 'auth/session-expired':
      return new FirebaseLoginError('invalid_code');
    case 'auth/too-many-requests':
    case 'auth/quota-exceeded':
      return new FirebaseLoginError('too_many_requests');
    default:
      reportFirebaseLoginFailure(code);
      return new FirebaseLoginError('internal');
  }
}

// The reason of anything the Firebase sign-in threw, the `login` function's answers included.
export function firebaseLoginReason(error: unknown): FirebaseLoginReason {
  if (error instanceof FirebaseLoginError) return error.reason;
  if (error instanceof ApiError) {
    if (error.code === 'signup_not_allowed') return 'signup_not_allowed';
    if (error.code === 'rate_limited') return 'too_many_requests';
  }
  return 'internal';
}
