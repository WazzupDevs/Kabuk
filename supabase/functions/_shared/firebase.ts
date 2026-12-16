// Firebase phone sign-in on the server (docs/decisions/firebase-sms.md): the ID token's signature
// and claims, and deleting the Firebase user once the Supabase session is open, so that Google keeps
// no account of the number. Nothing here logs the number, the token or the uid.
import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from './deps.ts';
import {
  type CheckedFirebaseToken,
  checkFirebaseClaims,
  FIREBASE_ISSUER_PREFIX,
  FIREBASE_JWKS_URL,
  LOCAL_FIREBASE_PROJECT_ID,
  LOCAL_FIREBASE_SECRET,
} from './pure/firebaseToken.ts';
import { isLocalSupabaseUrl } from './pure/sms.ts';

// The local stack's test key and code only where no Firebase project is named: a project that
// names one (every hosted one that signs in through Firebase) never takes them.
export const localStack =
  isLocalSupabaseUrl(Deno.env.get('SUPABASE_URL')) && !Deno.env.get('FIREBASE_PROJECT_ID');
const local = localStack;

// The hosted project's Firebase project id; on the local stack the test one.
export function firebaseProjectId(): string | null {
  if (local) return LOCAL_FIREBASE_PROJECT_ID;
  return Deno.env.get('FIREBASE_PROJECT_ID') || null;
}

const googleKeys = createRemoteJWKSet(new URL(FIREBASE_JWKS_URL));
const localKey = new TextEncoder().encode(LOCAL_FIREBASE_SECRET);

export async function verifyFirebaseIdToken(token: string): Promise<CheckedFirebaseToken> {
  const projectId = firebaseProjectId();
  if (!projectId) return { ok: false, reason: 'claims' };
  try {
    const options = { issuer: `${FIREBASE_ISSUER_PREFIX}${projectId}`, audience: projectId };
    const { payload } = local
      ? await jwtVerify(token, localKey, { ...options, algorithms: ['HS256'] })
      : await jwtVerify(token, googleKeys, { ...options, algorithms: ['RS256'] });
    return checkFirebaseClaims(payload, projectId, Math.floor(Date.now() / 1000));
  } catch {
    return { ok: false, reason: 'claims' };
  }
}

type ServiceAccount = { client_email: string; private_key: string };

function serviceAccount(): ServiceAccount | null {
  const raw = Deno.env.get('FIREBASE_SERVICE_ACCOUNT');
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceAccount>;
    if (typeof parsed.client_email !== 'string' || typeof parsed.private_key !== 'string') {
      return null;
    }
    return { client_email: parsed.client_email, private_key: parsed.private_key };
  } catch {
    return null;
  }
}

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/identitytoolkit';
const CALL_TIMEOUT_MS = 4000;

let cachedToken: { value: string; until: number } | null = null;

async function accessToken(account: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.until > now + 60) return cachedToken.value;
  const assertion = await new SignJWT({ scope: SCOPE })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(account.client_email)
    .setAudience(GOOGLE_TOKEN_URL)
    .setIssuedAt(now)
    .setExpirationTime(now + 3600)
    .sign(await importPKCS8(account.private_key, 'RS256'));
  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
    signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`token ${response.status}`);
  const body = (await response.json()) as { access_token?: unknown; expires_in?: unknown };
  if (typeof body.access_token !== 'string') throw new Error('token missing');
  const expiresIn = typeof body.expires_in === 'number' ? body.expires_in : 3600;
  cachedToken = { value: body.access_token, until: now + expiresIn };
  return body.access_token;
}

// Best effort: the session is already open; a failure is logged without the uid and the user stays
// in Firebase (removed by hand or the next sign-in of the number replaces it).
export async function deleteFirebaseUser(uid: string): Promise<void> {
  const projectId = firebaseProjectId();
  const account = serviceAccount();
  if (local || !projectId || !account) return;
  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${projectId}/accounts:delete`,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${await accessToken(account)}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ localId: uid }),
        signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      },
    );
    if (!response.ok) console.error(`login: firebase delete ${response.status}`);
  } catch (e) {
    console.error(`login: firebase delete failed (${e instanceof Error ? e.name : 'error'})`);
  }
}
