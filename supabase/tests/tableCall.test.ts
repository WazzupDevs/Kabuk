// "Oyuncu aranıyor" (docs/SPEC_V4.md §4.AG): the owner of a table in the lobby calls for players;
// the venue chat's newest page carries the call, unnamed, to the readers whose lobby shows the
// table, and the call says only the lobby's game tag.
import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { TABLE_CALL } from '../functions/_shared/pure/tableCall.ts';
import { deleteFixtureVenues, insertFixtureVenues } from './fixtures/venues.ts';
import { checkInAt, onboarded, PHONES } from './helpers.ts';
import { type Client, dbUrl, deleteUserByPhone, invoke, sql, userIdOf } from './local.ts';

let venue: Record<string, string> = {};
const V = 'at-anchor';

beforeAll(async () => {
  await deleteFixtureVenues(sql);
  venue = await insertFixtureVenues(sql);
});

afterEach(async () => {
  for (const phone of PHONES) await deleteUserByPhone(phone);
});

afterAll(async () => {
  await deleteFixtureVenues(sql);
  await sql.end();
});

const rooms = (client: Client, body: Record<string, unknown>) => invoke(client, 'rooms', body);

function codeOf(res: { body: unknown }): string | undefined {
  return (res.body as { error?: { code?: string } }).error?.code;
}

async function createRoom(client: Client, body: Record<string, unknown> = {}): Promise<string> {
  const res = await rooms(client, { action: 'create', ...body });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as { roomId: string }).roomId;
}

async function callsOf(client: Client, key = V) {
  const res = await invoke(client, 'venue-chat', { action: 'page', venueId: venue[key] ?? '' });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as { calls: { roomId: string; gameTag: string | null }[] }).calls;
}

async function people(): Promise<[Client, Client, Client]> {
  const clients = await Promise.all(PHONES.map((p) => onboarded(p)));
  return clients as [Client, Client, Client];
}

describe('rooms/call', () => {
  it('shows the call, with the lobby tag only, to the others at the venue', async () => {
    const [owner, other] = await people();
    await checkInAt(owner, venue, V);
    await checkInAt(other, venue, V);
    const roomId = await createRoom(owner, { intent: 'game', gameTag: 'tabu' });
    const res = await rooms(owner, { action: 'call', roomId, calling: true });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect((res.body as { callEndsAt: string | null }).callEndsAt).toEqual(expect.any(String));
    const calls = await callsOf(other);
    expect(calls).toEqual([
      { roomId, gameTag: 'tabu', calledAt: expect.any(String), endsAt: expect.any(String) },
    ]);
    // Not to the owner's own table, nor to another venue.
    expect(await callsOf(owner)).toEqual([]);
    // The same call again changes nothing.
    expect((await rooms(owner, { action: 'call', roomId, calling: true })).status).toBe(200);
    expect(await callsOf(other)).toHaveLength(1);
  });

  it('shows nothing at another venue', async () => {
    const [owner, , elsewhere] = await people();
    await checkInAt(owner, venue, V);
    await checkInAt(elsewhere, venue, 'near');
    const roomId = await createRoom(owner);
    expect((await rooms(owner, { action: 'call', roomId, calling: true })).status).toBe(200);
    expect(await callsOf(elsewhere, 'near')).toEqual([]);
  });

  it('ends the call, and calls again only after the cooldown', async () => {
    const [owner, other] = await people();
    await checkInAt(owner, venue, V);
    await checkInAt(other, venue, V);
    const roomId = await createRoom(owner);
    expect((await rooms(owner, { action: 'call', roomId, calling: true })).status).toBe(200);
    const ended = await rooms(owner, { action: 'call', roomId, calling: false });
    expect(ended.body).toEqual({ callEndsAt: null });
    expect(await callsOf(other)).toEqual([]);
    expect(codeOf(await rooms(owner, { action: 'call', roomId, calling: true }))).toBe(
      'rate_limited',
    );
    await sql`
      update public.rooms
      set call_at = now() - make_interval(secs => ${TABLE_CALL.cooldownSeconds + 1})
      where id = ${roomId}
    `;
    expect((await rooms(owner, { action: 'call', roomId, calling: true })).status).toBe(200);
    expect(await callsOf(other)).toHaveLength(1);
  });

  it('drops the call once its time runs out or the table leaves the lobby', async () => {
    const [owner, other] = await people();
    await checkInAt(owner, venue, V);
    await checkInAt(other, venue, V);
    const roomId = await createRoom(owner);
    expect((await rooms(owner, { action: 'call', roomId, calling: true })).status).toBe(200);
    expect((await rooms(owner, { action: 'set-visibility', roomId, open: false })).status).toBe(
      200,
    );
    expect(await callsOf(other)).toEqual([]);
    expect((await rooms(owner, { action: 'set-visibility', roomId, open: true })).status).toBe(200);
    await sql`update public.rooms set call_ends_at = now() where id = ${roomId}`;
    expect(await callsOf(other)).toEqual([]);
  });

  // As the lobby (rule 5): a declined or run-out request hides the table and its call alike.
  it('shows no call to a requester whose request ended', async () => {
    const [owner, other] = await people();
    await checkInAt(owner, venue, V);
    await checkInAt(other, venue, V);
    const roomId = await createRoom(owner);
    expect((await rooms(owner, { action: 'call', roomId, calling: true })).status).toBe(200);
    expect((await rooms(other, { action: 'request-join', roomId })).status).toBe(200);
    await sql`
      update public.join_requests set expires_at = now() - interval '1 second'
      where room_id = ${roomId}
    `;
    expect(await callsOf(other)).toEqual([]);
  });

  it('lets only the owner of a table in the lobby call', async () => {
    const [owner, other] = await people();
    await checkInAt(owner, venue, V);
    await checkInAt(other, venue, V);
    const hidden = await createRoom(owner, { open: false });
    expect(codeOf(await rooms(owner, { action: 'call', roomId: hidden, calling: true }))).toBe(
      'room_not_available',
    );
    expect(codeOf(await rooms(other, { action: 'call', roomId: hidden, calling: true }))).toBe(
      'not_owner',
    );
  });

  // Rule 10: the call locks only the table's row; a check-in held elsewhere does not stop it.
  it('locks the table only, never the check-in (locks)', async () => {
    const [owner] = await people();
    const { sessionId } = await checkInAt(owner, venue, V);
    const roomId = await createRoom(owner);
    const userId = await userIdOf(owner);
    const holding = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      await holding.begin(async (tx) => {
        await tx`select id from public.table_sessions where id = ${sessionId} for no key update`;
        await sql`set lock_timeout = '2s'`;
        try {
          const [row] = await sql<{ ends: Date | null }[]>`
            select (public.rooms_call(${userId}, ${roomId}, true, 60, 60)).call_ends_at as ends`;
          expect(row?.ends).not.toBeNull();
        } finally {
          await sql`set lock_timeout = 0`;
        }
      });
    } finally {
      await holding.end();
    }
  });
});
