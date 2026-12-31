// The open table's card: who opened it and their words (docs/SPEC_V4.md §4.AO).
import { randomUUID } from 'node:crypto';

import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import type { ProfileView } from '../functions/_shared/pure/api/profile.ts';
import type { OpenerPhotosResponse } from '../functions/_shared/pure/api/rooms.ts';
import { LOBBY_GAMES } from '../functions/_shared/pure/rooms.ts';
import { deleteFixtureVenues, insertFixtureVenues } from './fixtures/venues.ts';
import { errorBody, setTestPhoto, waitUntilBlocked } from './helpers.ts';
import { dbUrl, deleteUserByPhone, invoke, sql } from './local.ts';
import {
  leave,
  openTable,
  type Person,
  person,
  refreshSession,
  roomRow,
  rooms,
  TABLE_PHONES,
  tableWith,
} from './people.ts';

let venue: Record<string, string> = {};
const OK = { status: 200, body: { ok: true } };
const NOT_FOUND = { status: 404, body: errorBody('not_found') };
const WORDS = 'Kahve molası, sohbete bekleriz';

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

const at = (n: number, key?: string) => person(venue, n, key ? { key } : {});

// Checked in with the name and the photo.
async function profiledAt(n: number): Promise<Person> {
  const p = await at(n);
  await setTestPhoto(p.client);
  const set = await invoke(p.client, 'checkin', { action: 'set-identity', anonymous: false });
  expect(set.status, JSON.stringify(set.body)).toBe(200);
  await refreshSession(p);
  return p;
}

async function card(viewer: Person, roomId: string, key = 'at-anchor') {
  const { data, error } = await viewer.client.rpc('venue_tables', {
    target_venue_id: venue[key] ?? '',
  });
  expect(error).toBeNull();
  const row = data?.find((r) => r.room_id === roomId);
  return row
    ? {
        words: row.words as string | null,
        name: row.opener_name as string | null,
        profiled: row.opener_profiled as boolean | null,
        look: row.opener_look as string | null,
      }
    : undefined;
}
const NOBODY = { words: null, name: null, profiled: null, look: null };

const setCard = (owner: Person, roomId: string, body: Record<string, unknown>) =>
  rooms(owner, { action: 'set-visibility', roomId, open: true, ...body });

async function photosFor(viewer: Person, roomIds: string[]) {
  const res = await rooms(viewer, { action: 'opener-photos', roomIds });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as OpenerPhotosResponse).photos;
}

async function accountOf(p: Person) {
  const [row] = await sql`
    select public_id, capsule_nick, capsule_look from public.profiles where id = ${p.userId}`;
  return row as { public_id: string; capsule_nick: string; capsule_look: string };
}

const block = (p: Person, lobbyRoomId: string) =>
  invoke(p.client, 'safety', { action: 'block', lobbyRoomId });
const profile = (p: Person, lobbyRoomId: string) =>
  invoke(p.client, 'profile', { action: 'get', lobbyRoomId });
const request = (p: Person, lobbyRoomId: string) =>
  invoke(p.client, 'friends', { action: 'request', lobbyRoomId });
const mute = (p: Person, lobbyRoomId: string) =>
  invoke(p.client, 'venue-chat', { action: 'mute', lobbyRoomId });
const report = (p: Person, roomId: string) =>
  invoke(p.client, 'safety', { action: 'report', target: 'lobby', roomId, reason: 'harassment' });

describe('what the lobby reads', () => {
  it('shows an anonymous opener with the nick and the capsule, and the words', async () => {
    const [a, viewer] = await Promise.all([at(0), at(1)]);
    const roomId = await openTable(a, { showOwner: true, words: `  ${WORDS} ` });
    const me = await accountOf(a);
    expect(await card(viewer, roomId)).toEqual({
      words: WORDS,
      name: me.capsule_nick,
      profiled: false,
      look: me.capsule_look,
    });
    expect(await photosFor(viewer, [roomId])).toEqual([]);
    expect(await profile(viewer, roomId)).toEqual(NOT_FOUND);
  });

  it('shows a profiled opener with the name and the photo, without the nick or a profile id', async () => {
    const [a, viewer] = await Promise.all([profiledAt(0), at(1)]);
    const roomId = await openTable(a, { showOwner: true });
    const me = await accountOf(a);
    const seen = await card(viewer, roomId);
    expect(seen).toEqual({ words: null, name: a.name, profiled: true, look: null });
    const photos = await photosFor(viewer, [roomId, randomUUID()]);
    expect(photos).toEqual([{ roomId, photoUrl: expect.stringContaining('token=') }]);
    const opened = await profile(viewer, roomId);
    expect(opened.status, JSON.stringify(opened.body)).toBe(200);
    expect((opened.body as ProfileView).displayName).toBe(a.name);
    const text = JSON.stringify([seen, photos, opened.body]);
    for (const secret of [me.public_id, me.capsule_nick, a.userId]) {
      expect(text).not.toContain(secret);
    }
  });

  it('says nothing of an owner who did not ask to be shown, to anyone', async () => {
    const [a, viewer] = await Promise.all([profiledAt(0), at(1)]);
    // As an app that does not know the switch.
    const roomId = await openTable(a);
    expect(await card(viewer, roomId)).toEqual(NOBODY);
    expect(await setCard(a, roomId, { showOwner: false, words: WORDS })).toEqual(OK);
    expect(await card(viewer, roomId)).toEqual({ ...NOBODY, words: WORDS });
    expect(await photosFor(viewer, [roomId])).toEqual([]);
    expect(await profile(viewer, roomId)).toEqual(NOT_FOUND);
    expect(await block(viewer, roomId)).toEqual(NOT_FOUND);
    expect(await mute(viewer, roomId)).toEqual(NOT_FOUND);
    expect(await request(viewer, roomId)).toEqual(OK);
    expect(await sql`select 1 from public.friend_presses`).toEqual([]);
    expect(await sql`select 1 from public.blocks`).toEqual([]);
  });

  it('carries every game of the sheet as its tag, and no other', async () => {
    const [owner, viewer] = [await at(0), await at(1)];
    const roomId = await openTable(owner);
    for (const gameTag of LOBBY_GAMES) {
      expect(await setCard(owner, roomId, { intent: 'game', gameTag })).toEqual(OK);
      const { data } = await viewer.client.rpc('venue_tables', {
        target_venue_id: venue['at-anchor'] ?? '',
      });
      expect(data?.find((r) => r.room_id === roomId)?.game_tag).toBe(gameTag);
    }
    expect((await setCard(owner, roomId, { intent: 'game', gameTag: 'poker' })).status).toBe(400);
  });

  it('gives nothing to somebody checked in elsewhere', async () => {
    const [a, viewer] = await Promise.all([profiledAt(0), at(1, 'near')]);
    const roomId = await openTable(a, { showOwner: true, words: WORDS });
    expect(await card(viewer, roomId)).toBeUndefined();
    expect(await photosFor(viewer, [roomId])).toEqual([]);
    expect(await profile(viewer, roomId)).toEqual(NOT_FOUND);
    expect(await report(viewer, roomId)).toEqual(NOT_FOUND);
  });
});

describe('the end of a card', () => {
  it('ends with the lobby and does not come back by itself', async () => {
    const [a, viewer] = await Promise.all([at(0), at(1)]);
    const roomId = await openTable(a, { showOwner: true, words: WORDS });
    expect(await rooms(a, { action: 'set-visibility', roomId, open: false })).toEqual(OK);
    expect(await card(viewer, roomId)).toEqual(NOBODY);
    expect(await roomRow(roomId)).toMatchObject({ owner_shown: false, lobby_words: null });
    expect(await setCard(a, roomId, {})).toEqual(OK);
    expect(await card(viewer, roomId)).toEqual(NOBODY);
  });

  it('does not pass to the next owner', async () => {
    const [a, b, viewer] = await Promise.all([at(0), at(1), at(2)]);
    const roomId = await tableWith(a, [b], { showOwner: true, words: WORDS });
    expect((await card(viewer, roomId))?.name).toBe((await accountOf(a)).capsule_nick);
    expect((await leave(a, roomId)).status).toBe(200);
    expect(await roomRow(roomId)).toMatchObject({ visibility: 'open', owner_shown: false });
    expect(await card(viewer, roomId)).toEqual(NOBODY);
  });
});

describe('the words', () => {
  it('are refused with a contact, a username, profanity or more than 40 characters', async () => {
    const a = await at(0);
    const roomId = await openTable(a, { words: WORDS });
    for (const [words, status, code] of [
      ['yaz: 0532 123 45 67', 422, 'contact_not_allowed'],
      ['insta: elifk', 422, 'contact_not_allowed'],
      ['orospu', 422, 'profanity_rejected'],
      ['ş'.repeat(41), 400, 'message_invalid'],
    ] as const) {
      expect(await setCard(a, roomId, { words }), words).toEqual({ status, body: errorBody(code) });
    }
    expect((await roomRow(roomId)).lobby_words).toBe(WORDS);
    expect(await rooms(a, { action: 'set-visibility', roomId, open: false })).toEqual(OK);
  });
});

describe('from the card', () => {
  it('hides the blocked identity from the blocker only; the table stays', async () => {
    const [a, viewer, other] = await Promise.all([at(0), at(1), at(2)]);
    const roomId = await openTable(a, { showOwner: true, words: WORDS });
    expect(await block(viewer, roomId)).toEqual(OK);
    const nick = (await accountOf(a)).capsule_nick;
    expect(
      await sql`select blocked_alias as label, scope from public.blocks where blocker_id = ${viewer.userId}`,
    ).toEqual([{ label: nick, scope: 'anonymous' }]);
    expect(await card(viewer, roomId)).toEqual(NOBODY);
    expect((await card(other, roomId))?.name).toBe(nick);
    expect(await block(viewer, roomId)).toEqual(NOT_FOUND);
  });

  // Words or an answer that change with a block would say whose the nameless table is.
  it('does not change a nameless card for somebody who blocked its owner', async () => {
    const [a, viewer] = await Promise.all([at(0), at(1)]);
    const roomId = await openTable(a, { words: WORDS });
    const before = [await card(viewer, roomId), await report(viewer, roomId)];
    await sql`select private.add_block(${viewer.userId}, ${a.userId}, 'luna-ab12', false)`;
    expect([await card(viewer, roomId), await report(viewer, roomId)]).toEqual(before);
    expect(before).toEqual([{ ...NOBODY, words: WORDS }, OK]);
  });

  it('shows the other identity of a blocked one', async () => {
    const [a, viewer] = await Promise.all([profiledAt(0), at(1)]);
    const roomId = await openTable(a, { showOwner: true });
    await sql`select private.add_block(${viewer.userId}, ${a.userId}, 'luna-ab12', false)`;
    expect((await card(viewer, roomId))?.name).toBe(a.name);
    // The contact is closed, silently.
    expect(await request(viewer, roomId)).toEqual(OK);
    expect(await sql`select 1 from public.friend_requests`).toEqual([]);
  });

  it('asks a profiled opener to be friends, without naming a place', async () => {
    const [a, viewer] = await Promise.all([profiledAt(0), at(1)]);
    const roomId = await openTable(a, { showOwner: true });
    expect(await request(viewer, roomId)).toEqual(OK);
    expect(
      await sql`select to_user_id, venue_chat_context->>'venueName' as venue
                from public.friend_requests where from_user_id = ${viewer.userId}`,
    ).toEqual([{ to_user_id: a.userId, venue: null }]);
  });

  it('mutes the identity it shows', async () => {
    const [a, viewer] = await Promise.all([at(0), at(1)]);
    const roomId = await openTable(a, { showOwner: true });
    expect(await mute(viewer, roomId)).toEqual({
      status: 200,
      body: { muteId: expect.any(String) },
    });
    expect(
      await sql`select muted_user_id, profiled, label from public.venue_chat_mutes
                where user_id = ${viewer.userId}`,
    ).toEqual([
      { muted_user_id: a.userId, profiled: false, label: (await accountOf(a)).capsule_nick },
    ]);
  });

  it('reports the words, and the profile only where the card shows it', async () => {
    const [a, b, viewer] = await Promise.all([at(0), profiledAt(1), at(2)]);
    const hidden = await openTable(a, { words: WORDS });
    const shown = await openTable(b, { showOwner: true, words: WORDS });
    expect(await report(viewer, hidden)).toEqual(OK);
    expect(await report(viewer, shown)).toEqual(OK);
    const said = (alias: string | null) => [
      { alias, body: WORDS, created_at: expect.any(String), from: 'reported' },
    ];
    const rows = await sql`
      select reported_user_id, target_type, messages_snapshot, profile_snapshot, photo_copy
      from public.reports where reporter_id = ${viewer.userId} order by created_at`;
    expect(rows).toMatchObject([
      {
        reported_user_id: a.userId,
        target_type: 'room',
        messages_snapshot: said(null),
        profile_snapshot: null,
      },
      {
        reported_user_id: b.userId,
        target_type: 'profile',
        messages_snapshot: said(b.name),
        profile_snapshot: { display_name: b.name },
      },
    ]);
    expect(rows[1]?.photo_copy).not.toBeNull();
  });
});

describe('locks (rule 10)', () => {
  const two = () => [1, 2].map(() => postgres(dbUrl, { max: 1, onnotice: () => {} }));

  it('locks the pair before the presses and the blocks', async () => {
    const [a, viewer] = await Promise.all([profiledAt(0), at(1)]);
    const roomId = await openTable(a, { showOwner: true });
    for (const [fn, run] of [
      [
        'friends_request_lobby',
        (on: postgres.Sql) =>
          on`select outcome from public.friends_request_lobby(${viewer.userId}, ${roomId}, 10)`,
      ],
      [
        'safety_block_lobby',
        (on: postgres.Sql) =>
          on`select public.safety_block_lobby(${viewer.userId}, ${roomId}) as outcome`,
      ],
    ] as const) {
      const [holder, asker] = two() as [postgres.Sql, postgres.Sql];
      try {
        let asked: Promise<unknown> = Promise.resolve();
        await holder.begin(async (tx) => {
          await tx`select private.lock_pair(${a.userId}, ${viewer.userId})`;
          asked = run(asker)
            .execute()
            .catch((err: unknown) => err);
          await waitUntilBlocked(fn);
          expect(await tx`select 1 from public.blocks`).toEqual([]);
        });
        expect(await asked).toEqual([
          { outcome: fn === 'safety_block_lobby' ? true : 'request_created' },
        ]);
      } finally {
        await Promise.all([holder.end(), asker.end()]);
      }
    }
  });
});
