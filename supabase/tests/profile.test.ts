// Profiles, participation and photos (docs/arsiv/SPEC_V2.md §5, §11).
import { randomUUID } from 'node:crypto';

import { createClient } from '@supabase/supabase-js';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import type { ProfileUploadUrl, ProfileView } from '../functions/_shared/pure/api/profile.ts';
import { CURRENT_LOCATION_CONSENT_VERSION } from '../functions/_shared/pure/consent.ts';
import { PHOTO_BUCKET } from '../functions/_shared/pure/profile.ts';
import { moveLegacyPhotos, removeProfilePhoto } from '../../scripts/admin/photos.ts';
import { deleteAccount } from '../../scripts/admin/account.ts';
import { banUser } from '../../scripts/admin/ban.ts';
import { deleteFixtureVenues, insertFixtureVenues } from './fixtures/venues.ts';
import {
  checkInAt,
  clearDisplayName,
  errorBody,
  onboarded,
  PHONES,
  TEST_AGE,
  TEST_BIRTH_DATE,
  withPhotoForChoice,
} from './helpers.ts';
import {
  admin,
  anonKey,
  apiUrl,
  type Client,
  deleteUserByPhone,
  invoke,
  sql,
  userIdOf,
} from './local.ts';

let venue: Record<string, string> = {};
const V = 'at-anchor';

beforeAll(async () => {
  await deleteFixtureVenues(sql);
  venue = await insertFixtureVenues(sql);
});

afterEach(async () => {
  const folders = await sql<{ public_id: string }[]>`
    select p.public_id from public.profiles p join auth.users u on u.id = p.id
    where u.phone in ${sql(PHONES.map((p) => p.replace(/\D/g, '')))}
  `;
  for (const { public_id } of folders) {
    const { data } = await admin.storage.from(PHOTO_BUCKET).list(public_id);
    if (data?.length) {
      await admin.storage.from(PHOTO_BUCKET).remove(data.map((f) => `${public_id}/${f.name}`));
    }
  }
  for (const phone of PHONES) await deleteUserByPhone(phone);
  await sql`delete from public.reports where target_type = 'profile'`;
  await sql`truncate public.banned_phones`;
});

afterAll(async () => {
  await deleteFixtureVenues(sql);
  await sql.end();
});

const profile = (client: Client, body: Record<string, unknown>) => invoke(client, 'profile', body);

async function publicIdOf(client: Client): Promise<string> {
  const { data, error } = await client.from('profiles').select('public_id').single();
  expect(error).toBeNull();
  return data?.public_id ?? '';
}

async function named(phone: string, name: string): Promise<Client> {
  const client = await onboarded(phone);
  expect(await profile(client, { action: 'update', displayName: name })).toEqual({
    status: 200,
    body: { ok: true },
  });
  return client;
}

// A seat with the check-in's identity (docs/SPEC_V4.md §4.D, §4.E): "Profilimle" is chosen for the
// check-in and needs a photo at the choice and at the seat (a temporary one, if the account has
// none).
async function seated<T>(client: Client, profiled: boolean, sit: () => Promise<T>): Promise<T> {
  if (!profiled) return sit();
  return withPhotoForChoice(client, async () => {
    const identity = await invoke(client, 'checkin', { action: 'set-identity', anonymous: false });
    expect(identity.status, JSON.stringify(identity.body)).toBe(200);
    return sit();
  });
}

// The owner's table with the guest sat down at it, each anonymous or with its profile.
async function room(
  owner: Client,
  guest: Client,
  ownerMode: 'anonymous' | 'profile',
  guestMode: 'anonymous' | 'profile',
): Promise<string> {
  await checkInAt(owner, venue, V);
  await checkInAt(guest, venue, V);
  const created = await seated(owner, ownerMode === 'profile', () =>
    invoke(owner, 'rooms', { action: 'create' }),
  );
  const roomId = (created.body as { roomId: string }).roomId;
  await join(owner, guest, roomId, guestMode === 'profile');
  return roomId;
}

async function join(
  owner: Client,
  guest: Client,
  roomId: string,
  profiled: boolean,
): Promise<void> {
  // The guest sits with the identity it has at the accept (rule 4), so a profiled guest keeps the
  // photo until then.
  await seated(guest, profiled, async () => {
    expect((await invoke(guest, 'rooms', { action: 'request-join', roomId })).status).toBe(200);
    const [request] =
      await sql`select id from public.join_requests where room_id = ${roomId} and status = 'pending'`;
    const res = await invoke(owner, 'rooms', {
      action: 'respond',
      requestId: request?.id,
      accept: true,
    });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
  });
}

// The profile id of the other person at the table, if that person sat with its profile (rule 4).
async function memberProfile(client: Client, roomId: string): Promise<string | null> {
  const { data, error } = await client.rpc('room_member_profiles', { target_room_id: roomId });
  expect(error).toBeNull();
  return data?.[0]?.public_id ?? null;
}

async function sessionIdOf(client: Client): Promise<string> {
  const [row] = await sql`
    select id from public.table_sessions
    where user_id = ${await userIdOf(client)} and status = 'active'
  `;
  return row?.id as string;
}

// Minimal JPEGs (the same builder as the pure module's tests).
function segment(marker: number, payload: number[]): number[] {
  const length = payload.length + 2;
  return [0xff, marker, length >> 8, length & 0xff, ...payload];
}
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const JFIF_APP0 = segment(0xe0, [...ascii('JFIF'), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
const EXIF_APP1 = segment(0xe1, [...ascii('Exif'), 0, 0, ...ascii('GPS 41.0,28.6')]);
const DQT = segment(0xdb, [0, ...Array.from({ length: 64 }, (_, i) => (i % 50) + 1)]);
const SCAN = [...segment(0xda, [1, 1, 0, 0, 63, 0]), 0x12, 0xff, 0x00, 0x34, 0x56];
const jpeg = (...segs: number[][]) =>
  new Uint8Array([0xff, 0xd8, ...segs.flat(), ...SCAN, 0xff, 0xd9]);
const CLEAN = jpeg(JFIF_APP0, DQT);

async function upload(client: Client, bytes: Uint8Array): Promise<string> {
  const res = await profile(client, { action: 'photo-upload-url' });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  const { path, token } = res.body as ProfileUploadUrl;
  const { error } = await client.storage
    .from(PHOTO_BUCKET)
    .uploadToSignedUrl(path, token, bytes, { contentType: 'image/jpeg' });
  expect(error).toBeNull();
  return path;
}

async function setPhoto(client: Client, bytes: Uint8Array = CLEAN): Promise<string> {
  const path = await upload(client, bytes);
  expect(await profile(client, { action: 'photo-commit', path })).toEqual({
    status: 200,
    body: { ok: true },
  });
  return path;
}

async function objectExists(path: string): Promise<boolean> {
  const [folder, name] = path.split('/');
  const { data } = await admin.storage.from(PHOTO_BUCKET).list(folder, { search: name });
  return (data ?? []).some((f) => f.name === name);
}

const get = (client: Client, publicId: string) => profile(client, { action: 'get', publicId });

describe('profile/update', () => {
  it('needs a display name before any other profile field', async () => {
    // An account from before v3: sign-up now requires the name (account.test.ts).
    const client = await onboarded(PHONES[0]);
    await clearDisplayName(client);
    const required = { status: 409, body: errorBody('display_name_required') };
    expect(await profile(client, { action: 'update', bio: 'Merhaba' })).toEqual(required);
    expect(await profile(client, { action: 'photo-upload-url' })).toEqual(required);
    // Opening a table, too (profile_required, docs/SPEC_V3.md §3).
    await expect(checkInAt(client, venue, V)).rejects.toThrow();
    const [row] = await sql`
      select display_name, bio, default_participation from public.profiles
      where id = ${await userIdOf(client)}
    `;
    expect(row).toEqual({ display_name: null, bio: null, default_participation: 'anonymous' });
  });

  it('checks length and profanity, trims, and clears an empty bio', async () => {
    const client = await onboarded(PHONES[0]);
    for (const displayName of ['a', ' b ', 'x'.repeat(25), 'amk ben']) {
      expect(await profile(client, { action: 'update', displayName })).toEqual({
        status: 422,
        body: errorBody('display_name_invalid'),
      });
    }
    expect(await profile(client, { action: 'update', displayName: '  Deniz   K. ' })).toEqual({
      status: 200,
      body: { ok: true },
    });
    for (const bio of ['x'.repeat(81), 'selam aq']) {
      expect(await profile(client, { action: 'update', bio })).toEqual({
        status: 422,
        body: errorBody('bio_invalid'),
      });
    }
    await profile(client, { action: 'update', bio: ' Tabu sever. ' });
    const id = await userIdOf(client);
    expect((await sql`select display_name, bio from public.profiles where id = ${id}`)[0]).toEqual({
      display_name: 'Deniz K.',
      bio: 'Tabu sever.',
    });
    await profile(client, { action: 'update', bio: '  ' });
    expect((await sql`select bio from public.profiles where id = ${id}`)[0]).toEqual({ bio: null });
  });

  // K-34 (docs/SPEC_V4.md §4.C): no way to reach someone off the app, rejected, not masked.
  it('rejects a phone, an e-mail, a username or a link in the name and the bio', async () => {
    const client = await onboarded(PHONES[0]);
    for (const displayName of ['Elif 0532 123 45 67', 'elif@gmail.com', '@elifkaya', 'elif.com']) {
      expect(await profile(client, { action: 'update', displayName })).toEqual({
        status: 422,
        body: errorBody('contact_not_allowed'),
      });
    }
    for (const bio of [
      'ara 5321234567',
      'yaz: elif@gmail.com',
      'insta @elif',
      't.me/elif',
      'ig: elif.kaya',
      'O532 l23 45 67',
      'elif [at] gmail [dot] com',
      'goo.gl/abc',
    ]) {
      expect(await profile(client, { action: 'update', bio })).toEqual({
        status: 422,
        body: errorBody('contact_not_allowed'),
      });
    }
    expect(
      await profile(client, {
        action: 'update',
        displayName: 'Dr. Elif',
        bio: '1998, Sakarya Üni.',
      }),
    ).toEqual({ status: 200, body: { ok: true } });
    for (const bio of ['1071 1453 1923', 'Kafa dengi.Net konuşurum', 'insta yok']) {
      expect(await profile(client, { action: 'update', bio })).toEqual({
        status: 200,
        body: { ok: true },
      });
    }
  });

  // A bio from before the 80 limit stays until it is edited (K-34).
  it('keeps a longer bio from before while it is unchanged', async () => {
    const client = await named(PHONES[0], 'Deniz');
    const id = await userIdOf(client);
    const old = 'k'.repeat(150);
    await sql`update public.profiles set bio = ${old} where id = ${id}`;
    expect(await profile(client, { action: 'update', displayName: 'Deniz K.', bio: old })).toEqual({
      status: 200,
      body: { ok: true },
    });
    expect(await profile(client, { action: 'update', bio: `${old}!` })).toEqual({
      status: 422,
      body: errorBody('bio_invalid'),
    });
    expect((await sql`select display_name, bio from public.profiles where id = ${id}`)[0]).toEqual({
      display_name: 'Deniz K.',
      bio: old,
    });
  });

  // docs/SPEC_V4.md §4.D, K-22: Ayarlar → "Oyunlara katılım" is back (SPEC_V3 §5.4 had dropped it);
  // each check-in starts with it.
  it('stores the notification choices and the default participation', async () => {
    const client = await named(PHONES[0], 'Deniz');
    await profile(client, {
      action: 'update',
      defaultParticipation: 'profile',
      notifyDm: false,
      notifyFriendRequests: false,
    });
    const { data } = await client
      .from('profiles')
      .select('default_participation, notify_dm, notify_friend_requests')
      .single();
    expect(data).toEqual({
      default_participation: 'profile',
      notify_dm: false,
      notify_friend_requests: false,
    });
  });

  it('hides the photo path and hidden flag from the own-row read', async () => {
    const client = await named(PHONES[0], 'Deniz');
    const { error } = await client.from('profiles').select('photo_path').single();
    expect(error).not.toBeNull();
    expect((await client.from('profiles').select('photo_hidden_at').single()).error).not.toBeNull();
    // The cover's columns too (docs/SPEC_V4.md §4.W).
    for (const column of ['cover_path', 'cover_pending_path', 'cover_hidden_at']) {
      expect((await client.from('profiles').select(column).single()).error).not.toBeNull();
    }
  });
});

describe('no headcount or participation at check-in', () => {
  async function sessionOf(client: Client) {
    const { data } = await client
      .from('table_sessions')
      .select('participation')
      .eq('status', 'active')
      .single();
    return data;
  }

  // A seat takes the check-in's identity (docs/SPEC_V4.md §4.D) and a check-in asks no headcount
  // (§4.E, step 4.5): an old app sending either changes nothing.
  it('ignores a participation and a headcount sent at check-in', async () => {
    const client = await named(PHONES[0], 'Deniz');
    await checkInAt(client, venue, V);
    expect(await sessionOf(client)).toEqual({ participation: 'anonymous' });
    const res = await invoke(client, 'checkin', {
      action: 'check-in',
      venueId: venue[V],
      lat: 41,
      lng: 28.64,
      accuracyM: 10,
      headcount: 4,
      locationConsentVersion: CURRENT_LOCATION_CONSENT_VERSION,
      requestId: randomUUID(),
      participation: 'profile',
    });
    expect(res.status).toBe(200);
    expect(await sessionOf(client)).toEqual({ participation: 'anonymous' });
  });
});

describe('profile/get', () => {
  it('answers a stranger, an ex-member, a blocked and a blocking account like an unknown id', async () => {
    const [a, b, c] = await Promise.all([
      named(PHONES[0], 'Ayşe'),
      named(PHONES[1], 'Burak'),
      named(PHONES[2], 'Cem'),
    ]);
    const idA = await publicIdOf(a);
    const idB = await publicIdOf(b);
    const unknown = await get(c, randomUUID());
    expect(unknown).toEqual({ status: 404, body: errorBody('not_found') });

    // Before any room: strangers.
    expect(await get(b, idA)).toEqual(unknown);
    await checkInAt(c, venue, V);
    const roomId = await room(a, b, 'profile', 'profile');

    // The people at the table see each other; the third person at the venue does not.
    expect(await get(b, idA)).toMatchObject({
      status: 200,
      body: {
        publicId: idA,
        displayName: 'Ayşe',
        bio: null,
        photoUrl: null,
        badges: [],
        age: TEST_AGE,
      },
    });
    // The age, never the birth date; the hidden flag only for the owner.
    expect((await get(b, idA)).body).not.toHaveProperty('photoHidden');
    expect((await get(b, idA)).body).not.toHaveProperty('birthDate');
    expect(JSON.stringify((await get(b, idA)).body)).not.toContain(TEST_BIRTH_DATE);
    expect((await get(a, idB)).status).toBe(200);
    // Sent twice, the same answer: the app may resend it after a 5xx (pure/apiRetry.ts).
    expect(await get(b, idA)).toEqual(await get(b, idA));
    expect(await get(c, idA)).toEqual(unknown);

    // The owner blocks the guest: nothing either way.
    expect(
      (await invoke(a, 'safety', { action: 'block', roomId, sessionId: await sessionIdOf(b) }))
        .status,
    ).toBe(200);
    expect(await get(a, idB)).toEqual(unknown);
    expect(await get(b, idA)).toEqual(unknown);
  });

  // A block placed away from the table (venue chat, history) leaves both seated (C+,
  // docs/decisions/engelleme.md): the blocker loses only the identity it blocked; the blocked
  // person sees everything as before.
  it('hides at the table only the identity the blocker blocked, and only from the blocker', async () => {
    const [a, b] = await Promise.all([named(PHONES[0], 'Ayşe'), named(PHONES[1], 'Burak')]);
    const idA = await publicIdOf(a);
    const idB = await publicIdOf(b);
    const roomId = await room(a, b, 'profile', 'profile');
    const [userA] =
      await sql`select id from auth.users where phone = ${PHONES[0].replace(/\D/g, '')}`;
    const [userB] =
      await sql`select id from auth.users where phone = ${PHONES[1].replace(/\D/g, '')}`;

    // Ayşe blocks Burak's anonymous identity: his profiled seat stays on her screen.
    await sql`
      insert into public.blocks (blocker_id, blocked_id, blocked_alias, scope)
      values (${userA?.id}, ${userB?.id}, 'terra-ab12', 'anonymous')`;
    expect(await memberProfile(a, roomId)).toBe(idB);
    expect((await get(a, idB)).status).toBe(200);
    expect(await memberProfile(b, roomId)).toBe(idA);

    // She blocks his profiled identity: it is gone for her, nothing changes for him.
    await sql`
      insert into public.blocks (blocker_id, blocked_id, blocked_alias, scope)
      values (${userA?.id}, ${userB?.id}, 'Burak', 'profiled')`;
    expect(await memberProfile(a, roomId)).toBeNull();
    expect(await get(a, idB)).toEqual(await get(a, randomUUID()));
    expect(await memberProfile(b, roomId)).toBe(idA);
    expect((await get(b, idA)).status).toBe(200);
  });

  it('ends with the seat at the table', async () => {
    const [a, b] = await Promise.all([named(PHONES[0], 'Ayşe'), named(PHONES[1], 'Burak')]);
    const idA = await publicIdOf(a);
    const roomId = await room(a, b, 'profile', 'anonymous');
    expect((await get(b, idA)).status).toBe(200);
    // The guest sat anonymously: the owner gets nothing for it.
    expect(await get(a, await publicIdOf(b))).toEqual(await get(a, randomUUID()));

    // The guest leaves the venue.
    expect((await invoke(b, 'checkin', { action: 'leave' })).status).toBe(200);
    expect(await get(b, idA)).toEqual(await get(b, randomUUID()));
    expect(await memberProfile(b, roomId)).toBeNull();
  });

  // The seat decides, not the check-in's old participation column: a session marked 'profile'
  // (from before v3) at an anonymous seat shows nothing.
  it("follows the seat's identity, not the check-in's participation column", async () => {
    const [a, b] = await Promise.all([named(PHONES[0], 'Ayşe'), named(PHONES[1], 'Burak')]);
    const roomId = await room(a, b, 'anonymous', 'anonymous');
    await sql`update public.table_sessions set participation = 'profile' where status = 'active'`;
    expect(await memberProfile(a, roomId)).toBeNull();
    expect(await memberProfile(b, roomId)).toBeNull();
    expect((await get(b, await publicIdOf(a))).status).toBe(404);
    await sql`
      update public.room_members set profiled = true
      where room_id = ${roomId} and session_id = ${await sessionIdOf(a)}
    `;
    expect(await memberProfile(b, roomId)).toBe(await publicIdOf(a));
    expect(await memberProfile(a, roomId)).toBeNull();
  });

  it('returns the own profile with the hidden flag', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    const res = await get(a, await publicIdOf(a));
    expect(res).toEqual({
      status: 200,
      body: {
        publicId: await publicIdOf(a),
        displayName: 'Ayşe',
        bio: null,
        photoUrl: null,
        coverUrl: null,
        badges: [],
        age: TEST_AGE,
        photoHidden: false,
        birthDate: TEST_BIRTH_DATE,
        // Step 23.2 (docs/SPEC_V3.md §23.D): the own gender, given at sign-up.
        gender: 'female',
        // Step 4.4 (docs/SPEC_V4.md §4.D, K-49): the own nick and look, on the own profile only.
        capsuleNick: expect.stringMatching(/^(terra|luna|sol)-[a-z]{2}\d{2,3}$/),
        capsuleLook: expect.stringMatching(/^c:\S+ e:\S+/),
        nickRefreshAt: null,
        // docs/SPEC_V4.md §4.AH: nothing chosen yet.
        favorites: { film: null, song: null, kimya: null },
        // docs/SPEC_V4.md §4.AL, §4.AM.
        score: 0,
        friendCount: 0,
        shareable: false,
        // docs/SPEC_V4.md §4.AN: none chosen yet.
        username: null,
        usernameChangeAt: null,
        usernameFindable: true,
      },
    });
  });
});

describe('lobby and table: no profile id before the seat', () => {
  it('shows no profile id in the lobby, the request and the table row; only the seat opens it', async () => {
    const [a, b, c] = await Promise.all([
      named(PHONES[0], 'Ayşe'),
      named(PHONES[1], 'Burak'),
      named(PHONES[2], 'Cem'),
    ]);
    const ids = await Promise.all([a, b, c].map(publicIdOf));
    await checkInAt(a, venue, V);
    await checkInAt(b, venue, V);
    await checkInAt(c, venue, V);
    const created = await seated(a, true, () =>
      invoke(a, 'rooms', { action: 'create', intent: 'chat' }),
    );
    const roomId = (created.body as { roomId: string }).roomId;

    // Step 23.1 (rule 4): the lobby carries no "profilli" flag; from step 4.5 not even the column.
    const { data: lobby } = await c.rpc('venue_tables', { target_venue_id: venue[V] ?? '' });
    expect(lobby).toEqual([expect.objectContaining({ room_id: roomId, intent: 'chat' })]);
    expect(Object.keys(lobby?.[0] ?? {})).not.toContain('profiled');

    const requests = await seated(b, true, async () => {
      expect((await invoke(b, 'rooms', { action: 'request-join', roomId })).status).toBe(200);
      // Every column the app may read.
      const { data } = await a
        .from('join_requests')
        .select(
          'id, room_id, requester_alias, requester_phones, requester_profiled, as_member, status, created_at, expires_at',
        )
        .eq('room_id', roomId);
      expect(data).toEqual([expect.objectContaining({ requester_profiled: true })]);
      const [request] = data ?? [];
      const res = await invoke(a, 'rooms', {
        action: 'respond',
        requestId: request?.id,
        accept: true,
      });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      return data;
    });
    const { data: roomRow } = await b.from('rooms').select('*').eq('id', roomId).single();

    const seen = JSON.stringify({ lobby, requests, roomRow });
    for (const id of ids) expect(seen).not.toContain(id);

    // Only the people at the table get a profiled person's id.
    expect(await memberProfile(b, roomId)).toBe(ids[0]);
    expect(await memberProfile(a, roomId)).toBe(ids[1]);
    expect(await memberProfile(c, roomId)).toBeNull();
  });

  it('gives an anonymous person no profile id', async () => {
    const [a, b] = await Promise.all([named(PHONES[0], 'Ayşe'), named(PHONES[1], 'Burak')]);
    const roomId = await room(a, b, 'anonymous', 'profile');
    expect(await memberProfile(b, roomId)).toBeNull();
    expect(await memberProfile(a, roomId)).toBe(await publicIdOf(b));
    // An answered request is gone from the owner's list; the row keeps what it showed.
    const { data: left } = await a.from('join_requests').select('id').eq('room_id', roomId);
    expect(left).toEqual([]);
    expect(
      await sql`select requester_profiled from public.join_requests where room_id = ${roomId}`,
    ).toEqual([{ requester_profiled: true }]);
  });
});

describe('profile photos', () => {
  it('accepts a clean JFIF, signs it for viewers, and deletes the previous one', async () => {
    const [a, b] = await Promise.all([named(PHONES[0], 'Ayşe'), named(PHONES[1], 'Burak')]);
    const idA = await publicIdOf(a);
    const first = await setPhoto(a);
    // A random path (rule 4): nothing of the account in it, so a signed URL shows nothing of it.
    expect(first).toMatch(/^p\/[0-9a-f-]{36}\.jpg$/);
    expect(first).not.toContain(idA);

    await room(a, b, 'profile', 'anonymous');
    const seen = (await get(b, idA)).body as ProfileView;
    expect(seen.photoUrl).toEqual(expect.any(String));
    // Functions sign with the stack's internal URL (http://kong:8000); the path is what counts.
    const signed = new URL(seen.photoUrl ?? '');
    const fetched = await fetch(`${apiUrl}${signed.pathname}${signed.search}`);
    expect(fetched.status).toBe(200);
    expect(new Uint8Array(await fetched.arrayBuffer())).toEqual(CLEAN);

    const second = await setPhoto(a, jpeg(DQT));
    expect(await objectExists(first)).toBe(false);
    expect(await objectExists(second)).toBe(true);
  });

  it('rejects and deletes files with metadata or that are not JPEG', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    for (const bytes of [
      jpeg(JFIF_APP0, EXIF_APP1, DQT),
      new Uint8Array([0x89, 0x50, 0x4e, 0x47]),
    ]) {
      const path = await upload(a, bytes);
      expect(await profile(a, { action: 'photo-commit', path })).toEqual({
        status: 422,
        body: errorBody('photo_invalid'),
      });
      expect(await objectExists(path)).toBe(false);
    }
    const [row] = await sql`select photo_path from public.profiles where id = ${await userIdOf(a)}`;
    expect(row?.photo_path).toBeNull();
  });

  it('refuses files over 300 KB at upload', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    const res = await profile(a, { action: 'photo-upload-url' });
    const { path, token } = res.body as ProfileUploadUrl;
    const big = new Uint8Array(300 * 1024 + 1);
    big.set(CLEAN);
    const { error } = await a.storage
      .from(PHOTO_BUCKET)
      .uploadToSignedUrl(path, token, big, { contentType: 'image/jpeg' });
    expect(error).not.toBeNull();
    expect(await objectExists(path)).toBe(false);
  });

  it("refuses another account's path and a re-commit of the current photo", async () => {
    const [a, b] = await Promise.all([named(PHONES[0], 'Ayşe'), named(PHONES[1], 'Burak')]);
    const pathA = await setPhoto(a);
    const invalid = { status: 422, body: errorBody('photo_invalid') };
    expect(await profile(b, { action: 'photo-commit', path: pathA })).toEqual(invalid);
    expect(await profile(a, { action: 'photo-commit', path: pathA })).toEqual(invalid);
    expect(await objectExists(pathA)).toBe(true);
  });

  it('hides the photo after reports from 2 accounts, not after 2 reports from one', async () => {
    const [a, b, c] = await Promise.all([
      named(PHONES[0], 'Ayşe'),
      named(PHONES[1], 'Burak'),
      named(PHONES[2], 'Cem'),
    ]);
    const idA = await publicIdOf(a);
    await setPhoto(a);
    const report = (client: Client) =>
      invoke(client, 'safety', {
        action: 'report',
        target: 'profile',
        publicId: idA,
        reason: 'inappropriate',
      });

    // C cannot see A yet: the report is refused like profile/get and writes nothing.
    expect(await report(c)).toEqual({ status: 404, body: errorBody('not_found') });

    const roomId = await room(a, b, 'profile', 'anonymous');
    expect(await report(b)).toEqual({ status: 200, body: { ok: true } });
    expect(await report(b)).toEqual({ status: 200, body: { ok: true } });
    expect(((await get(b, idA)).body as ProfileView).photoUrl).toEqual(expect.any(String));

    // B leaves the venue; C sits down at A's table (A still there with its profile) and reports
    // too.
    await invoke(b, 'checkin', { action: 'leave' });
    await checkInAt(c, venue, V);
    await join(a, c, roomId, false);
    expect(await report(c)).toEqual({ status: 200, body: { ok: true } });

    expect(((await get(c, idA)).body as ProfileView).photoUrl).toBeNull();
    expect((await get(a, idA)).body).toMatchObject({ photoUrl: null, photoHidden: true });

    const reports = await sql`
      select reporter_id, target_type, profile_snapshot, photo_copy from public.reports
      where reported_user_id = ${await userIdOf(a)} order by created_at
    `;
    expect(reports).toHaveLength(3);
    expect(reports[0]?.profile_snapshot).toMatchObject({ display_name: 'Ayşe', bio: null });
    expect(new Uint8Array(reports[0]?.photo_copy)).toEqual(CLEAN);

    // A new photo is visible again.
    await setPhoto(a, jpeg(DQT));
    expect(((await get(c, idA)).body as ProfileView).photoUrl).toEqual(expect.any(String));
  });

  it('admin:remove-photo deletes the photo and the path', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    const path = await setPhoto(a);
    expect(await removeProfilePhoto(admin, await publicIdOf(a))).toBe(true);
    expect(await objectExists(path)).toBe(false);
    const [row] = await sql`select photo_path from public.profiles where id = ${await userIdOf(a)}`;
    expect(row?.photo_path).toBeNull();
    expect(await removeProfilePhoto(admin, await publicIdOf(a))).toBe(false);
  });

  it('goes with the account (deletion, admin:delete and ban)', async () => {
    const [a, b, c] = await Promise.all([
      named(PHONES[0], 'Ayşe'),
      named(PHONES[1], 'Burak'),
      named(PHONES[2], 'Cem'),
    ]);
    const pathA = await setPhoto(a);
    const pathB = await setPhoto(b);
    const pathC = await setPhoto(c);
    expect((await invoke(a, 'account', { action: 'delete' })).status).toBe(200);
    expect(await objectExists(pathA)).toBe(false);
    await banUser(admin, await userIdOf(b));
    expect(await objectExists(pathB)).toBe(false);
    await deleteAccount(admin, await userIdOf(c));
    expect(await objectExists(pathC)).toBe(false);
  });
});

// The profile cover (docs/SPEC_V4.md §4.W; rule 4): the photo's upload path, its own folder, seen
// where the photo is, hidden with it, gone with the account.
describe('profile cover', () => {
  async function uploadCover(client: Client, bytes: Uint8Array): Promise<string> {
    const res = await profile(client, { action: 'cover-upload-url' });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const { path, token } = res.body as ProfileUploadUrl;
    const { error } = await client.storage
      .from(PHOTO_BUCKET)
      .uploadToSignedUrl(path, token, bytes, { contentType: 'image/jpeg' });
    expect(error).toBeNull();
    return path;
  }

  it('commits a clean JPEG at a random path, signs it for the table, removes it', async () => {
    const [a, b] = await Promise.all([named(PHONES[0], 'Ayşe'), named(PHONES[1], 'Burak')]);
    const idA = await publicIdOf(a);
    expect(((await get(a, idA)).body as ProfileView).coverUrl).toBeNull();
    const path = await uploadCover(a, CLEAN);
    expect(path).toMatch(/^c\/[0-9a-f-]{36}\.jpg$/);
    expect(path).not.toContain(idA);
    expect(await profile(a, { action: 'cover-commit', path })).toEqual({
      status: 200,
      body: { ok: true },
    });
    expect(((await get(a, idA)).body as ProfileView).coverUrl).toEqual(expect.any(String));

    await room(a, b, 'profile', 'anonymous');
    const seen = (await get(b, idA)).body as ProfileView;
    expect(seen.coverUrl).toEqual(expect.any(String));
    const signed = new URL(seen.coverUrl ?? '');
    const fetched = await fetch(`${apiUrl}${signed.pathname}${signed.search}`);
    expect(fetched.status).toBe(200);

    // A photo path is no cover; a cover path is no photo.
    expect(
      await profile(a, { action: 'cover-commit', path: 'p/' + randomUUID() + '.jpg' }),
    ).toEqual({ status: 422, body: errorBody('photo_invalid') });

    expect(await profile(a, { action: 'cover-remove' })).toEqual({
      status: 200,
      body: { ok: true },
    });
    expect(await objectExists(path)).toBe(false);
    expect(((await get(a, idA)).body as ProfileView).coverUrl).toBeNull();
  });

  it('rejects a cover with metadata and deletes it', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    const path = await uploadCover(a, jpeg(JFIF_APP0, EXIF_APP1, DQT));
    expect(await profile(a, { action: 'cover-commit', path })).toEqual({
      status: 422,
      body: errorBody('photo_invalid'),
    });
    expect(await objectExists(path)).toBe(false);
  });

  it('hides the cover after reports from 2 accounts and keeps its copy', async () => {
    const [a, b, c] = await Promise.all([
      named(PHONES[0], 'Ayşe'),
      named(PHONES[1], 'Burak'),
      named(PHONES[2], 'Cem'),
    ]);
    const idA = await publicIdOf(a);
    const path = await uploadCover(a, CLEAN);
    expect((await profile(a, { action: 'cover-commit', path })).status).toBe(200);
    const report = (client: Client) =>
      invoke(client, 'safety', {
        action: 'report',
        target: 'profile',
        publicId: idA,
        reason: 'inappropriate',
      });
    const roomId = await room(a, b, 'profile', 'anonymous');
    expect(await report(b)).toEqual({ status: 200, body: { ok: true } });
    expect(await report(b)).toEqual({ status: 200, body: { ok: true } });
    expect(((await get(b, idA)).body as ProfileView).coverUrl).toEqual(expect.any(String));
    await invoke(b, 'checkin', { action: 'leave' });
    await checkInAt(c, venue, V);
    await join(a, c, roomId, false);
    expect(await report(c)).toEqual({ status: 200, body: { ok: true } });
    expect(((await get(c, idA)).body as ProfileView).coverUrl).toBeNull();

    const [first] = await sql`
      select profile_snapshot, cover_copy from public.reports
      where reported_user_id = ${await userIdOf(a)} order by created_at limit 1
    `;
    expect(first?.profile_snapshot).toMatchObject({ cover_path: path });
    expect(new Uint8Array(first?.cover_copy)).toEqual(CLEAN);

    // A new cover is visible again.
    const next = await uploadCover(a, jpeg(DQT));
    expect((await profile(a, { action: 'cover-commit', path: next })).status).toBe(200);
    expect(((await get(c, idA)).body as ProfileView).coverUrl).toEqual(expect.any(String));
  });

  it('goes with the account', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    const path = await uploadCover(a, CLEAN);
    expect((await profile(a, { action: 'cover-commit', path })).status).toBe(200);
    expect((await invoke(a, 'account', { action: 'delete' })).status).toBe(200);
    expect(await objectExists(path)).toBe(false);
  });
});

describe('reports stay closed to the app', () => {
  it('grants no role but the server any access to reports or photo_copy', async () => {
    const privileges = await sql`
      select r.role,
             has_table_privilege(r.role, 'public.reports', 'select, insert, update, delete') as tbl,
             has_column_privilege(r.role, 'public.reports', 'photo_copy', 'select, insert, update') as col
      from (values ('anon'), ('authenticated')) as r(role)
    `;
    expect(privileges).toEqual([
      { role: 'anon', tbl: false, col: false },
      { role: 'authenticated', tbl: false, col: false },
    ]);
    const [rls] = await sql`
      select relrowsecurity from pg_class where oid = 'public.reports'::regclass
    `;
    expect(rls?.relrowsecurity).toBe(true);
  });

  it('refuses reads and writes of report rows, photo copy included, from any client', async () => {
    const [a, b] = await Promise.all([named(PHONES[0], 'Ayşe'), named(PHONES[1], 'Burak')]);
    await setPhoto(a);
    await room(a, b, 'profile', 'anonymous');
    const res = await invoke(b, 'safety', {
      action: 'report',
      target: 'profile',
      publicId: await publicIdOf(a),
      reason: 'spam',
    });
    expect(res.status).toBe(200);

    const anon = createClient(apiUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    for (const client of [a, b, anon] as Client[]) {
      for (const columns of ['id', 'photo_copy', 'profile_snapshot', '*']) {
        const { data, error } = await client.from('reports').select(columns);
        expect(error?.code, columns).toBe('42501');
        expect(data).toBeNull();
      }
      const insert = await client.from('reports').insert({ reason: 'spam' } as never);
      expect(insert.error?.code).toBe('42501');
      const update = await client
        .from('reports')
        .update({ photo_copy: null } as never)
        .neq('id', randomUUID());
      expect(update.error?.code).toBe('42501');
    }
    // The row is there, with the copy, for the server only.
    const rows = await sql`
      select photo_copy is not null as has_copy from public.reports
      where reporter_id = ${await userIdOf(b)}
    `;
    expect(rows).toEqual([{ has_copy: true }]);
  });
});

// Photo paths carry nothing of the account (rule 4): p/{random uuid}.jpg, and only the path issued
// to the account can be committed. Photos from before move with `pnpm admin:move-photos`.
describe('random photo paths', () => {
  const PATH = /^p\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/;
  const pending = async (client: Client) => {
    const [row] = await sql`
      select photo_pending_path from public.profiles where id = ${await userIdOf(client)}
    `;
    return row?.photo_pending_path as string | null;
  };

  it('issues a random path, keeps only the latest upload pending, and commits only that', async () => {
    const [a, b] = await Promise.all([named(PHONES[0], 'Ayşe'), named(PHONES[1], 'Burak')]);
    const ids = [await publicIdOf(a), await userIdOf(a)];
    const invalid = { status: 422, body: errorBody('photo_invalid') };

    const older = await upload(a, CLEAN);
    expect(older).toMatch(PATH);
    for (const id of ids) expect(older).not.toContain(id);
    expect(await pending(a)).toBe(older);
    // Another account cannot commit it, even before its owner does.
    expect(await profile(b, { action: 'photo-commit', path: older })).toEqual(invalid);

    // A second upload replaces the first: the older file goes and cannot be committed.
    const newer = await upload(a, CLEAN);
    expect(await pending(a)).toBe(newer);
    expect(await objectExists(older)).toBe(false);
    expect(await profile(a, { action: 'photo-commit', path: older })).toEqual(invalid);
    expect(await profile(a, { action: 'photo-commit', path: newer })).toEqual({
      status: 200,
      body: { ok: true },
    });
    expect(await pending(a)).toBeNull();
    // The column stays closed to the app.
    const { error } = await a.from('profiles').select('photo_pending_path').single();
    expect(error).not.toBeNull();
  });

  it('deletes an upload never committed with the account', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    const current = await setPhoto(a);
    const uncommitted = await upload(a, CLEAN);
    expect((await invoke(a, 'account', { action: 'delete' })).status).toBe(200);
    expect(await objectExists(current)).toBe(false);
    expect(await objectExists(uncommitted)).toBe(false);
  });

  // B2: an upload URL stays valid after the next one replaced it; what it still uploads is deleted
  // with the account, and with the next upload once its URL has expired.
  it('deletes what an earlier upload URL still uploads', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    const first = await profile(a, { action: 'photo-upload-url' });
    const { path: older, token } = first.body as ProfileUploadUrl;
    const newer = await upload(a, CLEAN);
    expect(newer).not.toBe(older);
    // The earlier URL still works and puts an untracked file at its path.
    const late = await a.storage
      .from(PHOTO_BUCKET)
      .uploadToSignedUrl(older, token, CLEAN, { contentType: 'image/jpeg' });
    expect(late.error).toBeNull();
    expect(await objectExists(older)).toBe(true);

    // Once its URL has expired, the next upload removes it; the current photo stays.
    const current = await setPhoto(a);
    await sql`
      update public.profiles
      set upload_paths = (
        select jsonb_agg(jsonb_set(e, '{at}', to_jsonb(now() - interval '3 hours')))
        from jsonb_array_elements(upload_paths) e
      )
      where id = ${await userIdOf(a)}
    `;
    await profile(a, { action: 'cover-upload-url' });
    expect(await objectExists(older)).toBe(false);
    expect(await objectExists(current)).toBe(true);

    // With the account, every path an upload URL was issued for.
    const again = await profile(a, { action: 'photo-upload-url' });
    const second = await profile(a, { action: 'photo-upload-url' });
    const { path: lost, token: lostToken } = again.body as ProfileUploadUrl;
    expect(second.status).toBe(200);
    await a.storage
      .from(PHOTO_BUCKET)
      .uploadToSignedUrl(lost, lostToken, CLEAN, { contentType: 'image/jpeg' });
    expect(await objectExists(lost)).toBe(true);
    expect((await invoke(a, 'account', { action: 'delete' })).status).toBe(200);
    expect(await objectExists(lost)).toBe(false);
    expect(await objectExists(current)).toBe(false);
  });

  it('opens at most 20 upload URLs in two hours, photo and cover together', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    for (let i = 0; i < 20; i++) {
      const res = await profile(a, {
        action: i % 2 === 0 ? 'photo-upload-url' : 'cover-upload-url',
      });
      expect(res.status).toBe(200);
    }
    expect(await profile(a, { action: 'photo-upload-url' })).toEqual({
      status: 429,
      body: errorBody('rate_limited'),
    });
    const { error } = await a.from('profiles').select('upload_paths').single();
    expect(error).not.toBeNull();
  });

  it('keeps the random path in a report copy', async () => {
    const [a, b] = await Promise.all([named(PHONES[0], 'Ayşe'), named(PHONES[1], 'Burak')]);
    const idA = await publicIdOf(a);
    const path = await setPhoto(a);
    await room(a, b, 'profile', 'anonymous');
    expect(
      await invoke(b, 'safety', {
        action: 'report',
        target: 'profile',
        publicId: idA,
        reason: 'inappropriate',
      }),
    ).toEqual({ status: 200, body: { ok: true } });
    const [row] = await sql`
      select profile_snapshot ->> 'photo_path' as path from public.reports
      where reported_user_id = ${await userIdOf(a)}
    `;
    expect(row?.path).toBe(path);
    expect(row?.path).not.toContain(idA);
  });

  it('moves a photo from before random paths, its report copies with it, and clears old folders', async () => {
    const [a, b] = await Promise.all([named(PHONES[0], 'Ayşe'), named(PHONES[1], 'Burak')]);
    const [idA, uidA] = [await publicIdOf(a), await userIdOf(a)];
    const legacy = `${idA}/${randomUUID()}.jpg`;
    const leftover = `${idA}/${randomUUID()}.jpg`;
    for (const path of [legacy, leftover]) {
      const { error } = await admin.storage
        .from(PHOTO_BUCKET)
        .upload(path, CLEAN, { contentType: 'image/jpeg' });
      expect(error).toBeNull();
    }
    await sql`update public.profiles set photo_path = ${legacy} where id = ${uidA}`;
    await sql`
      insert into public.reports (reporter_id, reported_user_id, reason, target_type, profile_snapshot)
      values (${await userIdOf(b)}, ${uidA}, 'inappropriate', 'profile',
              ${sql.json({ display_name: 'Ayşe', bio: null, photo_path: legacy })})
    `;

    const result = await moveLegacyPhotos(admin);
    expect(result.moved).toBeGreaterThanOrEqual(1);
    const [row] = await sql`select photo_path from public.profiles where id = ${uidA}`;
    const moved = row?.photo_path as string;
    expect(moved).toMatch(PATH);
    expect(await objectExists(moved)).toBe(true);
    expect(await objectExists(legacy)).toBe(false);
    expect(await objectExists(leftover)).toBe(false);
    const [report] = await sql`
      select profile_snapshot ->> 'photo_path' as path from public.reports
      where reported_user_id = ${uidA}
    `;
    expect(report?.path).toBe(moved);
    // The moved photo is the same file and still shows.
    const seenUrl = ((await get(a, idA)).body as ProfileView).photoUrl ?? '';
    const signed = new URL(seenUrl);
    const fetched = await fetch(`${apiUrl}${signed.pathname}${signed.search}`);
    expect(new Uint8Array(await fetched.arrayBuffer())).toEqual(CLEAN);

    // Again: nothing left to move.
    expect(await moveLegacyPhotos(admin)).toEqual({ moved: 0, removed: 0 });
  });
});

// docs/SPEC_V4.md §4.AH: the favourite film and song. The catalogues are not reached here (no TMDB
// key in the local stack); what the function decides without them is checked.
describe('favourites (§4.AH)', () => {
  it('keeps the favourite columns and the search limit away from the client', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    expect((await a.from('profiles').select('fav_song_id')).error?.code).toBe('42501');
    expect((await a.from('profiles').select('fav_film_title')).error?.code).toBe('42501');
    expect((await a.from('media_search_rate').select('*')).error?.code).toBe('42501');
    const hit = await a.rpc('media_search_rate_hit', {
      target_user_id: await userIdOf(a),
      window_seconds: 60,
      window_max: 1000,
    });
    expect(hit.error).not.toBeNull();
  });

  it('says the catalogue cannot be reached, and refuses a too short search', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    expect(await profile(a, { action: 'media-search', kind: 'film', q: 'Matrix' })).toEqual({
      status: 424,
      body: errorBody('media_unavailable'),
    });
    expect(await profile(a, { action: 'media-search', kind: 'song', q: 'a' })).toEqual({
      status: 400,
      body: errorBody('bad_request'),
    });
  });

  it('clears a pick, and limits searches and picks together per account', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    for (let i = 0; i < 15; i++) {
      expect(await profile(a, { action: 'set-favorite', kind: 'song', clear: true })).toEqual({
        status: 200,
        body: { ok: true },
      });
    }
    expect(await profile(a, { action: 'media-search', kind: 'film', q: 'Matrix' })).toEqual({
      status: 429,
      body: errorBody('rate_limited'),
    });
    // Another account has its own limit.
    const b = await named(PHONES[1], 'Burak');
    expect((await profile(b, { action: 'set-favorite', kind: 'film', clear: true })).status).toBe(
      200,
    );
    const own = await get(a, await publicIdOf(a));
    expect(own.body).toMatchObject({ favorites: { film: null, song: null } });
  });

  it('shows the picks where the profile goes, and to nobody it does not', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    const b = await named(PHONES[1], 'Burak');
    const c = await named(PHONES[2], 'Cem');
    const ida = await userIdOf(a);
    await sql`
      update public.profiles set
        fav_song_id = 1, fav_song_title = 'Şarkı', fav_song_artist = 'Sanatçı',
        fav_song_url = 'https://music.apple.com/tr/song/1',
        fav_song_kind = 'tu',
        fav_film_id = 2, fav_film_title = 'Film', fav_film_year = 1999, fav_film_kind = 'sc'
      where id = ${ida}
    `;
    const idb = await userIdOf(b);
    const [x, y] = ida < idb ? [ida, idb] : [idb, ida];
    await sql`insert into public.friendships (user_a, user_b, source) values (${x}, ${y}, 'request')`;
    const ref = await publicIdOf(a);
    const friend = await get(b, ref);
    expect(friend.status).toBe(200);
    expect(friend.body).toMatchObject({
      favorites: {
        film: { title: 'Film', year: 1999, posterUrl: null, kind: 'sc' },
        song: {
          title: 'Şarkı',
          artist: 'Sanatçı',
          artUrl: null,
          url: 'https://music.apple.com/tr/song/1',
          kind: 'tu',
        },
      },
    });
    const stranger = await get(c, ref);
    expect(JSON.stringify(stranger.body)).not.toContain('Şarkı');
  });

  it('removes a kept picture once no profile has the pick', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    const b = await named(PHONES[1], 'Burak');
    const path = 'm/s9.jpg';
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
    const up = await admin.storage
      .from(PHOTO_BUCKET)
      .upload(path, jpeg, { contentType: 'image/jpeg', upsert: true });
    expect(up.error).toBeNull();
    for (const id of [await userIdOf(a), await userIdOf(b)]) {
      await sql`
        update public.profiles set fav_song_id = 9, fav_song_title = 'x',
          fav_song_url = 'https://music.apple.com/tr/song/9', fav_song_art_path = ${path}
        where id = ${id}
      `;
    }
    const kept = async () =>
      ((await admin.storage.from(PHOTO_BUCKET).list('m', { search: 's9.jpg' })).data ?? []).some(
        (o) => o.name === 's9.jpg',
      );
    expect((await profile(a, { action: 'set-favorite', kind: 'song', clear: true })).status).toBe(
      200,
    );
    expect(await kept()).toBe(true);
    expect((await profile(b, { action: 'set-favorite', kind: 'song', clear: true })).status).toBe(
      200,
    );
    expect(await kept()).toBe(false);
  });

  it('accepts only Apple Music links and the catalogue picture paths', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    const id = await userIdOf(a);
    await expect(sql`
      update public.profiles set fav_song_id = 1, fav_song_title = 'x',
        fav_song_url = 'https://example.com/x' where id = ${id}
    `).rejects.toThrow(/profiles_fav_song_url/);
    await expect(sql`
      update public.profiles set fav_film_id = 1, fav_film_title = 'x',
        fav_film_poster_path = ${'abc/m/f1.jpg'} where id = ${id}
    `).rejects.toThrow(/profiles_fav_film_poster_path/);
  });

  // §4.AI: the mood's kinds are only the table's, and only with their favourite.
  it('accepts only the mood kinds, and only with a pick', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    const id = await userIdOf(a);
    expect((await a.from('profiles').select('fav_film_kind')).error?.code).toBe('42501');
    // A profile with no favourite (every new one) and a cleared pick keep no kind.
    expect((await profile(a, { action: 'set-favorite', kind: 'film', clear: true })).status).toBe(
      200,
    );
    await sql`
      update public.profiles set fav_film_id = 1, fav_film_title = 'x', fav_film_kind = 'sc'
      where id = ${id}
    `;
    expect((await profile(a, { action: 'set-favorite', kind: 'film', clear: true })).status).toBe(
      200,
    );
    const [row] = await sql`select fav_film_kind from public.profiles where id = ${id}`;
    expect(row?.fav_film_kind).toBeNull();
    await expect(sql`
      update public.profiles set fav_film_id = 1, fav_film_title = 'x', fav_film_kind = 'po'
      where id = ${id}
    `).rejects.toThrow(/profiles_fav_film_kind/);
    await expect(sql`
      update public.profiles set fav_song_id = null, fav_song_title = null, fav_song_url = null,
        fav_song_kind = 'po'
      where id = ${id}
    `).rejects.toThrow(/profiles_fav_song_kind/);
  });
});

// docs/SPEC_V4.md §4.AI.1: the kimya's facts, the test and the chemistry.
describe('kimya (§4.AI.1)', () => {
  const pick = (id: string, film: string) => sql`
    update public.profiles set
      fav_song_id = 1, fav_song_title = 'Holigan', fav_song_artist = 'Athena',
      fav_song_url = 'https://music.apple.com/tr/song/1', fav_song_kind = 'ro',
      fav_song_year = 2004,
      fav_film_id = 2, fav_film_title = ${film}, fav_film_year = 1990, fav_film_kind = 'sc',
      fav_film_rating = 8.5, fav_film_votes = 13000, fav_film_runtime = 145,
      fav_film_theme = 'loyal'
    where id = ${id}
  `;

  it('keeps the facts, the sides and the pool away from the client', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    for (const column of [
      'fav_film_theme',
      'kimya_traits',
      'kimya_round',
      'kimya_round_open',
      'fav_song_year',
    ]) {
      expect((await a.from('profiles').select(column)).error?.code).toBe('42501');
    }
    expect((await a.from('kimya_questions').select('*')).error?.code).toBe('42501');
  });

  it('gives three questions without their sides, a new three the next time', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    const first = await profile(a, { action: 'kimya-questions' });
    expect(first.status).toBe(200);
    const questions = (first.body as { questions: { id: string; options: string[] }[] }).questions;
    expect(questions).toHaveLength(3);
    for (const q of questions) expect(q.options).toHaveLength(4);
    expect(JSON.stringify(first.body)).not.toMatch(/adventure|mystery|solitude|traits/);
    const second = await profile(a, { action: 'kimya-questions' });
    const again = (second.body as { questions: { id: string }[] }).questions.map((q) => q.id);
    expect(again.some((id) => questions.some((q) => q.id === id))).toBe(false);
  });

  it('keeps only the sides of the round it gave, and refuses any other', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    const id = await userIdOf(a);
    const given = await profile(a, { action: 'kimya-questions' });
    const ids = (given.body as { questions: { id: string }[] }).questions.map((q) => q.id);
    const [otherRow] = await sql<{ id: string }[]>`
        select id from public.kimya_questions where id <> all (${ids}) limit 1
      `;
    const other = otherRow?.id ?? '';
    expect(
      await profile(a, {
        action: 'kimya-answer',
        answers: [ids[0], ids[1], other].map((q) => ({ id: q, option: 0 })),
      }),
    ).toEqual({ status: 409, body: errorBody('round_mismatch') });
    expect(
      await profile(a, {
        action: 'kimya-answer',
        answers: ids.map((q) => ({ id: q, option: 2 })),
      }),
    ).toEqual({ status: 200, body: { ok: true } });
    // A round is answered once: trying another option on it needs a new round.
    expect(
      await profile(a, {
        action: 'kimya-answer',
        answers: ids.map((q) => ({ id: q, option: 0 })),
      }),
    ).toEqual({ status: 409, body: errorBody('round_mismatch') });
    const [row] = await sql<{ kimya_traits: string[] }[]>`
      select kimya_traits from public.profiles where id = ${id}
    `;
    const expected = await sql<{ side: string }[]>`
      select traits[3] as side from public.kimya_questions where id = any (${ids})
    `;
    expect([...(row?.kimya_traits ?? [])].sort()).toEqual(expected.map((e) => e.side).sort());
  });

  it('shows the kimya where the picks go, the chemistry only to a friend', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    const b = await named(PHONES[1], 'Burak');
    const c = await named(PHONES[2], 'Cem');
    const [ida, idb, idc] = [await userIdOf(a), await userIdOf(b), await userIdOf(c)];
    await pick(ida, 'GoodFellas');
    await pick(idb, 'Heat');
    await pick(idc, 'Seven');
    await sql`update public.profiles set kimya_traits = ${['adventure', 'chaos', 'dream']} where id = ${ida}`;
    const [x, y] = ida < idb ? [ida, idb] : [idb, ida];
    await sql`insert into public.friendships (user_a, user_b, source) values (${x}, ${y}, 'request')`;
    const ref = await publicIdOf(a);

    const own = await get(a, ref);
    expect(own.body).toMatchObject({
      favorites: {
        kimya: {
          tone: 'loyal',
          essence: expect.any(String),
          signature: { film: expect.any(Array), song: expect.any(Array), own: expect.any(Array) },
        },
      },
    });
    expect(own.body).not.toHaveProperty('chemistry');

    const friend = await get(b, ref);
    expect(friend.status).toBe(200);
    expect((friend.body as ProfileView).chemistry).toBeGreaterThanOrEqual(35);
    expect((friend.body as ProfileView).chemistry).toBeLessThanOrEqual(99);
    // Neither the answers' sides as raw data nor the birth date goes out.
    expect(JSON.stringify(friend.body)).not.toMatch(/birth|kimya_traits|traits/);

    // Not a friend: no chemistry (a stranger does not see the profile at all).
    const stranger = await get(c, ref);
    expect(stranger.body).not.toHaveProperty('chemistry');
  });

  it('takes no facts or sides outside their shapes', async () => {
    const a = await named(PHONES[0], 'Ayşe');
    const id = await userIdOf(a);
    await expect(sql`
      update public.profiles set fav_film_theme = 'crimson' where id = ${id}
    `).rejects.toThrow(/profiles_fav_film_theme/);
    await pick(id, 'Film');
    await expect(sql`
      update public.profiles set fav_film_theme = 'sunny' where id = ${id}
    `).rejects.toThrow(/profiles_fav_film_theme/);
    await expect(sql`
      update public.profiles set kimya_traits = ${['adventure', 'gender']} where id = ${id}
    `).rejects.toThrow(/profiles_kimya_traits/);
  });
});
