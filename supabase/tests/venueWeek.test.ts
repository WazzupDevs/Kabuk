// Mekanın haftası (deneme özelliği `venue_week`, 20270113090000_venue_week.sql): a venue's most
// played games of the last 7 days as counts; a game played fewer than twice there is left out.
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

describe('venue_week_games', () => {
  it('counts each game of a room once and leaves out a game played once', async () => {
    const a = await onboarded(PHONES[0]);
    await checkInAt(a, venue, V);
    const res = await invoke(a, 'rooms', { action: 'create' });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const roomId = (res.body as { roomId: string }).roomId;
    const userId = await userIdOf(a);
    // Two Signum games (two players' rows each share the moment) and one Kinshi game.
    for (const hoursAgo of [1, 2]) {
      const at = new Date(Date.now() - hoursAgo * 3_600_000).toISOString();
      for (let i = 0; i < 2; i += 1) {
        await sql`
          insert into public.game_results (user_id, room_id, concept, mode, completed_at)
          values (${userId}, ${roomId}, 'signum', 'signum', ${at})`;
      }
    }
    await sql`
      insert into public.game_results (user_id, room_id, concept, mode)
      values (${userId}, ${roomId}, 'tabu', 'voice')`;
    // Older than a week: not counted.
    await sql`
      insert into public.game_results (user_id, room_id, concept, mode, completed_at)
      values (${userId}, ${roomId}, 'tabu', 'voice', now() - interval '8 days')`;

    const { data, error } = await a.rpc('venue_week_games', { target_venue_id: venue[V] ?? '' });
    expect(error).toBeNull();
    expect(data).toEqual([{ concept: 'signum', plays: 2 }]);
  });
});
