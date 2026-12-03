// Phone notifications, format 2 (docs/SPEC_V4.md §4.AB, P1). A phone registered with format 2
// gets a device key (only its hash is kept), its pushes carry no content, and what to draw waits in
// push_outbox for push/fetch. Both tables are closed to clients. The shade's buttons go through the
// app's own paths; a decline reaches nobody (rule 5).
import { createHash } from 'node:crypto';

import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import type { PushFetchResponse } from '../functions/_shared/pure/api/push.ts';
import { PUSH_DEVICE_KEYS_PER_DAY } from '../functions/_shared/pure/push.ts';
import { deleteFixtureVenues, insertFixtureVenues } from './fixtures/venues.ts';
import { errorBody, setTestPhoto, waitUntilBlocked } from './helpers.ts';
import { type Client, dbUrl, deleteUserByPhone, invoke, sql } from './local.ts';
import { ask, backdate, person, type Person, rooms, TABLE_PHONES, tableWith } from './people.ts';
import { waitUntil } from './refusal.ts';

let venue: Record<string, string> = {};

beforeAll(async () => {
  await deleteFixtureVenues(sql);
  venue = await insertFixtureVenues(sql);
});

afterEach(async () => {
  for (const phone of TABLE_PHONES) await deleteUserByPhone(phone);
});

afterAll(async () => {
  await deleteFixtureVenues(sql);
  await sql.end();
});

const OK = { status: 200, body: { ok: true } };
const UNAUTHORIZED = { status: 401, body: errorBody('unauthorized') };
const at = (n: number) => person(venue, n);
const tokenOf = (n: number) => `ExponentPushToken[push-test-${n}]`;
const sha256 = (key: string) => createHash('sha256').update(key).digest('hex');

async function register(client: Client, token: string | null, format?: 2) {
  return invoke(client, 'account', {
    action: 'register-push',
    token,
    ...(format ? { format } : {}),
  });
}

// Phone n registered with format 2: its device key.
async function deviceOf(p: Person, n: number): Promise<string> {
  const res = await register(p.client, tokenOf(n), 2);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  const key = (res.body as { deviceKey?: string }).deviceKey;
  expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
  return key as string;
}

const push = (p: Person, body: Record<string, unknown>) => invoke(p.client, 'push', body);

async function fetched(p: Person, deviceKey: string): Promise<PushFetchResponse> {
  const res = await push(p, { action: 'fetch', deviceKey });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body as PushFetchResponse;
}

async function outboxOf(p: Person) {
  return sql`
    select id, kind, group_key, content from public.push_outbox
    where user_id = ${p.userId} order by created_at
  `;
}

// The notification goes after the response.
async function waitForOutbox(p: Person, count = 1): Promise<void> {
  const came = await waitUntil(async () => (await outboxOf(p)).length >= count, 10_000, 100);
  expect(came, 'push_outbox row').toBe(true);
}

async function befriend(a: Person, b: Person): Promise<string> {
  await sql`select private.make_friends(${a.userId}, ${b.userId}, 'request')`;
  const [row] = await sql`select private.thread_of(${a.userId}, ${b.userId}) as id`;
  return String(row?.id);
}

describe('account/register-push, format 2 (§4.AB)', () => {
  it('gives a new device key each time, keeps only its hash, and the one before stops working', async () => {
    const a = await at(0);
    const first = await deviceOf(a, 0);
    const [row] =
      await sql`select key_hash, format from public.push_devices where user_id = ${a.userId}`;
    expect(row).toEqual({ key_hash: sha256(first), format: 2 });
    expect(JSON.stringify(row)).not.toContain(first);
    const [profile] = await sql`select push_token from public.profiles where id = ${a.userId}`;
    expect(profile?.push_token).toBe(tokenOf(0));

    const second = await deviceOf(a, 0);
    expect(second).not.toBe(first);
    expect(await push(a, { action: 'fetch', deviceKey: first })).toEqual(UNAUTHORIZED);
    expect((await push(a, { action: 'fetch', deviceKey: second })).status).toBe(200);
    // A key nobody was given, alike.
    expect(await push(a, { action: 'fetch', deviceKey: 'A'.repeat(43) })).toEqual(UNAUTHORIZED);
  });

  it('revokes the key on sign-out, on an older app and when another account takes the phone', async () => {
    const [a, b] = await Promise.all([at(0), at(1)]);
    let key = await deviceOf(a, 0);
    // An older app registers without a format: today's pushes, no key.
    expect(await register(a.client, tokenOf(0))).toEqual(OK);
    expect(await push(a, { action: 'fetch', deviceKey: key })).toEqual(UNAUTHORIZED);

    key = await deviceOf(a, 0);
    expect(await register(a.client, null)).toEqual(OK);
    expect(await push(a, { action: 'fetch', deviceKey: key })).toEqual(UNAUTHORIZED);

    key = await deviceOf(a, 0);
    await sql`
      insert into public.push_outbox (user_id, kind, group_key, content, expires_at)
      values (${a.userId}, 'dm', 'dm:x', '{}'::jsonb, now() + interval '1 hour')
    `;
    // b signs in on a's phone: a loses the token, the key and what waited for it.
    await deviceOf(b, 0);
    expect(await push(a, { action: 'fetch', deviceKey: key })).toEqual(UNAUTHORIZED);
    expect(await outboxOf(a)).toHaveLength(0);
    const [profile] = await sql`select push_token from public.profiles where id = ${a.userId}`;
    expect(profile?.push_token).toBeNull();
  });

  it(`gives at most ${PUSH_DEVICE_KEYS_PER_DAY} keys a day, a sign-out does not reset it`, async () => {
    const a = await at(0);
    const key = await deviceOf(a, 0);
    await sql`update public.push_devices set issued_count = ${PUSH_DEVICE_KEYS_PER_DAY - 1}
              where user_id = ${a.userId}`;
    expect(await register(a.client, null)).toEqual(OK);
    const last = await deviceOf(a, 0);
    expect(await push(a, { action: 'fetch', deviceKey: key })).toEqual(UNAUTHORIZED);
    const limited = await register(a.client, tokenOf(0), 2);
    expect(limited).toEqual({ status: 429, body: errorBody('rate_limited') });
    // Refused before anything changed: the key from before still works.
    expect((await push(a, { action: 'fetch', deviceKey: last })).status).toBe(200);
    await sql`update public.push_devices set issued_on = issued_on - 1 where user_id = ${a.userId}`;
    await deviceOf(a, 0);
  });

  it('keeps both tables and the key function closed to every client', async () => {
    const a = await at(0);
    await deviceOf(a, 0);
    for (const table of ['push_devices', 'push_outbox'] as const) {
      const { data, error } = await a.client.from(table).select('*');
      expect(error).not.toBeNull();
      expect(data).toBeNull();
    }
    const [grant] = await sql`
      select has_function_privilege('authenticated',
        'public.push_device_register(uuid, text, integer)', 'execute') as can
    `;
    expect(grant?.can).toBe(false);
  });
});

describe('what a format-2 phone draws (§4.AB)', () => {
  it('names the DM sender and carries the message only through push/fetch; an older phone gets none', async () => {
    const [a, b, c] = await Promise.all([at(0), at(1), at(2)]);
    const thread = await befriend(a, b);
    const key = await deviceOf(b, 1);
    // c registered as an older app: nothing is kept for it.
    expect(await register(c.client, tokenOf(2))).toEqual(OK);
    const threadC = await befriend(a, c);

    for (const [threadId, text] of [
      [thread, 'akşam geliyor musun?'],
      [threadC, 'merhaba'],
    ] as const) {
      expect((await invoke(a.client, 'dm', { action: 'send', threadId, body: text })).status).toBe(
        200,
      );
    }
    await waitForOutbox(b);
    const got = await fetched(b, key);
    expect(got.items).toHaveLength(1);
    expect(got.items[0]).toMatchObject({
      kind: 'dm',
      channel: 'messages',
      group: `dm:${thread}`,
      title: a.name,
      body: 'akşam geliyor musun?',
      person: { name: a.name, anonymous: false },
      actions: ['reply', 'read'],
      ref: thread,
      open: 'dm',
      lock: { title: 'Yeni mesaj', body: '1 mesaj' },
    });
    expect(got.lock.messages).toEqual({ title: 'Yeni mesaj', body: '1 mesaj' });
    // Nothing names a place, and no account id goes.
    expect(JSON.stringify(got)).not.toContain(a.userId);
    expect(await outboxOf(c)).toHaveLength(0);
  });

  it('reads the setting first: "Birebir mesajlar" off keeps nothing', async () => {
    const [a, b] = await Promise.all([at(0), at(1)]);
    const thread = await befriend(a, b);
    await deviceOf(b, 1);
    await sql`update public.profiles set notify_dm = false where id = ${b.userId}`;
    await invoke(a.client, 'dm', { action: 'send', threadId: thread, body: 'selam' });
    await new Promise((r) => setTimeout(r, 1500));
    expect(await outboxOf(b)).toHaveLength(0);
  });

  it('fetches the same twice, takes drawn ones off with ack (twice alike), and drops a run-out one', async () => {
    const [a, b] = await Promise.all([at(0), at(1)]);
    const thread = await befriend(a, b);
    const key = await deviceOf(b, 1);
    await invoke(a.client, 'dm', { action: 'send', threadId: thread, body: 'bir' });
    await invoke(a.client, 'dm', { action: 'send', threadId: thread, body: 'iki' });
    await waitForOutbox(b, 2);
    const once = await fetched(b, key);
    expect(once.items.map((i) => i.body)).toEqual(['bir', 'iki']);
    expect(await fetched(b, key)).toEqual(once);

    const first = once.items[0]?.id as string;
    for (let i = 0; i < 2; i++) {
      expect(await push(b, { action: 'ack', deviceKey: key, ids: [first] })).toEqual(OK);
    }
    expect((await fetched(b, key)).items.map((i) => i.body)).toEqual(['iki']);
    await sql`update public.push_outbox set expires_at = now() - interval '1 second'
              where user_id = ${b.userId}`;
    expect((await fetched(b, key)).items).toHaveLength(0);
  });

  it('shows a join requester as the request card does: the anonymous one by the nick, no photo', async () => {
    const [owner, anon, profiled] = await Promise.all([at(0), at(1), at(2)]);
    await setTestPhoto(profiled.client);
    expect(
      (await invoke(profiled.client, 'checkin', { action: 'set-identity', anonymous: false }))
        .status,
    ).toBe(200);
    const key = await deviceOf(owner, 0);
    const roomId = await (async () => {
      const res = await rooms(owner, { action: 'create' });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      return (res.body as { roomId: string }).roomId;
    })();
    const anonRequest = await ask(anon, roomId);
    await waitForOutbox(owner);
    const [{ alias } = { alias: '' }] = await sql`
      select requester_alias as alias from public.join_requests where id = ${anonRequest}
    `;
    expect(alias).toMatch(/^(terra|luna|sol)-/);
    let items = (await fetched(owner, key)).items;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      kind: 'katilma_istegi',
      channel: 'table',
      title: `${alias} masana katılmak istiyor`,
      body: 'Anonim · Dokun, isteği gör',
      person: { name: alias, photoUrl: null, anonymous: true },
      actions: ['open_table'],
      ref: anonRequest,
      open: 'table',
    });
    expect(JSON.stringify(items)).not.toContain(anon.name);

    // Answered: it leaves the owner's outbox; the profiled one shows name, age and photo.
    expect(
      await rooms(owner, { action: 'respond', requestId: anonRequest, accept: false }),
    ).toEqual(OK);
    const profiledRequest = await ask(profiled, roomId);
    await waitUntil(
      async () => (await outboxOf(owner)).some((r) => r.group_key === `join:${profiledRequest}`),
      10_000,
      100,
    );
    items = (await fetched(owner, key)).items;
    expect(items.map((i) => i.ref)).toEqual([profiledRequest]);
    expect(items[0]).toMatchObject({
      title: `${profiled.name} masana katılmak istiyor`,
      person: { name: profiled.name, anonymous: false, photoUrl: expect.any(String) },
    });
    expect(items[0]?.body).toMatch(/^\d+ · Dokun, isteği gör$/);
  });

  it('carries the invite’s table name and phones, never the venue', async () => {
    const [owner, friend] = await Promise.all([at(0), at(1)]);
    await befriend(owner, friend);
    const key = await deviceOf(friend, 1);
    const roomId = await tableWith(owner, []);
    const [pub] = await sql`select public_id from public.profiles where id = ${friend.userId}`;
    expect(
      await rooms(owner, { action: 'invite', roomId, friendPublicId: pub?.public_id }),
    ).toEqual(OK);
    await waitForOutbox(friend);
    const [table] = await sql`select name from public.rooms where id = ${roomId}`;
    const [{ name: venueName } = { name: '' }] = await sql`
      select v.name from public.venues v join public.rooms r on r.venue_id = v.id
      where r.id = ${roomId}
    `;
    const got = await fetched(friend, key);
    expect(got.items[0]).toMatchObject({
      kind: 'masa_daveti',
      title: `${owner.name} seni masasına çağırıyor`,
      body: `${table?.name} · 1 kişi · 2 dakika geçerli`,
      actions: ['join', 'decline'],
      lock: { title: 'Masa daveti', body: 'Bir arkadaşın seni masasına çağırıyor' },
    });
    expect(JSON.stringify(got)).not.toContain(venueName);
    // Its outbox row runs out with the invite.
    const [row] = await sql`
      select o.expires_at = i.expires_at as same from public.push_outbox o
      join public.table_invites i on o.group_key = 'invite:' || i.id
      where o.user_id = ${friend.userId}
    `;
    expect(row?.same).toBe(true);
  });
});

describe('checked again at push/fetch (§4.AB)', () => {
  it('drops a deleted DM, shows an edited one’s new text, and no longer signs a photo hidden since', async () => {
    const [a, b] = await Promise.all([at(0), at(1)]);
    await setTestPhoto(a.client);
    const thread = await befriend(a, b);
    const key = await deviceOf(b, 1);
    const send = async (body: string) => {
      const res = await invoke(a.client, 'dm', { action: 'send', threadId: thread, body });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      return (res.body as { messageId: string }).messageId;
    };
    const gone = await send('silinecek');
    const edited = await send('ilk hâli');
    await waitForOutbox(b, 2);
    let items = (await fetched(b, key)).items;
    expect(items.map((i) => i.body)).toEqual(['silinecek', 'ilk hâli']);
    expect(items[0]?.person?.photoUrl).toEqual(expect.any(String));
    // The outbox keeps who and which message on the server only.
    expect(JSON.stringify(items)).not.toContain(gone);

    expect((await invoke(a.client, 'dm', { action: 'delete', messageId: gone })).status).toBe(200);
    expect(
      (await invoke(a.client, 'dm', { action: 'edit', messageId: edited, body: 'son hâli' }))
        .status,
    ).toBe(200);
    await sql`update public.profiles set photo_hidden_at = now() where id = ${a.userId}`;
    items = (await fetched(b, key)).items;
    expect(items.map((i) => i.body)).toEqual(['son hâli']);
    expect(items[0]?.person?.photoUrl).toBeNull();
    expect(JSON.stringify(await outboxOf(b))).not.toContain('silinecek');
  });

  it('drops a join request once the reader no longer owns the table', async () => {
    const [owner, other, asker] = await Promise.all([at(0), at(1), at(2)]);
    const key = await deviceOf(owner, 0);
    const roomId = await tableWith(owner, [other]);
    const requestId = await ask(asker, roomId);
    await waitForOutbox(owner);
    expect((await fetched(owner, key)).items.map((i) => i.ref)).toEqual([requestId]);
    await sql`update public.rooms set owner_session_id = ${other.sessionId} where id = ${roomId}`;
    expect((await fetched(owner, key)).items).toHaveLength(0);
  });

  it('drops a match once a block stands between them', async () => {
    const [a, b] = await Promise.all([at(0), at(1)]);
    await befriend(a, b);
    const key = await deviceOf(a, 0);
    await sql`
      insert into public.push_outbox (user_id, kind, group_key, content, subject, expires_at)
      values (${a.userId}, 'arkadas_oldunuz', 'match:x',
              ${sql.json({ kind: 'arkadas_oldunuz', ref: null, person: { name: b.name, photoPath: null, anonymous: false } })},
              ${sql.json({ personId: b.userId })}, now() + interval '1 hour')
    `;
    const shown = (await fetched(a, key)).items;
    expect(shown).toHaveLength(1);
    expect(JSON.stringify(shown)).not.toContain(b.userId);
    await sql`insert into public.blocks (blocker_id, blocked_id, blocked_alias)
              values (${b.userId}, ${a.userId}, 'x')`;
    expect((await fetched(a, key)).items).toHaveLength(0);
  });
});

describe('the shade’s buttons (§4.AB)', () => {
  it('replies through dm/send’s checks, reads the conversation, and refuses profanity', async () => {
    const [a, b] = await Promise.all([at(0), at(1)]);
    const thread = await befriend(a, b);
    const key = await deviceOf(b, 1);
    await invoke(a.client, 'dm', { action: 'send', threadId: thread, body: 'naber' });
    await waitForOutbox(b);
    const replied = await push(b, {
      action: 'reply',
      deviceKey: key,
      threadId: thread,
      body: 'iyi',
    });
    expect(replied).toEqual({
      status: 200,
      body: { ok: true, messageId: expect.any(String), createdAt: expect.any(String) },
    });
    const messages = await sql`
      select sender_user_id, body from public.dm_messages where thread_id = ${thread} order by created_at
    `;
    expect(messages.map((m) => m.body)).toEqual(['naber', 'iyi']);
    expect(messages[1]?.sender_user_id).toBe(b.userId);
    // Read: the conversation's waiting notifications left b's outbox.
    expect((await outboxOf(b)).filter((r) => r.group_key === `dm:${thread}`)).toHaveLength(0);
    const [read] = await sql`
      select count(*)::int as n from public.dm_reads where thread_id = ${thread} and user_id = ${b.userId}
    `;
    expect(read?.n).toBe(1);
    expect(
      await push(b, { action: 'reply', deviceKey: key, threadId: thread, body: 'amk' }),
    ).toEqual({ status: 422, body: errorBody('profanity_rejected') });
    // A stranger's conversation: not_friends, as dm/send says.
    const c = await at(2);
    const keyC = await deviceOf(c, 2);
    expect(
      (await push(c, { action: 'reply', deviceKey: keyC, threadId: thread, body: 'x' })).status,
    ).toBe(403);
  });

  it('reads a conversation twice alike', async () => {
    const [a, b] = await Promise.all([at(0), at(1)]);
    const thread = await befriend(a, b);
    const key = await deviceOf(b, 1);
    await invoke(a.client, 'dm', { action: 'send', threadId: thread, body: 'naber' });
    await waitForOutbox(b);
    for (let i = 0; i < 2; i++) {
      expect(await push(b, { action: 'read', deviceKey: key, threadId: thread })).toEqual(OK);
    }
    expect(await outboxOf(b)).toHaveLength(0);
  });

  it('declines an invite and answers a friend request; a decline reaches nobody', async () => {
    const [owner, friend, asker] = await Promise.all([at(0), at(1), at(2)]);
    await befriend(owner, friend);
    const key = await deviceOf(friend, 1);
    const roomId = await tableWith(owner, []);
    const [pub] = await sql`select public_id from public.profiles where id = ${friend.userId}`;
    await rooms(owner, { action: 'invite', roomId, friendPublicId: pub?.public_id });
    await waitForOutbox(friend);
    const [invite] =
      await sql`select id from public.table_invites where to_user_id = ${friend.userId}`;
    expect(
      await push(friend, {
        action: 'respond',
        deviceKey: key,
        inviteId: invite?.id,
        accept: false,
      }),
    ).toEqual(OK);
    const [after] = await sql`select status from public.table_invites where id = ${invite?.id}`;
    expect(after?.status).toBe('declined');
    // Joining needs the app.
    expect(
      (
        await push(friend, {
          action: 'respond',
          deviceKey: key,
          inviteId: invite?.id,
          accept: true,
        })
      ).status,
    ).toBe(400);

    // A friend request from a table's play history: the name from the table, no photo.
    await rooms(owner, { action: 'end' });
    const table = await tableWith(asker, []);
    const joinId = await ask(friend, table);
    const accepted = await rooms(asker, { action: 'respond', requestId: joinId, accept: true });
    expect(accepted).toEqual(OK);
    await backdate(table, 4);
    expect((await invoke(asker.client, 'checkin', { action: 'leave' })).status).toBe(200);
    const [history] = await sql`select id, other_alias from public.play_history
                                where user_id = ${asker.userId}`;
    expect(
      await invoke(asker.client, 'friends', { action: 'request', historyId: history?.id }),
    ).toEqual(OK);
    await waitUntil(
      async () => (await outboxOf(friend)).some((r) => r.kind === 'arkadas_istegi'),
      10_000,
      100,
    );
    const items = (await fetched(friend, key)).items.filter((i) => i.kind === 'arkadas_istegi');
    const [seat] = await sql`select other_alias from public.play_history
                             where user_id = ${friend.userId}`;
    expect(items[0]).toMatchObject({
      title: `${seat?.other_alias} arkadaşlık isteği gönderdi`,
      body: 'Masadan',
      person: { photoUrl: null },
      actions: ['accept', 'reject'],
    });
    const requestId = items[0]?.ref as string;
    expect(
      await push(friend, { action: 'respond', deviceKey: key, requestId, accept: false }),
    ).toEqual(OK);
    const [declined] = await sql`select status from public.friend_requests where id = ${requestId}`;
    expect(declined?.status).toBe('declined');
    // The sender's list cannot tell (rule 5).
    const sent = await invoke(asker.client, 'friends', { action: 'sent' });
    expect(JSON.stringify(sent.body)).not.toMatch(/declin|reject/);
    expect((await outboxOf(friend)).filter((r) => r.kind === 'arkadas_istegi')).toHaveLength(0);
  });

  it('drops a withdrawn friend request at fetch', async () => {
    const [a, b] = await Promise.all([at(0), at(1)]);
    const key = await deviceOf(b, 1);
    const [request] = await sql`
      insert into public.friend_requests (from_user_id, to_user_id, source, venue_chat_context)
      values (${a.userId}, ${b.userId}, 'venue_chat',
              jsonb_build_object('venueName', 'x', 'fromName', 'A', 'toName', 'B'))
      returning id
    `;
    await sql`
      insert into public.push_outbox (user_id, kind, group_key, content, expires_at)
      values (${b.userId}, 'arkadas_istegi', ${`friend:${request?.id}`},
              ${sql.json({ kind: 'arkadas_istegi', ref: request?.id, person: null })},
              now() + interval '1 hour')
    `;
    expect((await fetched(b, key)).items).toHaveLength(1);
    await sql`delete from public.friend_requests where id = ${request?.id}`;
    expect((await fetched(b, key)).items).toHaveLength(0);
    expect(await outboxOf(b)).toHaveLength(0);
  });
});

describe('locks (§4.AB, rule 10)', () => {
  // push_device_register takes the account's push_devices row alone: a second register waits for
  // the first and counts on from it; nothing else is held.
  it('lets one key register wait for another, then count on', async () => {
    const a = await at(0);
    await deviceOf(a, 0);
    const first = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const second = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      let waited: Promise<unknown> = Promise.resolve();
      await first.begin(async (tx) => {
        await tx`select public.push_device_register(${a.userId}, ${'a'.repeat(64)}, 20)`;
        // The account's profile and check-in are not held: they stay writable meanwhile.
        await sql`update public.profiles set notify_dm = notify_dm where id = ${a.userId}`;
        await sql`select 1 from public.table_sessions where id = ${a.sessionId} for no key update`;
        waited = second`select public.push_device_register(${a.userId}, ${'b'.repeat(64)}, 20)`
          .execute()
          .catch((err: unknown) => err);
        await waitUntilBlocked('push_device_register');
      });
      await waited;
    } finally {
      await Promise.all([first.end(), second.end()]);
    }
    const [row] = await sql`select key_hash, issued_count from public.push_devices
                            where user_id = ${a.userId}`;
    expect(row).toEqual({ key_hash: 'b'.repeat(64), issued_count: 3 });
  });

  // An outbox row is written with no other lock: a DM's notification goes while the thread is held.
  it('writes the outbox while the conversation is held elsewhere', async () => {
    const [a, b] = await Promise.all([at(0), at(1)]);
    const thread = await befriend(a, b);
    await deviceOf(b, 1);
    const holder = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      await holder.begin(async (tx) => {
        await tx`select id from public.dm_threads where id = ${thread} for update`;
        await sql`
          insert into public.push_outbox (user_id, kind, group_key, content, expires_at)
          values (${b.userId}, 'dm', ${`dm:${thread}`}, '{}'::jsonb, now() + interval '1 hour')
        `;
      });
    } finally {
      await holder.end();
    }
    expect(await outboxOf(b)).toHaveLength(1);
  });
});
