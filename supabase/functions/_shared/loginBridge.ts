import { LOCAL_LOGIN_BRIDGE_KEY } from './pure/firebaseToken.ts';
import { isLocalSupabaseUrl } from './pure/sms.ts';

// The login function and the sms hook meet in public.login_bridge_codes (docs/decisions/
// firebase-sms.md): a row names the number by this key, never by the number itself. An HMAC with
// the LOGIN_BRIDGE_KEY secret, so that a row (in a dump or a backup) does not give the number back.
// The local stack uses a public test key; a hosted project needs the secret.

function bridgeKey(): string {
  const key = Deno.env.get('LOGIN_BRIDGE_KEY');
  if (key) return key;
  if (isLocalSupabaseUrl(Deno.env.get('SUPABASE_URL'))) return LOCAL_LOGIN_BRIDGE_KEY;
  throw new Error('Missing environment variable: LOGIN_BRIDGE_KEY');
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(mac), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function phoneKey(e164: string): Promise<string> {
  return hmacHex(bridgeKey(), `login:${e164}`);
}

// One Firebase sign-in (the uid and the moment the code was typed) opens one session.
export function signInKey(uid: string, authTime: number): Promise<string> {
  return hmacHex(bridgeKey(), `signin:${uid}:${authTime}`);
}

// A bridge row waits this long for the hook; an older one is never filled and is deleted.
export const BRIDGE_ROW_SECONDS = 120;
