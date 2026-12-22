// Mekanın kankisi (deneme özelliği `venue_buddy`, 20270119090000_venue_buddy.sql): one yes or no on
// whether the venue has been playing, only for a person checked in there.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { deleteFixtureVenues, insertFixtureVenues } from './fixtures/venues.ts';
import { checkInAt, onboarded, PHONES } from './helpers.ts';
import { deleteUserByPhone, invoke, sql, userIdOf } from './local.ts';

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

describe('venue_buddy_lively', () => {
  it('is true from two games on, and only for a person checked in there', async () => {
    const a = await onboarded(PHONES[0]);
    const outsider = await onboarded(PHONES[1]);
    await checkInAt(a, venue, V);
    const res = await invoke(a, 'rooms', { action: 'create' });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const roomId = (res.body as { roomId: string }).roomId;
    const userId = await userIdOf(a);
    const other = await userIdOf(outsider);
    const lively = async (who: typeof a) => {
      const { data, error } = await who.rpc('venue_buddy_lively', {
        target_venue_id: venue[V] ?? '',
      });
      expect(error).toBeNull();
      return data;
    };
    // One game is one game however many players' rows it has.
    const played = (minutesAgo: number) => sql`
      insert into public.game_results (user_id, room_id, concept, mode, completed_at)
      select u, ${roomId}, 'signum', 'signum', now() - make_interval(mins => ${minutesAgo})
      from unnest(${[userId, other]}::uuid[]) u`;

    await played(20);
    expect(await lively(a)).toBe(false);
    // Over an hour ago: not counted.
    await played(90);
    expect(await lively(a)).toBe(false);
    // Just ended: not said before the ten minutes are full.
    await sql`
      insert into public.game_results (user_id, room_id, concept, mode, completed_at)
      values (${userId}, ${roomId}, 'signum', 'signum', now() + interval '5 minutes')`;
    expect(await lively(a)).toBe(false);
    await played(30);
    expect(await lively(a)).toBe(true);
    expect(await lively(outsider)).toBe(false);
    // Removed from that table: its games are not told either.
    await sql`update public.room_members set left_at = now(), removed_at = now()
      where room_id = ${roomId}`;
    expect(await lively(a)).toBe(false);
  });
});
