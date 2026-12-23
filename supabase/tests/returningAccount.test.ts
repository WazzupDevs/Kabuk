// A person who deletes the account and signs up again with the same number
// (docs/decisions/donen-hesap.md): blocks on them and open reports about them go on, by the hash of
// the number only, and nothing tells either side.
import postgres from 'postgres';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';

import { deleteFixtureVenues, insertFixtureVenues } from './fixtures/venues.ts';
import { checkInAt, errorBody, onboarded, PHONES } from './helpers.ts';
import { type Client, dbUrl, deleteUserByPhone, invoke, signIn, sql, userIdOf } from './local.ts';

const OK = { status: 200, body: { ok: true } };

async function clean() {
  for (const phone of PHONES) await deleteUserByPhone(phone);
  await sql`delete from public.kept_blocks`;
  await sql`truncate public.banned_phones`;
  await sql`delete from public.reports`;
  await sql`delete from public.moderation_actions`;
}
beforeEach(clean);
afterEach(clean);

afterAll(async () => {
  await sql.end();
});

const leave = (c: Client) => invoke(c, 'account', { action: 'delete' });
const listOf = async (c: Client) => {
  const { data, error } = await c.rpc('my_blocks');
  expect(error).toBeNull();
  return data;
};

async function blockedPair() {
  const [a, b] = [await onboarded(PHONES[0]), await onboarded(PHONES[1])];
  await sql`
    insert into public.blocks (blocker_id, blocked_id, blocked_alias, scope, created_at)
    values (${await userIdOf(a)}, ${await userIdOf(b)}, 'luna-ab12', 'anonymous', now() - interval '2 days'),
           (${await userIdOf(a)}, ${await userIdOf(b)}, 'Burak', 'profiled', now() - interval '1 day')`;
  return { a, b };
}

async function reportAbout(reporter: Client, reported: Client, status = 'open') {
  const [row] = await sql<{ id: string }[]>`
    insert into public.reports (reporter_id, reported_user_id, reason, target_type,
      messages_snapshot, status)
    values (${await userIdOf(reporter)}, ${await userIdOf(reported)}, 'harassment', 'profile',
      '[]'::jsonb, ${status})
    returning id`;
  return row?.id as string;
}

describe('blocks on a deleted account', () => {
  it('stay in the blocker’s list and name the new account of the same number', async () => {
    const { a, b } = await blockedPair();
    const before = await listOf(a);
    expect(before?.map((r) => r.blocked_alias)).toEqual(['Burak', 'luna-ab12']);

    expect(await leave(b)).toEqual(OK);
    expect(await sql`select 1 from public.blocks`).toHaveLength(0);
    expect(await listOf(a)).toEqual(before);
    // The hash, never the number.
    expect(JSON.stringify(await sql`select * from public.kept_blocks`)).not.toContain('5550000002');
    expect((await a.from('kept_blocks').select('id')).error?.code).toBe('42501');

    const again = await onboarded(PHONES[1]);
    expect(await listOf(a)).toEqual(before);
    expect(await sql`select 1 from public.kept_blocks`).toHaveLength(0);
    const [row] = await sql`
      select private.is_blocked_between(${await userIdOf(a)}, ${await userIdOf(again)}) as blocked`;
    expect(row?.blocked).toBe(true);
    expect(await listOf(again)).toEqual([]);
  });

  it('can be lifted while the account is gone', async () => {
    const { a, b } = await blockedPair();
    await leave(b);
    for (const { id } of (await listOf(a)) ?? []) {
      expect(await invoke(a, 'safety', { action: 'unblock', blockId: id })).toEqual(OK);
    }
    expect(await listOf(a)).toEqual([]);
    await onboarded(PHONES[1]);
    expect(await sql`select 1 from public.blocks`).toHaveLength(0);
  });

  it('go after 30 days, and with the blocker', async () => {
    const { a, b } = await blockedPair();
    await leave(b);
    await sql`update public.kept_blocks set expires_at = now() where scope = 'profiled'`;
    expect((await listOf(a))?.map((r) => r.blocked_alias)).toEqual(['luna-ab12']);
    await sql`select private.delete_expired_kept_blocks()`;
    expect(await sql`select scope from public.kept_blocks`).toEqual([{ scope: 'anonymous' }]);
    await leave(a);
    expect(await sql`select 1 from public.kept_blocks`).toHaveLength(0);
  });

  it('keep nothing of an account nobody blocked or reported', async () => {
    const [a, b] = [await onboarded(PHONES[0]), await onboarded(PHONES[1])];
    await reportAbout(a, b, 'reviewed');
    await leave(b);
    expect(await sql`select 1 from public.kept_blocks`).toHaveLength(0);
    expect(await sql`select reported_phone_hash from public.reports`).toEqual([
      { reported_phone_hash: null },
    ]);
  });
});

describe('open reports about a deleted account', () => {
  // The cascade takes the check-in, its table and the report's link to it in the same transaction.
  it('keep the number with a report whose table goes with the account', async () => {
    const b = await onboarded(PHONES[1]);
    const bId = await userIdOf(b);
    await deleteFixtureVenues(sql);
    const venue = await insertFixtureVenues(sql);
    const { sessionId } = await checkInAt(b, venue, 'at-anchor');
    const opened = await invoke(b, 'rooms', { action: 'create' });
    expect(opened.status, JSON.stringify(opened.body)).toBe(200);
    await sql`
      insert into public.reports (reported_user_id, room_id, reason, target_type, messages_snapshot)
      select ${bId}, r.id, 'harassment', 'room', '[]'::jsonb
      from public.rooms r where r.owner_session_id = ${sessionId}`;
    expect(await leave(b)).toEqual(OK);
    expect(await sql`select reported_user_id, reported_phone_hash from public.reports`).toEqual([
      { reported_user_id: null, reported_phone_hash: expect.any(String) },
    ]);
    await deleteFixtureVenues(sql);
  });

  it('name the new account of the same number', async () => {
    const [a, b] = [await onboarded(PHONES[0]), await onboarded(PHONES[1])];
    await reportAbout(a, b);
    await leave(b);
    const [gone] = await sql`select reported_user_id, reported_phone_hash from public.reports`;
    expect(gone).toEqual({ reported_user_id: null, reported_phone_hash: expect.any(String) });
    const again = await onboarded(PHONES[1]);
    expect(
      await sql`select reported_user_id, reported_phone_hash, reported_returned from public.reports`,
    ).toEqual([
      {
        reported_user_id: await userIdOf(again),
        reported_phone_hash: null,
        reported_returned: true,
      },
    ]);
  });

  it('let a moderator ban the number, and the account that is not through sign-up yet', async () => {
    const [mod, b] = [await onboarded(PHONES[0]), await onboarded(PHONES[1])];
    await sql`insert into public.moderators (user_id) values (${await userIdOf(mod)})`;
    const reportId = await reportAbout(mod, b);
    await leave(b);
    const shown = await invoke(mod, 'moderation', { action: 'show', reportId });
    expect(shown.body).toMatchObject({ report: { canBan: true, canRemovePhoto: false } });
    const [kept] = await sql`select reported_phone_hash as hash from public.reports`;
    expect(JSON.stringify(shown.body)).not.toContain(kept?.hash as string);

    // Signed in again, still at the first sign-up step.
    const half = await signIn(PHONES[1]);
    const halfId = await userIdOf(half);
    expect(await invoke(mod, 'moderation', { action: 'ban', reportId })).toEqual(OK);
    expect(await sql`select 1 from auth.users where id = ${halfId}`).toHaveLength(0);
    expect(await sql`select 1 from public.banned_phones`).toHaveLength(1);
    // Closed: the report no longer carries the hash, and there is nothing more to ban.
    expect(await sql`select status, reported_phone_hash from public.reports`).toEqual([
      { status: 'reviewed', reported_phone_hash: null },
    ]);
    expect(await invoke(mod, 'moderation', { action: 'ban', reportId })).toEqual({
      status: 404,
      body: errorBody('not_found'),
    });
  });
});

describe('locks', () => {
  it('delete a blocked account without waiting for a blocker who is leaving too', async () => {
    const { a, b } = await blockedPair();
    const [aId, bId] = [await userIdOf(a), await userIdOf(b)];
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    let hold = () => {};
    const held = new Promise<void>((resolve) => (hold = resolve));
    const other = postgres(dbUrl, { max: 1 });
    const leaving = other.begin(async (tx) => {
      await tx`select 1 from auth.users where id = ${aId} for update`;
      hold();
      await released;
      await tx`delete from auth.users where id = ${aId}`;
    });
    await held;
    try {
      await sql.begin(async (tx) => {
        await tx`set local lock_timeout = '3s'`;
        await tx`delete from auth.users where id = ${bId}`;
      });
    } finally {
      release();
      await leaving;
      await other.end();
    }
    expect(await sql`select 1 from public.kept_blocks`).toHaveLength(0);
  });
});
