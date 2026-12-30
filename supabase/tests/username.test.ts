// Usernames and "Arkadaş ekle" (docs/SPEC_V4.md §4.AN).
import { randomUUID } from 'node:crypto';

import postgres from 'postgres';
import { afterAll, afterEach, describe, expect, it } from 'vitest';

import type { FriendsFindResponse } from '../functions/_shared/pure/api/friends.ts';
import type { ProfileView } from '../functions/_shared/pure/api/profile.ts';
import { USERNAME_FINDS_DAILY } from '../functions/_shared/pure/username.ts';
import { errorBody, onboarded, PHONES, waitUntilBlocked } from './helpers.ts';
import { type Client, dbUrl, deleteUserByPhone, invoke, sql, userIdOf } from './local.ts';

// Names of this file only, so a held one never meets another test's.
const tag = randomUUID()
  .replace(/[^a-z]/g, '')
  .slice(0, 6)
  .padEnd(6, 'q');
const named = (name: string) => `${name}_${tag}`;

afterEach(async () => {
  for (const phone of PHONES) await deleteUserByPhone(phone);
  await sql`delete from private.username_holds where name like ${`%${tag}%`}`;
});

afterAll(async () => {
  await sql.end();
});

const OK = { status: 200, body: { ok: true } };
const NOT_FOUND = { status: 200, body: { found: null } };

// a and b are friends; c is a friend of neither.
async function three() {
  const [a, b, c] = (await Promise.all(
    PHONES.map((phone, i) => onboarded(phone, { displayName: ['Ayşe', 'Burak', 'Cem'][i] })),
  )) as [Client, Client, Client];
  const [aId, bId, cId] = [await userIdOf(a), await userIdOf(b), await userIdOf(c)];
  await sql`select private.make_friends(${aId}, ${bId}, 'request')`;
  return { a, b, c, aId, bId, cId };
}

const save = (client: Client, username: string, findable = true) =>
  invoke(client, 'profile', { action: 'set-username', username, findable });
const check = (client: Client, username: string) =>
  invoke(client, 'profile', { action: 'check-username', username });
const find = (client: Client, username: string) =>
  invoke(client, 'friends', { action: 'find-username', username });
async function found(client: Client, username: string) {
  const res = await find(client, username);
  expect(res.status).toBe(200);
  const hit = (res.body as FriendsFindResponse).found;
  if (!hit) throw new Error('not found');
  return hit;
}
async function profileOf(client: Client, id: string) {
  const [row] = await sql`select public_id from public.profiles where id = ${id}`;
  return await invoke(client, 'profile', { action: 'get', publicId: String(row?.public_id) });
}
const age = (id: string, days: number) =>
  sql`update private.usernames set changed_at = now() - make_interval(days => ${days})
      where user_id = ${id}`;

describe('choosing a name', () => {
  it('saves one, once in 30 days, and only its owner may change the switch any time', async () => {
    const { a, aId } = await three();
    const own = async () => (await profileOf(a, aId)).body as ProfileView;
    expect(await own()).toMatchObject({
      username: null,
      usernameFindable: true,
      usernameChangeAt: null,
    });
    expect(await save(a, `@${named('Ayşe')}`)).toEqual(OK);
    expect(await own()).toMatchObject({
      username: named('ayse'),
      usernameFindable: true,
      usernameChangeAt: expect.any(String),
    });
    expect(await save(a, named('ayse'), false)).toEqual(OK);
    expect(await own()).toMatchObject({ username: named('ayse'), usernameFindable: false });
    expect(await save(a, named('ayse2'))).toMatchObject({
      status: 409,
      body: errorBody('username_too_soon'),
    });
    await age(aId, 31);
    expect(await save(a, named('ayse2'))).toEqual(OK);
  });

  it('answers a taken, a held and a refused name alike', async () => {
    const { a, b, aId } = await three();
    await save(a, named('ayse'));
    const taken = { status: 409, body: errorBody('username_taken') };
    expect(await check(b, named('ayse'))).toEqual({ status: 200, body: { free: false } });
    expect(await save(b, named('ayse'))).toEqual(taken);
    // Left: held for 30 days.
    await age(aId, 31);
    await save(a, named('ayse2'));
    expect(await check(b, named('ayse'))).toEqual({ status: 200, body: { free: false } });
    expect(await save(b, named('ayse'))).toEqual(taken);
    expect(await check(b, 'skall_destek')).toEqual({ status: 200, body: { free: false } });
    expect(await save(b, 'skall_destek')).toEqual(taken);
    await sql`update private.username_holds set held_until = now() where name = ${named('ayse')}`;
    expect(await check(b, named('ayse'))).toEqual({ status: 200, body: { free: true } });
    expect(await save(b, named('ayse'))).toEqual(OK);
    for (const bad of ['ab', 'el if', '05321234567', '.elif']) {
      expect(await save(b, bad), bad).toEqual({
        status: 400,
        body: errorBody('username_invalid'),
      });
    }
  });

  // The refused list may grow over a name somebody has: the switch still works.
  it('lets the owner of a name refused since then switch it off', async () => {
    const { a, aId } = await three();
    await save(a, named('ayse'));
    const set = async (name: string) => {
      const [row] = await sql`
        select public.username_set(${aId}, ${name}, false, true, 30, 100) as outcome`;
      return row?.outcome as string;
    };
    expect(await set(named('ayse'))).toBe('ok');
    // Within the 30 days a refused name answers like any other.
    expect(await set(named('ayse2'))).toBe('too_soon');
    await age(aId, 31);
    expect(await set(named('ayse2'))).toBe('taken');
  });

  it('holds a deleted account’s name without the account', async () => {
    const { a, b } = await three();
    await save(a, named('ayse'));
    await deleteUserByPhone(PHONES[0]);
    const [hold] = await sql`select * from private.username_holds where name = ${named('ayse')}`;
    expect(Object.keys(hold ?? {}).sort()).toEqual(['held_until', 'name']);
    expect(await check(b, named('ayse'))).toEqual({ status: 200, body: { free: false } });
  });
});

describe('who sees it', () => {
  it('shows the name to a friend, without the switch, and to nobody else', async () => {
    const { a, b, c, aId, cId } = await three();
    await save(a, named('ayse'));
    const friend = (await profileOf(b, aId)).body as ProfileView;
    expect(friend.username).toBe(named('ayse'));
    expect(friend).not.toHaveProperty('usernameFindable');
    expect(friend).not.toHaveProperty('usernameChangeAt');
    expect(JSON.stringify((await profileOf(c, aId)).body)).not.toContain(tag);
    expect((await profileOf(c, cId)).body).toMatchObject({ username: null });
    // Closed to the clients.
    expect((await c.rpc('username_of', { target_user_id: aId })).error?.code).toBe('42501');
    expect(
      (await c.rpc('username_find', { viewer: aId, target_name: named('ayse'), daily_max: 9 }))
        .error?.code,
    ).toBe('42501');
  });
});

describe('Arkadaş ekle', () => {
  it('finds a whole name only, with the display name and no profile id', async () => {
    const { a, b, c, aId } = await three();
    await save(a, named('ayse'));
    expect(await found(c, `@${named('AYŞE')}`)).toEqual({
      ref: expect.any(String),
      username: named('ayse'),
      displayName: 'Ayşe',
      photoUrl: null,
      requested: false,
    });
    const [row] = await sql`select public_id from public.profiles where id = ${aId}`;
    expect((await found(b, named('ayse'))).friendPublicId).toBe(row?.public_id);
    expect(await find(c, named('ayse').slice(0, -1))).toEqual(NOT_FOUND);
    expect(await find(a, named('ayse'))).toEqual(NOT_FOUND);
    expect(await find(c, 'a')).toEqual(NOT_FOUND);
  });

  it('answers a switched off name and a named block like an unknown one', async () => {
    const { a, c, aId, cId } = await three();
    await save(a, named('ayse'), false);
    expect(await find(c, named('ayse'))).toEqual(NOT_FOUND);
    await save(a, named('ayse'), true);
    await found(c, named('ayse'));
    for (const [blocker, blocked] of [
      [aId, cId],
      [cId, aId],
    ] as const) {
      await sql`select private.add_block(${blocker}, ${blocked}, 'x', true)`;
      expect(await find(c, named('ayse'))).toEqual(NOT_FOUND);
      await sql`delete from public.blocks where blocker_id = ${blocker}`;
    }
  });

  // "Not found" would say that the blocked nick is this person's.
  it('still finds across a block of an anonymous identity, and swallows the request', async () => {
    const { a, c, aId, cId } = await three();
    await save(a, named('ayse'));
    await sql`select private.add_block(${cId}, ${aId}, 'luna-ab12', false)`;
    const { ref } = await found(c, named('ayse'));
    expect(await invoke(c, 'friends', { action: 'request', usernameRef: ref })).toEqual(OK);
    expect(await sql`select 1 from public.friend_requests where from_user_id = ${cId}`).toEqual([]);
    expect(await found(c, named('ayse'))).toMatchObject({ requested: true });
  });

  it('asks with the reference, for its finder only', async () => {
    const { a, b, c, aId, cId } = await three();
    await save(a, named('ayse'));
    const { ref } = await found(c, named('ayse'));
    const ask = (client: Client, usernameRef: string) =>
      invoke(client, 'friends', { action: 'request', usernameRef });
    expect(await ask(b, ref)).toEqual(OK);
    expect(await ask(c, randomUUID())).toEqual(OK);
    expect(await sql`select 1 from public.friend_requests`).toEqual([]);
    expect(await ask(c, ref)).toEqual(OK);
    expect(
      await sql`select source, status, venue_chat_context->>'venueName' as venue
                from public.friend_requests where from_user_id = ${cId} and to_user_id = ${aId}`,
    ).toEqual([{ source: 'venue_chat', status: 'pending', venue: null }]);
    expect(await found(c, named('ayse'))).toMatchObject({ requested: true });
    // The other one finds and asks too: friends.
    await save(c, named('cem'));
    expect(await ask(a, (await found(a, named('cem'))).ref)).toEqual(OK);
    expect(await sql`select private.are_friends(${aId}, ${cId}) as f`).toEqual([{ f: true }]);
  });

  it('forgets a reference after a day', async () => {
    const { a, c } = await three();
    await save(a, named('ayse'));
    const { ref } = await found(c, named('ayse'));
    await sql`update private.username_finds set found_at = now() - interval '25 hours'
              where ref = ${ref}`;
    expect(await invoke(c, 'friends', { action: 'request', usernameRef: ref })).toEqual(OK);
    expect(await sql`select 1 from public.friend_presses`).toEqual([]);
    await sql`select private.forget_old_usernames()`;
    expect(await sql`select 1 from private.username_finds where ref = ${ref}`).toEqual([]);
  });

  it('limits the searches of a day, found or not', async () => {
    const { a, c, cId } = await three();
    await save(a, named('ayse'));
    await find(c, named('yok'));
    await sql`update private.username_rate set count = ${USERNAME_FINDS_DAILY}
              where user_id = ${cId} and kind = 'find'`;
    const limited = { status: 429, body: errorBody('rate_limited') };
    expect(await find(c, named('ayse'))).toEqual(limited);
    expect(await find(c, named('yok'))).toEqual(limited);
    await sql`update private.username_rate set window_started_at = now() - interval '25 hours'
              where user_id = ${cId}`;
    await found(c, named('ayse'));
  });
});

describe('locks (rule 10)', () => {
  const two = () => [1, 2].map(() => postgres(dbUrl, { max: 1, onnotice: () => {} }));

  // profiles → username_rate → usernames → username_holds: the unique index decides between two at once.
  it('gives a free name to the first of two', async () => {
    const { aId, bId } = await three();
    const [holder, taker] = two() as [postgres.Sql, postgres.Sql];
    const set = (on: postgres.Sql | postgres.TransactionSql, id: string) =>
      on`select public.username_set(${id}, ${named('ayse')}, true, false, 30, 100) as outcome`;
    try {
      let asked: Promise<unknown> = Promise.resolve();
      await holder.begin(async (tx) => {
        expect(await set(tx, aId)).toEqual([{ outcome: 'ok' }]);
        asked = set(taker, bId)
          .execute()
          .catch((err: unknown) => err);
        await waitUntilBlocked('username_set');
      });
      expect(await asked).toEqual([{ outcome: 'taken' }]);
    } finally {
      await Promise.all([holder.end(), taker.end()]);
    }
  });

  // An account being deleted holds its profile and then takes its name and counts with it: a save
  // waits at the profile, holding nothing of them.
  it('waits at the profile while the account is deleted', async () => {
    const { a, aId } = await three();
    await save(a, named('ayse'));
    const [deleter, saver] = two() as [postgres.Sql, postgres.Sql];
    try {
      let asked: Promise<unknown> = Promise.resolve();
      await deleter.begin(async (tx) => {
        await tx`select 1 from public.profiles where id = ${aId} for update`;
        asked =
          saver`select public.username_set(${aId}, ${named('ayse')}, false, false, 30, 100) as outcome`
            .execute()
            .catch((err: unknown) => err);
        await waitUntilBlocked('username_set');
        await tx`delete from public.profiles where id = ${aId}`;
      });
      expect(await asked).toEqual([{ outcome: 'rate_limited' }]);
    } finally {
      await Promise.all([deleter.end(), saver.end()]);
    }
  });

  // The pair's lock → friend_presses → friend_requests, as from a card.
  it('locks the pair before the presses', async () => {
    const { a, c, aId, cId } = await three();
    await save(a, named('ayse'));
    const { ref } = await found(c, named('ayse'));
    const [holder, asker] = two() as [postgres.Sql, postgres.Sql];
    try {
      let asked: Promise<unknown> = Promise.resolve();
      await holder.begin(async (tx) => {
        await tx`select private.lock_pair(${aId}, ${cId})`;
        asked = asker`select outcome from public.friends_request_username(${cId}, ${ref}, 10)`
          .execute()
          .catch((err: unknown) => err);
        await waitUntilBlocked('friends_request_username');
        expect(await tx`select 1 from public.friend_presses where from_user_id = ${cId}`).toEqual(
          [],
        );
      });
      expect(await asked).toEqual([{ outcome: 'request_created' }]);
    } finally {
      await Promise.all([holder.end(), asker.end()]);
    }
  });
});
