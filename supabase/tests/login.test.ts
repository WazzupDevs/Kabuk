// Firebase phone sign-in (docs/decisions/firebase-sms.md). On the local stack the login function
// takes tokens signed with the public local key (pure/firebaseToken.ts) and, as the test numbers
// never reach the Send SMS Hook here, their fixed code; the hook's half (keeping the code for a
// waiting login) is called directly, as smsHook.test.ts does.
import { createHmac, randomUUID } from 'node:crypto';

import { createClient } from '@supabase/supabase-js';
import { afterAll, afterEach, describe, expect, it } from 'vitest';

import type { LoginFirebaseResponse } from '../functions/_shared/pure/api/login.ts';
import {
  FIREBASE_ISSUER_PREFIX,
  LOCAL_FIREBASE_PROJECT_ID,
  LOCAL_FIREBASE_SECRET,
  LOCAL_LOGIN_BRIDGE_KEY,
} from '../functions/_shared/pure/firebaseToken.ts';
import { LOCAL_HOOK_SECRET } from '../functions/_shared/pure/sms.ts';
import { errorBody } from './helpers.ts';
import { anonKey, apiUrl, deleteUserByPhone, invoke, sql } from './local.ts';

const PHONE = '+905550000012';
const BRIDGED = '+905551112244';

const anon = createClient(apiUrl, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

afterEach(async () => {
  await deleteUserByPhone(PHONE);
  await sql`delete from public.login_bridge_codes`;
  await sql`delete from public.login_used_signins`;
});

afterAll(async () => {
  await sql.end();
});

function b64url(value: string | Buffer): string {
  return Buffer.from(value).toString('base64url');
}

function token(over: Record<string, unknown> = {}, secret = LOCAL_FIREBASE_SECRET): string {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: `${FIREBASE_ISSUER_PREFIX}${LOCAL_FIREBASE_PROJECT_ID}`,
    aud: LOCAL_FIREBASE_PROJECT_ID,
    sub: `firebase-${randomUUID()}`,
    iat: now,
    exp: now + 3600,
    auth_time: now,
    phone_number: PHONE,
    firebase: { sign_in_provider: 'phone' },
    ...over,
  };
  const head = `${b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${b64url(JSON.stringify(claims))}`;
  return `${head}.${b64url(createHmac('sha256', secret).update(head).digest())}`;
}

async function login(idToken: string) {
  return invoke(anon, 'login', { action: 'firebase', idToken });
}

// The same resend limit signIn skips (local.ts): the next code may go at once.
async function allowNextCode(phone: string) {
  await sql`
    update auth.users set confirmation_sent_at = null, recovery_sent_at = null
    where phone = ${phone.replace(/\D/g, '')}
  `;
}

describe('login', () => {
  it('shows the code sign-in unless the project turns Firebase on', async () => {
    expect(await invoke(anon, 'login', { action: 'mode' })).toEqual({
      status: 200,
      body: { mode: 'otp' },
    });
    expect(await invoke(anon, 'login', { action: 'mode', phone: '+905551112233' })).toEqual({
      status: 200,
      body: { mode: 'otp' },
    });
    expect((await invoke(anon, 'login', { action: 'mode', phone: 'x'.repeat(33) })).status).toBe(
      400,
    );
  });

  it("opens the number's session, the same account the next time, and leaves no row", async () => {
    const first = await login(token());
    expect(first.status).toBe(200);
    const { session } = first.body as LoginFirebaseResponse;
    const client = createClient(apiUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const set = await client.auth.setSession({
      access_token: session.accessToken,
      refresh_token: session.refreshToken,
    });
    expect(set.error).toBeNull();
    const user = (await client.auth.getUser()).data.user;
    expect(user?.phone).toBe(PHONE.slice(1));

    await allowNextCode(PHONE);
    const again = await login(token());
    expect(again.status).toBe(200);
    const second = (again.body as LoginFirebaseResponse).session;
    const other = await anon.auth.getUser(second.accessToken);
    expect(other.data.user?.id).toBe(user?.id);

    const [rows] = await sql`select count(*)::int as n from public.login_bridge_codes`;
    expect(rows).toEqual({ n: 0 });
  });

  it('answers rate_limited within the resend limit and gives the sign-in back', async () => {
    expect((await login(token())).status).toBe(200);
    const next = token();
    expect(await login(next)).toEqual({ status: 429, body: errorBody('rate_limited') });
    await allowNextCode(PHONE);
    expect((await login(next)).status).toBe(200);
  });

  it('opens one session per Firebase sign-in', async () => {
    const once = token();
    expect((await login(once)).status).toBe(200);
    await allowNextCode(PHONE);
    expect(await login(once)).toEqual({ status: 401, body: errorBody('unauthorized') });
  });

  it('refuses tokens that are not a fresh phone sign-in of the project', async () => {
    const now = Math.floor(Date.now() / 1000);
    for (const bad of [
      token({}, 'another-secret'),
      token({ aud: 'another-project' }),
      token({ auth_time: now - 11 * 60 }),
      token({ exp: now - 1 }),
      token({ firebase: { sign_in_provider: 'anonymous' } }),
      'not-a-token',
    ]) {
      expect(await login(bad)).toEqual({ status: 401, body: errorBody('unauthorized') });
    }
    const [users] =
      await sql`select count(*)::int as n from auth.users where phone = ${PHONE.slice(1)}`;
    expect(users).toEqual({ n: 0 });
  });

  it('refuses a banned number after Firebase has verified it', async () => {
    await sql`insert into public.banned_phones (phone_hash) values (private.phone_hash(${PHONE.slice(1)}))`;
    try {
      expect(await login(token())).toEqual({ status: 403, body: errorBody('signup_not_allowed') });
      const [users] =
        await sql`select count(*)::int as n from auth.users where phone = ${PHONE.slice(1)}`;
      expect(users).toEqual({ n: 0 });
    } finally {
      await sql`truncate public.banned_phones`;
    }
  });

  // The numbers that keep the code are named in Firebase mode only (pure/firebaseToken.test.ts).
  it('asks for no code itself while the project signs in with codes', async () => {
    for (const phone of [PHONE, '+15551112233', 'x']) {
      expect(await invoke(anon, 'login', { action: 'code', phone })).toEqual({
        status: 403,
        body: errorBody('forbidden'),
      });
    }
  });

  it('refuses numbers that may not sign up', async () => {
    for (const phone of ['+15551112233', '+902121112233']) {
      expect(await login(token({ phone_number: phone }))).toEqual({
        status: 403,
        body: errorBody('signup_not_allowed'),
      });
    }
  });
});

describe('sms hook and a waiting login', () => {
  const key = Buffer.from(LOCAL_HOOK_SECRET.replace('v1,whsec_', ''), 'base64');
  const phoneKey = createHmac('sha256', LOCAL_LOGIN_BRIDGE_KEY)
    .update(`login:${BRIDGED}`)
    .digest('hex');

  async function hook(phone: string, otp: string) {
    const body = JSON.stringify({ user: { id: randomUUID(), phone }, sms: { otp } });
    const id = `msg_${randomUUID()}`;
    const ts = Math.floor(Date.now() / 1000);
    const sig = createHmac('sha256', key).update(`${id}.${ts}.${body}`).digest('base64');
    const res = await fetch(`${apiUrl}/functions/v1/sms`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        'content-type': 'application/json',
        'webhook-id': id,
        'webhook-timestamp': String(ts),
        'webhook-signature': `v1,${sig}`,
      },
      body,
    });
    return { status: res.status, body: (await res.json()) as unknown };
  }

  it('keeps the code for the waiting login and sends no SMS', async () => {
    await sql`insert into public.login_bridge_codes (phone_key) values (${phoneKey})`;
    expect(await hook(BRIDGED.slice(1), '654321')).toEqual({ status: 200, body: {} });
    const [row] =
      await sql`select otp from public.login_bridge_codes where phone_key = ${phoneKey}`;
    expect(row).toEqual({ otp: '654321' });
  });

  it('never fills a row twice, nor a stale one', async () => {
    await sql`insert into public.login_bridge_codes (phone_key, otp) values (${phoneKey}, '111111')`;
    expect((await hook(BRIDGED.slice(1), '654321')).status).toBe(200);
    const [kept] =
      await sql`select otp from public.login_bridge_codes where phone_key = ${phoneKey}`;
    expect(kept).toEqual({ otp: '111111' });

    await sql`
      update public.login_bridge_codes set otp = null, created_at = now() - interval '3 minutes'
      where phone_key = ${phoneKey}
    `;
    expect((await hook(BRIDGED.slice(1), '654321')).status).toBe(200);
    const [stale] =
      await sql`select otp from public.login_bridge_codes where phone_key = ${phoneKey}`;
    expect(stale).toEqual({ otp: null });
  });

  it('keeps the tables closed to the app', async () => {
    const read = await anon.from('login_bridge_codes').select('*');
    expect(read.data ?? []).toEqual([]);
    const write = await anon.from('login_bridge_codes').insert({ phone_key: phoneKey });
    expect(write.error).not.toBeNull();
    const used = await anon.from('login_used_signins').insert({ signin_key: phoneKey });
    expect(used.error).not.toBeNull();
  });
});
