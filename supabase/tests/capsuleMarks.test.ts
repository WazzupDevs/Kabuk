// Kanki izleri (deneme özelliği `capsule_marks`, 20270114090000_capsule_marks.sql): one kind word
// on one's own history row, silent whatever happens; the receiver sees only totals of the days
// before today, never who left one.
import { randomUUID } from 'node:crypto';

import { afterEach, describe, expect, it } from 'vitest';

import { onboarded, PHONES } from './helpers.ts';
import { deleteUserByPhone, invoke, sql, userIdOf } from './local.ts';

afterEach(async () => {
  for (const phone of PHONES) await deleteUserByPhone(phone);
});

async function people() {
  const a = await onboarded(PHONES[0]);
  const b = await onboarded(PHONES[1]);
  const c = await onboarded(PHONES[2]);
  return {
    a: { client: a, userId: await userIdOf(a) },
    b: { client: b, userId: await userIdOf(b) },
    c: { client: c, userId: await userIdOf(c) },
  };
}

// A's record of a seat shared with B, as a table's end writes it.
async function record(owner: string, other: string): Promise<string> {
  const [row] = await sql<{ id: string }[]>`
    insert into public.play_history
      (encounter_id, user_id, other_user_id, concept, mode, own_alias, other_alias,
       other_headcount, available_at)
    values
      (${randomUUID()}, ${owner}, ${other}, 'tabu', 'voice', 'A', 'B', 1,
       now() - interval '1 minute')
    returning id`;
  return row?.id ?? '';
}

describe('capsule marks', () => {
  it('keeps one word per record, shows totals from the next day, and answers the same', async () => {
    const { a, b, c } = await people();
    const own = await record(a.userId, b.userId);

    const first = await invoke(a.client, 'friends', {
      action: 'mark',
      historyId: own,
      mark: 'fair',
    });
    expect(first.status, JSON.stringify(first.body)).toBe(200);
    expect(first.body).toEqual({ ok: true });
    // A second word on the same record is ignored; so is someone else's record.
    const again = await invoke(a.client, 'friends', {
      action: 'mark',
      historyId: own,
      mark: 'funny',
    });
    expect(again.body).toEqual({ ok: true });
    const notOwn = await invoke(c.client, 'friends', {
      action: 'mark',
      historyId: own,
      mark: 'bluff',
    });
    expect(notOwn.body).toEqual({ ok: true });
    const rows = await sql`select mark, giver_user_id from public.capsule_marks`;
    expect(rows).toEqual([{ mark: 'fair', giver_user_id: a.userId }]);

    // Today's mark does not show yet.
    const today = await invoke(b.client, 'friends', { action: 'marks' });
    expect(today.body).toEqual({ marks: [] });
    await sql`update public.capsule_marks set created_at = now() - interval '2 days'`;
    const later = await invoke(b.client, 'friends', { action: 'marks' });
    expect(later.body).toEqual({ marks: [{ mark: 'fair', total: 1 }] });
  });

  it('is closed to the app', async () => {
    const { a } = await people();
    const read = await a.client.from('capsule_marks').select('*');
    expect(read.data ?? []).toEqual([]);
    const call = await a.client.rpc('capsule_marks_of', { target_user_id: a.userId });
    expect(call.error).not.toBeNull();
  });
});
