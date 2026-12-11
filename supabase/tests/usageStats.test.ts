// The owner's usage numbers (pnpm admin:usage, docs/decisions/kullanim-rakamlari.md): counts only,
// test bots left out, closed to the phones' roles.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { deleteFixtureVenues, insertFixtureVenues } from './fixtures/venues.ts';
import { checkInAt, onboarded, PHONES } from './helpers.ts';
import { admin, deleteUserByPhone, sql, userIdOf } from './local.ts';

type Counts = {
  new_accounts: number;
  active: number;
  checkins: number;
  checkin_people: number;
  tables: number;
  games: number;
};
type Stats = {
  accounts: number;
  windows: Record<'day' | 'week' | 'month', Counts>;
  weeks: (Counts & { week: string })[];
  venues: { name: string; checkins: number; people: number }[];
};

let venue: Record<string, string> = {};
const V = 'at-anchor';

beforeAll(async () => {
  await deleteFixtureVenues(sql);
  venue = await insertFixtureVenues(sql);
});

afterEach(async () => {
  await sql`delete from private.test_bots`;
  for (const phone of PHONES) await deleteUserByPhone(phone);
});

afterAll(async () => {
  await deleteFixtureVenues(sql);
  await sql.end();
});

async function stats(): Promise<Stats> {
  const { data, error } = await admin.rpc('admin_usage_stats', { weeks: 2, venue_limit: 50 });
  expect(error).toBeNull();
  return data as unknown as Stats;
}

describe('admin_usage_stats', () => {
  it('is closed to anon and authenticated', async () => {
    const [row] = await sql<{ anon: boolean; authed: boolean; service: boolean }[]>`
      select
        has_function_privilege('anon', 'public.admin_usage_stats(text, integer, integer)', 'execute') as anon,
        has_function_privilege('authenticated', 'public.admin_usage_stats(text, integer, integer)', 'execute') as authed,
        has_function_privilege('service_role', 'public.admin_usage_stats(text, integer, integer)', 'execute') as service`;
    expect(row).toEqual({ anon: false, authed: false, service: true });
  });

  it('counts a new account and its check-in, and leaves test bots out', async () => {
    const before = await stats();
    const person = await onboarded(PHONES[0]);
    await checkInAt(person, venue, V);
    const bot = await onboarded(PHONES[1]);
    await checkInAt(bot, venue, V);
    const botId = await userIdOf(bot);
    await sql`insert into private.test_bots (user_id, owner_user_id) values (${botId}, ${await userIdOf(person)})`;

    const after = await stats();
    expect(after.accounts - before.accounts).toBe(1);
    for (const w of ['day', 'week', 'month'] as const) {
      expect(after.windows[w].new_accounts - before.windows[w].new_accounts).toBe(1);
      expect(after.windows[w].active - before.windows[w].active).toBe(1);
      expect(after.windows[w].checkins - before.windows[w].checkins).toBe(1);
      expect(after.windows[w].checkin_people - before.windows[w].checkin_people).toBe(1);
    }
    expect(after.weeks).toHaveLength(2);
    const thisWeek = (s: Stats) => s.weeks[s.weeks.length - 1]?.checkins ?? 0;
    expect(thisWeek(after) - thisWeek(before)).toBe(1);

    const [fixture] = await sql<
      { name: string }[]
    >`select name from public.venues where id = ${venue[V] ?? ''}`;
    const row = (s: Stats) => s.venues.find((v) => v.name === fixture?.name);
    expect((row(after)?.checkins ?? 0) - (row(before)?.checkins ?? 0)).toBe(1);

    // Counts only: no account id comes out.
    const text = JSON.stringify(after);
    expect(text).not.toContain(await userIdOf(person));
    expect(text).not.toContain(botId);
  });
});
