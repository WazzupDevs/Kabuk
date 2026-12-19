// In-app moderation (docs/SPEC_V4.md §4.AF): only accounts in public.moderators act; a hide closes
// the reports on the row and logs; a ban keeps the number and deletes the account; nothing that
// goes to the moderator's phone carries an account, profile or check-in id.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import type {
  ModerationQueueResponse,
  ModerationShowResponse,
} from '../functions/_shared/pure/api/moderation.ts';
import type { PushFetchResponse } from '../functions/_shared/pure/api/push.ts';
import type { VenueFeedPageResponse } from '../functions/_shared/pure/api/venueFeed.ts';
import { deleteFixtureVenues, insertFixtureVenues } from './fixtures/venues.ts';
import { checkInAt, errorBody, onboarded, PHONES, setTestPhoto } from './helpers.ts';
import { type Client, deleteUserByPhone, invoke, sql, userIdOf } from './local.ts';
import { waitUntil } from './refusal.ts';

let venue: Record<string, string> = {};
const V = 'at-anchor';
const OK = { status: 200, body: { ok: true } };
const FORBIDDEN = { status: 403, body: errorBody('forbidden') };

beforeAll(async () => {
  // The queue is every open report: start without other files' reports.
  await sql`truncate public.reports`;
  await deleteFixtureVenues(sql);
  venue = await insertFixtureVenues(sql);
});

afterEach(async () => {
  for (const phone of PHONES) await deleteUserByPhone(phone);
  await sql`truncate public.banned_phones`;
  await sql`truncate public.reports`;
  await sql`delete from public.moderation_actions`;
  await sql`delete from public.push_marks where group_key like 'report:%'`;
});

afterAll(async () => {
  await deleteFixtureVenues(sql);
  await sql.end();
});

// Ayşe moderates; Burak and Cem are people at the venue, with a photo.
async function people() {
  const [mod, b, c] = (await Promise.all([
    onboarded(PHONES[0], { displayName: 'Ayşe' }),
    onboarded(PHONES[1], { displayName: 'Burak' }),
    onboarded(PHONES[2], { displayName: 'Cem' }),
  ])) as [Client, Client, Client];
  for (const client of [mod, b, c]) {
    await setTestPhoto(client);
    await checkInAt(client, venue, V);
  }
  await sql`insert into public.moderators (user_id) values (${await userIdOf(mod)})`;
  return { mod, b, c };
}

const moderation = (client: Client, body: Record<string, unknown>) =>
  invoke(client, 'moderation', body);

async function post(client: Client, body: string): Promise<string> {
  await sql`update public.venue_post_rate set last_sent_at = '-infinity', count = 0`;
  const res = await invoke(client, 'venue-feed', { action: 'post', venueId: venue[V], body });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as { postId: string }).postId;
}

async function page(client: Client) {
  const res = await invoke(client, 'venue-feed', { action: 'page', venueId: venue[V] });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as VenueFeedPageResponse).posts.map((p) => p.id);
}

async function queue(client: Client) {
  const res = await moderation(client, { action: 'queue' });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return (res.body as ModerationQueueResponse).reports;
}

// A report about an account, written as the report functions write one; with a kept photo copy
// when photo is set.
async function reportAbout(reporter: Client, reported: Client, photo = false) {
  const copy = photo ? '\\xffd8ffd9' : null;
  const [row] = await sql<{ id: string }[]>`
    insert into public.reports (reporter_id, reported_user_id, reason, target_type,
      messages_snapshot, photo_copy)
    values (${await userIdOf(reporter)}, ${await userIdOf(reported)}, 'harassment', 'profile',
      '[]'::jsonb, ${copy}::bytea)
    returning id`;
  if (!row) throw new Error('no report');
  return row.id;
}

describe('moderation: who may act', () => {
  it('answers me for anyone and refuses every other action to a non-moderator', async () => {
    const { mod, b } = await people();
    expect(await moderation(b, { action: 'me' })).toEqual({
      status: 200,
      body: { moderator: false },
    });
    expect(await moderation(mod, { action: 'me' })).toEqual({
      status: 200,
      body: { moderator: true },
    });
    const report = await reportAbout(mod, b);
    expect(await moderation(b, { action: 'queue' })).toEqual(FORBIDDEN);
    expect(await moderation(b, { action: 'show', reportId: report })).toEqual(FORBIDDEN);
    expect(await moderation(b, { action: 'dismiss', reportId: report })).toEqual(FORBIDDEN);
    expect(await moderation(b, { action: 'ban', reportId: report })).toEqual(FORBIDDEN);
    expect(await moderation(b, { action: 'hide', target: 'venue_post', id: report })).toEqual(
      FORBIDDEN,
    );
    expect(await sql`select 1 from public.moderation_actions`).toHaveLength(0);
  });
});

describe('moderation: the queue', () => {
  it('lists open reports without any account, profile or check-in id', async () => {
    const { mod, b, c } = await people();
    const id = await post(b, 'Kaba bir gönderi');
    expect(
      await invoke(c, 'venue-feed', { action: 'report', postId: id, reason: 'harassment' }),
    ).toEqual(OK);
    const reports = await queue(mod);
    expect(reports).toEqual([
      expect.objectContaining({
        targetType: 'venue_post',
        reason: 'harassment',
        canHide: true,
        canRemovePhoto: false,
        canBan: true,
      }),
    ]);
    const text = JSON.stringify(reports);
    expect(text).toContain('Kaba bir gönderi');
    const [ids] = await sql<{ b: string; c: string; pb: string; pc: string }[]>`
      select
        (select id::text from auth.users where id = ${await userIdOf(b)}) as b,
        (select id::text from auth.users where id = ${await userIdOf(c)}) as c,
        (select public_id::text from public.profiles where id = ${await userIdOf(b)}) as pb,
        (select public_id::text from public.profiles where id = ${await userIdOf(c)}) as pc`;
    const sessions = await sql<{ id: string }[]>`
      select id::text from public.table_sessions
      where user_id in (${await userIdOf(b)}, ${await userIdOf(c)})`;
    if (!ids) throw new Error('no ids');
    for (const secret of [ids.b, ids.c, ids.pb, ids.pc, ...sessions.map((s) => s.id)]) {
      expect(text).not.toContain(secret);
    }

    const reportId = reports[0]?.reportId;
    const shown = await moderation(mod, { action: 'show', reportId });
    expect(shown.status).toBe(200);
    expect((shown.body as ModerationShowResponse).report.reportId).toBe(reportId);
  });
});

describe('moderation: hiding', () => {
  it('hides a reported post for everyone but its author, closes the report and logs it', async () => {
    const { mod, b, c } = await people();
    const id = await post(b, 'Kaba bir gönderi');
    await invoke(c, 'venue-feed', { action: 'report', postId: id, reason: 'harassment' });
    const reportId = (await queue(mod))[0]?.reportId;

    expect(
      await moderation(mod, {
        action: 'hide',
        target: 'venue_post',
        id,
        reportId,
        note: 'hakaret',
      }),
    ).toEqual(OK);
    expect(await page(c)).not.toContain(id);
    expect(await page(b)).toContain(id);
    expect(await queue(mod)).toEqual([]);
    expect(
      await sql`select action, target_type, target_id, report_id, note, moderator_id
        from public.moderation_actions`,
    ).toEqual([
      {
        action: 'hide',
        target_type: 'venue_post',
        target_id: id,
        report_id: reportId,
        note: 'hakaret',
        moderator_id: await userIdOf(mod),
      },
    ]);
    // Again: nothing more to hide, the same answer, no second log row.
    expect(await moderation(mod, { action: 'hide', target: 'venue_post', id })).toEqual(OK);
    expect(await sql`select 1 from public.moderation_actions`).toHaveLength(1);
  });

  it('refuses a report that is not about the hidden row', async () => {
    const { mod, b, c } = await people();
    const id = await post(b, 'Selam');
    const other = await reportAbout(c, b);
    expect(
      await moderation(mod, { action: 'hide', target: 'venue_post', id, reportId: other }),
    ).toEqual({ status: 400, body: errorBody('bad_request') });
    expect(await page(c)).toContain(id);
    expect(await sql`select status from public.reports where id = ${other}`).toEqual([
      { status: 'open' },
    ]);
  });

  it('hides from the queue by the report alone; a report about no post is not_found', async () => {
    const { mod, b, c } = await people();
    const id = await post(b, 'Kaba bir gönderi');
    await invoke(c, 'venue-feed', { action: 'report', postId: id, reason: 'harassment' });
    const reportId = (await queue(mod))[0]?.reportId;

    expect(await moderation(mod, { action: 'hide-report', reportId })).toEqual(OK);
    expect(await page(c)).not.toContain(id);
    expect(await page(b)).toContain(id);
    expect(await queue(mod)).toEqual([]);
    expect(await sql`select action, target_id, report_id from public.moderation_actions`).toEqual([
      { action: 'hide', target_id: id, report_id: reportId },
    ]);

    const other = await reportAbout(c, b);
    expect(await moderation(mod, { action: 'hide-report', reportId: other })).toEqual({
      status: 404,
      body: errorBody('not_found'),
    });
    expect(await moderation(b, { action: 'hide-report', reportId: other })).toEqual(FORBIDDEN);
  });

  it('hides a post the moderator sees, without a report', async () => {
    const { mod, b, c } = await people();
    const id = await post(b, 'Selam');
    expect(await moderation(mod, { action: 'hide', target: 'venue_post', id })).toEqual(OK);
    expect(await page(c)).not.toContain(id);
    expect(await sql`select report_id from public.moderation_actions`).toEqual([
      { report_id: null },
    ]);
  });
});

describe('moderation: acting on an account', () => {
  it('dismisses a report: closed, logged, nothing else', async () => {
    const { mod, b, c } = await people();
    const report = await reportAbout(c, b);
    expect(await moderation(mod, { action: 'dismiss', reportId: report })).toEqual(OK);
    expect(await sql`select status from public.reports where id = ${report}`).toEqual([
      { status: 'reviewed' },
    ]);
    expect(await sql`select action from public.moderation_actions`).toEqual([
      { action: 'dismiss' },
    ]);
    expect(await sql`select 1 from auth.users where id = ${await userIdOf(b)}`).toHaveLength(1);
  });

  it("removes the reported account's photo, only from a report that kept it", async () => {
    const { mod, b, c } = await people();
    const without = await reportAbout(c, b);
    expect(await moderation(mod, { action: 'remove-photo', reportId: without })).toEqual({
      status: 404,
      body: errorBody('not_found'),
    });
    const report = await reportAbout(c, b, true);
    expect((await queue(mod)).find((r) => r.reportId === report)).toMatchObject({
      hasPhoto: true,
      canRemovePhoto: true,
    });
    expect(await moderation(mod, { action: 'remove-photo', reportId: report })).toEqual(OK);
    expect(await sql`select status from public.reports where id = ${report}`).toEqual([
      { status: 'reviewed' },
    ]);
    expect(
      await sql`select photo_path from public.profiles where id = ${await userIdOf(b)}`,
    ).toEqual([{ photo_path: null }]);
  });

  it('bans the reported account: the number is kept, the account goes, the log stays', async () => {
    const { mod, b, c } = await people();
    const bId = await userIdOf(b);
    const report = await reportAbout(c, b);
    expect(await moderation(mod, { action: 'ban', reportId: report, note: 'tehdit' })).toEqual(OK);
    expect(await sql`select 1 from auth.users where id = ${bId}`).toHaveLength(0);
    expect(await sql`select 1 from public.banned_phones`).toHaveLength(1);
    expect(await sql`select action, note from public.moderation_actions`).toEqual([
      { action: 'ban', note: 'tehdit' },
    ]);
    // The account is gone: the report cannot ban again.
    expect(await moderation(mod, { action: 'ban', reportId: report })).toEqual({
      status: 404,
      body: errorBody('not_found'),
    });
  });

  it('refuses to ban a moderator from the app', async () => {
    const { mod, c } = await people();
    const report = await reportAbout(c, mod);
    expect(await moderation(mod, { action: 'ban', reportId: report })).toEqual(FORBIDDEN);
    expect(await sql`select 1 from auth.users where id = ${await userIdOf(mod)}`).toHaveLength(1);
    expect(await sql`select 1 from public.moderation_actions`).toHaveLength(0);
  });
});

// A new report's notification (docs/SPEC_V4.md §4.AF, §4.AB): to every moderator with a format-2
// phone but the reporter, once per report, carrying only how many reports are open.
describe('moderation: a new report notifies the moderators', () => {
  async function registerPush(client: Client, n: number): Promise<string> {
    const res = await invoke(client, 'account', {
      action: 'register-push',
      token: `ExponentPushToken[moderation-${n}]`,
      format: 2,
    });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return (res.body as { deviceKey: string }).deviceKey;
  }

  async function outboxOf(client: Client) {
    return sql<{ kind: string; group_key: string; content: Record<string, unknown> }[]>`
      select kind, group_key, content from public.push_outbox
      where user_id = ${await userIdOf(client)} order by created_at`;
  }

  // Nothing came: a notification goes right after the response, well within this.
  const settle = () => new Promise((resolve) => setTimeout(resolve, 1500));

  async function waitForOutbox(client: Client): Promise<void> {
    const came = await waitUntil(async () => (await outboxOf(client)).length > 0, 10_000, 100);
    expect(came, 'push_outbox row').toBe(true);
  }

  const report = (client: Client, postId: string) =>
    invoke(client, 'venue-feed', { action: 'report', postId, reason: 'spam' });

  it('tells a moderator how many reports are open, and nothing else', async () => {
    const { mod, b, c } = await people();
    const key = await registerPush(mod, 0);
    await registerPush(c, 2);
    const postId = await post(b, 'Satılık hesap, DM at');
    expect(await report(c, postId)).toEqual(OK);
    await waitForOutbox(mod);
    const [row] = await outboxOf(mod);
    expect(row?.kind).toBe('sikayet');
    expect(row?.group_key).toBe('moderation');
    expect(row?.content).toMatchObject({
      title: 'Yeni şikayet',
      body: 'Kuyrukta 1 açık şikayet var',
      person: null,
      ref: null,
      open: 'moderation',
    });
    const text = JSON.stringify(row?.content);
    for (const id of [await userIdOf(b), await userIdOf(c), postId]) {
      expect(text).not.toContain(id);
    }
    expect(text).not.toContain('Satılık');
    expect(text).not.toContain('Burak');
    // Not to the reporter, who is no moderator.
    expect(await outboxOf(c)).toEqual([]);

    const res = await invoke(mod, 'push', { action: 'fetch', deviceKey: key });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const items = (res.body as PushFetchResponse).items;
    expect(items.map((i) => i.kind)).toEqual(['sikayet']);
    expect(items[0]?.channel).toBe('moderation');
  });

  it('tells once per report: the same report again tells nobody', async () => {
    const { mod, b, c } = await people();
    await registerPush(mod, 0);
    const postId = await post(b, 'Bir gönderi');
    expect(await report(c, postId)).toEqual(OK);
    await waitForOutbox(mod);
    await sql`delete from public.push_outbox`;
    expect(await report(c, postId)).toEqual(OK);
    await settle();
    expect(await outboxOf(mod)).toEqual([]);
  });

  it('does not tell a moderator about the own report', async () => {
    const { mod, b } = await people();
    await registerPush(mod, 0);
    const postId = await post(b, 'Bir gönderi');
    expect(await report(mod, postId)).toEqual(OK);
    await settle();
    expect(await outboxOf(mod)).toEqual([]);
  });

  it('drops the waiting card when the queue is read, and gives none to a former moderator', async () => {
    const { mod, b, c } = await people();
    const key = await registerPush(mod, 0);
    const first = await post(b, 'Bir gönderi');
    expect(await report(c, first)).toEqual(OK);
    await waitForOutbox(mod);
    await queue(mod);
    const dropped = await waitUntil(async () => (await outboxOf(mod)).length === 0, 10_000, 100);
    expect(dropped, 'outbox emptied').toBe(true);

    const second = await post(b, 'Bir gönderi daha');
    expect(await report(c, second)).toEqual(OK);
    await waitForOutbox(mod);
    await sql`delete from public.moderators where user_id = ${await userIdOf(mod)}`;
    const res = await invoke(mod, 'push', { action: 'fetch', deviceKey: key });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect((res.body as PushFetchResponse).items).toEqual([]);
  });
});
