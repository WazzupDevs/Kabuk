// The login function and the sms hook meet in public.login_bridge_codes (docs/decisions/
// firebase-sms.md): a row names the number by this key, never by the number itself. The row lives
// for one login call and only the service role reads the table, which also reads auth.users.
export async function phoneKey(e164: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`login:${e164}`));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

// A bridge row waits this long for the hook; an older one is never filled and is deleted.
export const BRIDGE_ROW_SECONDS = 120;
