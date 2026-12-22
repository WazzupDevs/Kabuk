// Zaman kapsülü (deneme özelliği `time_capsule`, docs/SPEC_V4.md §4.AK): a capsule waits for those
// who check in after its writer left; nobody learns who wrote it or an answer, its writer included;
// a block made from it is the nameless identity's own.
import { randomUUID } from 'node:crypto';

import postgres from 'postgres';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import type {
  VenueCapsuleAnswersResponse,
  VenueCapsuleMineResponse,
  VenueCapsuleWaitingResponse,
} from '../functions/_shared/pure/api/venueCapsule.ts';
import { TIME_CAPSULE } from '../functions/_shared/pure/timeCapsule.ts';
import { deleteFixtureVenues, insertFixtureVenues } from './fixtures/venues.ts';
import {
  checkInAt,
  errorBody,
  onboarded,
  PHONES,
  setTestPhoto,
  venueChatIdentity,
  waitUntilBlocked,
} from './helpers.ts';
import { type Client, dbUrl, deleteUserByPhone, invoke, sql, userIdOf } from './local.ts';

let venue: Record<string, string> = {};
const V = 'at-anchor';
const OK = { status: 200, body: { ok: true } };
const NOT_FOUND = { status: 404, body: errorBody('not_found') };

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

async function people(): Promise<{ a: Client; b: Client; c: Client }> {
  const [a, b, c] = (await Promise.all([
    onboarded(PHONES[0], { displayName: 'Ayşe' }),
    onboarded(PHONES[1], { displayName: 'Burak' }),
    onboarded(PHONES[2], { displayName: 'Cem' }),
  ])) as [Client, Client, Client];
  return { a, b, c };
}

const call = (client: Client, body: Record<string, unknown>) =>
  invoke(client, 'venue-capsule', body);

async function good<T>(client: Client, body: Record<string, unknown>): Promise<T> {
  const res = await call(client, body);
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body as T;
}

const leaveVenue = (client: Client) => invoke(client, 'checkin', { action: 'leave' });
const waiting = async (client: Client) =>
  (await good<VenueCapsuleWaitingResponse>(client, { action: 'waiting', venueId: venue[V] }))
    .capsule;
const answersOf = async (client: Client, capsuleId: string) =>
  (await good<VenueCapsuleAnswersResponse>(client, { action: 'answers', capsuleId })).answers;
const mine = async (client: Client) =>
  (await good<VenueCapsuleMineResponse>(client, { action: 'mine' })).capsules;

async function leaveCapsule(client: Client, body: string, kind = 'confession'): Promise<string> {
  const res = await good<{ capsuleId: string }>(client, {
    action: 'leave',
    venueId: venue[V],
    kind,
    body,
    clientId: randomUUID(),
  });
  return res.capsuleId;
}

// A leaves a capsule and goes; B comes, opens and answers it.
async function answered() {
  const { a, b, c } = await people();
  await checkInAt(a, venue, V);
  const id = await leaveCapsule(a, 'Kurabiyeyi ben yedim.');
  await leaveVenue(a);
  await checkInAt(b, venue, V);
  await good(b, { action: 'open', capsuleId: id });
  const { answers } = await good<VenueCapsuleAnswersResponse>(b, {
    action: 'answer',
    capsuleId: id,
    body: 'Biliyordum.',
  });
  return { a, b, c, id, answerId: answers[0]?.id ?? '' };
}

describe('time capsules: leaving and opening', () => {
  it('waits for those who come after its writer left; every step the same when sent twice', async () => {
    const { a, b, c } = await people();
    await checkInAt(a, venue, V);
    await checkInAt(b, venue, V);
    const leave = {
      action: 'leave',
      venueId: venue[V],
      kind: 'confession',
      body: '  Kurabiyeyi   ben yedim. ',
      clientId: randomUUID(),
    };
    const first = await good<{ capsuleId: string }>(a, leave);
    expect(await good(a, leave)).toEqual(first);
    expect(await call(a, { ...leave, body: 'Başka' })).toMatchObject({
      body: errorBody('client_id_reused'),
    });
    const id = first.capsuleId;
    expect(await mine(a)).toEqual([
      expect.objectContaining({ id, sealed: true, answers: 0, fresh: 0, daysAgo: 0 }),
    ]);

    // B was there with A: nothing waits, before and after A goes.
    expect(await waiting(b)).toBeNull();
    await leaveVenue(a);
    expect(await waiting(b)).toBeNull();
    expect(await call(b, { action: 'open', capsuleId: id })).toEqual(NOT_FOUND);

    // C comes after: it waits, sealed, without its words.
    await checkInAt(c, venue, V);
    const sealed = { id, kind: 'confession', daysAgo: 0 };
    expect(await waiting(c)).toEqual(sealed);
    expect(await waiting(c)).toEqual(sealed);
    // No answer before the seal is broken.
    expect(await call(c, { action: 'answer', capsuleId: id, body: 'x' })).toEqual(NOT_FOUND);
    const opened = { capsule: { ...sealed, body: 'Kurabiyeyi ben yedim.' } };
    expect(await good(c, { action: 'open', capsuleId: id })).toEqual(opened);
    expect(await good(c, { action: 'open', capsuleId: id })).toEqual(opened);
    // Opened and closed without an answer, it still waits; its answers stay shut.
    expect(await waiting(c)).toEqual(sealed);
    expect(await answersOf(c, id)).toEqual([]);

    const answer = { action: 'answer', capsuleId: id, body: 'Biliyordum.' };
    const after = await good<VenueCapsuleAnswersResponse>(c, answer);
    expect(after.answers).toEqual([
      { id: expect.any(String) as string, body: 'Biliyordum.', daysAgo: 0, fromMe: true },
    ]);
    expect(await good(c, answer)).toEqual(after);
    expect(await call(c, { ...answer, body: 'Başka' })).toMatchObject({
      body: errorBody('client_id_reused'),
    });
    expect(await waiting(c)).toBeNull();

    // Its writer reads it anywhere, without a check-in, and the "new" goes once read.
    const own = {
      id,
      kind: 'confession',
      body: 'Kurabiyeyi ben yedim.',
      venueName: expect.any(String) as string,
      daysAgo: 0,
      sealed: false,
      answers: 1,
    };
    expect(await mine(a)).toEqual([{ ...own, fresh: 1 }]);
    expect(await mine(a)).toEqual([{ ...own, fresh: 1 }]);
    const read = [{ ...after.answers[0], fromMe: false }];
    expect(await answersOf(a, id)).toEqual(read);
    expect(await answersOf(a, id)).toEqual(read);
    expect(await mine(a)).toEqual([{ ...own, fresh: 0 }]);
  });

  it('needs a live check-in there, and never gives a person their own', async () => {
    const { a, b } = await people();
    expect(await waiting(a)).toBeNull();
    expect(
      await call(a, {
        action: 'leave',
        venueId: venue[V],
        kind: 'question',
        body: 'x',
        clientId: randomUUID(),
      }),
    ).toMatchObject({ body: errorBody('no_active_table') });
    await checkInAt(a, venue, V);
    const id = await leaveCapsule(a, 'Soru?', 'question');
    await leaveVenue(a);
    await checkInAt(a, venue, V);
    expect(await waiting(a)).toBeNull();
    // Another venue has its own.
    await checkInAt(b, venue, 'near');
    expect(await waiting(b)).toBeNull();
    expect(await call(b, { action: 'open', capsuleId: id })).toEqual(NOT_FOUND);
  });

  it('refuses profanity, contact details and long text, and counts the limits', async () => {
    const { a } = await people();
    await checkInAt(a, venue, V);
    const send = (body: string) =>
      call(a, {
        action: 'leave',
        venueId: venue[V],
        kind: 'question',
        body,
        clientId: randomUUID(),
      });
    expect((await send('Ara: 0532 123 45 67')).body).toEqual(errorBody('contact_not_allowed'));
    expect((await send('a'.repeat(201))).body).toEqual(errorBody('message_invalid'));
    const [term] = await sql`select term from public.profanity_terms where whole_word limit 1`;
    expect((await send(`bu ${String(term?.term)} yazı`)).body).toEqual(
      errorBody('profanity_rejected'),
    );
    for (let i = 0; i < TIME_CAPSULE.maxDaily; i++) await leaveCapsule(a, `Soru ${i}`);
    expect((await send('Bir tane daha')).body).toEqual(errorBody('rate_limited'));
  });

  // Checking in again must not turn "who just left" into "who wrote it".
  it('never opens to someone who was there with its writer, nor while its writer is back', async () => {
    const { a, b, c } = await people();
    await checkInAt(a, venue, V);
    const id = await leaveCapsule(a, 'Bir');
    // The writer renews the check-in; B is there with the renewed one only.
    await leaveVenue(a);
    await checkInAt(a, venue, V);
    await checkInAt(b, venue, V);
    expect(await waiting(b)).toBeNull();
    // C comes while the writer is still there.
    await checkInAt(c, venue, V);
    expect(await waiting(c)).toBeNull();
    await leaveVenue(a);
    await leaveVenue(b);
    await checkInAt(b, venue, V);
    expect(await waiting(b)).toBeNull();
    expect(await call(b, { action: 'open', capsuleId: id })).toEqual(NOT_FOUND);
  });

  it('keeps an opened one waiting when its writer comes back', async () => {
    const { a, b, c } = await people();
    await checkInAt(a, venue, V);
    const id = await leaveCapsule(a, 'Bir');
    await leaveVenue(a);
    await checkInAt(b, venue, V);
    await good(b, { action: 'open', capsuleId: id });
    await leaveVenue(b);
    await checkInAt(a, venue, V);
    await checkInAt(b, venue, V);
    await checkInAt(c, venue, V);
    expect((await waiting(b))?.id).toBe(id);
    expect(await waiting(c)).toBeNull();
  });

  // Seen on the card but not opened: its vanishing would tell the reader that its writer is back.
  it('keeps one waiting once shown, whether its writer comes back during or before a visit', async () => {
    const { a, b } = await people();
    await checkInAt(a, venue, V);
    const id = await leaveCapsule(a, 'Bir');
    await leaveVenue(a);
    await checkInAt(b, venue, V);
    expect((await waiting(b))?.id).toBe(id);
    // Shown is not opened.
    expect(await call(b, { action: 'answer', capsuleId: id, body: 'x' })).toEqual(NOT_FOUND);
    await checkInAt(a, venue, V);
    expect((await waiting(b))?.id).toBe(id);
    await leaveVenue(b);
    await checkInAt(b, venue, V);
    expect((await waiting(b))?.id).toBe(id);
    await good(b, { action: 'open', capsuleId: id });
  });

  it('never opens to someone who was there with its writer before a renewal', async () => {
    const { a, b } = await people();
    await checkInAt(a, venue, V);
    await checkInAt(b, venue, V);
    await leaveVenue(b);
    await leaveVenue(a);
    await checkInAt(a, venue, V);
    const id = await leaveCapsule(a, 'Bir');
    await leaveVenue(a);
    await checkInAt(b, venue, V);
    expect(await waiting(b)).toBeNull();
    expect(await call(b, { action: 'open', capsuleId: id })).toEqual(NOT_FOUND);
  });

  it('keeps an answer new that arrived while the others were being read', async () => {
    const { a, b, c } = await people();
    await checkInAt(a, venue, V);
    const id = await leaveCapsule(a, 'Bir');
    await leaveVenue(a);
    await checkInAt(b, venue, V);
    await good(b, { action: 'open', capsuleId: id });
    await good(b, { action: 'answer', capsuleId: id, body: 'Önce' });
    const [read] = await sql`select id from public.venue_capsule_answers where capsule_id = ${id}`;
    await checkInAt(c, venue, V);
    await good(c, { action: 'open', capsuleId: id });
    await good(c, { action: 'answer', capsuleId: id, body: 'Sonra' });
    await sql`select public.venue_capsule_seen(${await userIdOf(a)}, ${id}, ${[read?.id as string]}::uuid[])`;
    expect(await mine(a)).toEqual([expect.objectContaining({ answers: 2, fresh: 1 })]);
    // Only the capsule's writer marks them.
    await answersOf(b, id);
    expect(await mine(a)).toEqual([expect.objectContaining({ answers: 2, fresh: 1 })]);
  });

  it('gives no new right for one taken back', async () => {
    const { a } = await people();
    await checkInAt(a, venue, V);
    for (let i = 0; i < TIME_CAPSULE.maxDaily; i++) {
      const id = await leaveCapsule(a, `Soru ${i}`);
      expect(await call(a, { action: 'delete', capsuleId: id })).toEqual(OK);
    }
    expect(await mine(a)).toEqual([]);
    const again = {
      action: 'leave',
      venueId: venue[V],
      kind: 'question',
      body: 'Bir daha',
      clientId: randomUUID(),
    };
    expect((await call(a, again)).body).toEqual(errorBody('rate_limited'));
    await sql`update public.venue_capsule_rate set window_started_at = now() - interval '25 hours'
              where user_id = ${await userIdOf(a)}`;
    await good(a, again);
  });

  it('gives the unopened first and stops waiting once full', async () => {
    const { a, b } = await people();
    await checkInAt(a, venue, V);
    const one = await leaveCapsule(a, 'Bir');
    const two = await leaveCapsule(a, 'İki');
    await sql`update public.venue_capsules set created_at = now() - interval '2 days'
              where id = ${one}`;
    await leaveVenue(a);
    await checkInAt(b, venue, V);
    expect(await waiting(b)).toEqual({ id: one, kind: 'confession', daysAgo: 2 });
    await good(b, { action: 'open', capsuleId: one });
    expect((await waiting(b))?.id).toBe(two);
    const [full] = await sql`
      select count(*)::int as n from public.venue_capsule_waiting(
        ${await userIdOf(b)}, ${venue[V] ?? ''}, 30, 0)`;
    expect(full?.n).toBe(0);
  });
});

describe('time capsules: nobody is named', () => {
  it('sends no name, nick, id of a person or time of day to anyone', async () => {
    const { a, b, id } = await answered();
    const ids = [await userIdOf(a), await userIdOf(b)];
    const rows = await sql`
      select p.capsule_nick as nick, p.public_id::text as public_id, s.id::text as session_id
      from public.profiles p left join public.table_sessions s on s.user_id = p.id
      where p.id in ${sql(ids)}`;
    const secrets = [
      ...ids,
      'Ayşe',
      'Burak',
      ...rows.flatMap((r) => [r.nick, r.public_id, r.session_id] as string[]),
    ].filter(Boolean);
    const sent = JSON.stringify([
      await call(a, { action: 'mine' }),
      await call(a, { action: 'answers', capsuleId: id }),
      await call(b, { action: 'answers', capsuleId: id }),
    ]);
    for (const secret of secrets) expect(sent).not.toContain(secret);
    expect(sent).not.toMatch(/\d{2}:\d{2}/);
  });

  it('is closed to the app', async () => {
    const { a, id } = await answered();
    for (const table of [
      'venue_capsules',
      'venue_capsule_opens',
      'venue_capsule_answers',
      'venue_capsule_reports',
    ] as const) {
      expect((await a.from(table).select('*')).data ?? []).toEqual([]);
    }
    const rpc = await a.rpc('venue_capsule_answers_for', {
      target_user_id: await userIdOf(a),
      target_capsule_id: id,
      keep_days: 30,
    });
    expect(rpc.error).not.toBeNull();
  });
});

describe('time capsules: take back, report and block', () => {
  it('takes back only one’s own capsule or answer', async () => {
    const { a, b, id, answerId } = await answered();
    expect(await call(a, { action: 'delete-answer', answerId })).toEqual(NOT_FOUND);
    expect(await call(b, { action: 'delete-answer', answerId })).toEqual(OK);
    expect(await answersOf(a, id)).toEqual([]);
    // It is not theirs to answer again.
    expect(await waiting(b)).toBeNull();
    expect(await call(b, { action: 'delete', capsuleId: id })).toEqual(NOT_FOUND);
    expect(await call(a, { action: 'delete', capsuleId: id })).toEqual(OK);
    expect(await mine(a)).toEqual([]);
  });

  it('keeps a copy of a report, hides it from the reporter, then from everyone', async () => {
    const { a, b, c, id, answerId } = await answered();
    // A stranger's report writes nothing; the answer is the same.
    expect(await call(c, { action: 'report', capsuleId: id, reason: 'spam' })).toEqual(OK);
    expect(
      await call(a, { action: 'report', capsuleId: id, answerId, reason: 'harassment' }),
    ).toEqual(OK);
    expect(
      await call(a, { action: 'report', capsuleId: id, answerId, reason: 'harassment' }),
    ).toEqual(OK);
    expect(await answersOf(a, id)).toEqual([]);
    expect(await mine(a)).toEqual([expect.objectContaining({ answers: 0, fresh: 0 })]);
    expect(await answersOf(b, id)).toHaveLength(1);
    const reports = await sql`select * from public.reports where venue_capsule_id = ${id}`;
    expect(reports).toEqual([
      expect.objectContaining({
        target_type: 'venue_capsule_answer',
        venue_capsule_answer_id: answerId,
        reporter_id: await userIdOf(a),
        reported_user_id: await userIdOf(b),
      }),
    ]);

    // The capsule, by enough different reporters (here one): its writer still has it.
    await sql`select public.safety_report_venue_capsule(${await userIdOf(b)}, ${id}, 'spam', 30, 1)`;
    await checkInAt(c, venue, V);
    expect(await waiting(c)).toBeNull();
    expect(await mine(a)).toHaveLength(1);
  });

  it('lets a moderator hide a reported answer', async () => {
    const { a, b, c, id, answerId } = await answered();
    await call(a, { action: 'report', capsuleId: id, answerId, reason: 'harassment' });
    await sql`insert into public.moderators (user_id) values (${await userIdOf(c)})`;
    const queue = (await invoke(c, 'moderation', { action: 'queue' })).body as {
      reports: { reportId: string; canHide: boolean; targetType: string; messages: unknown }[];
    };
    const [filed] = await sql`
      select id from public.reports where venue_capsule_answer_id = ${answerId}`;
    const report = queue.reports.find((r) => r.reportId === filed?.id);
    expect(report?.targetType).toBe('venue_capsule_answer');
    expect(report?.canHide).toBe(true);
    expect(
      await invoke(c, 'moderation', { action: 'hide-report', reportId: report?.reportId }),
    ).toEqual(OK);
    const [row] = await sql`
      select a.hidden_at is not null as hidden, c.hidden_at is not null as capsule_hidden
      from public.venue_capsule_answers a join public.venue_capsules c on c.id = a.capsule_id
      where a.id = ${answerId}`;
    expect(row).toEqual({ hidden: true, capsule_hidden: false });
    // The copy says the day, never the hour.
    expect(JSON.stringify(report?.messages)).not.toMatch(/\d\d:\d\d/);
    await sql`delete from public.moderation_actions where target_id = ${answerId}`;
    expect(await answersOf(b, id)).toHaveLength(1);
  });

  it('blocks the nameless writer only: the chat keeps their nick, a friendship stays', async () => {
    const { a, b, id } = await answered();
    const [aId, bId] = [await userIdOf(a), await userIdOf(b)];
    await checkInAt(a, venue, V);
    const said = await invoke(a, 'venue-chat', {
      action: 'send',
      venueId: venue[V],
      body: 'Selam',
      identity: await venueChatIdentity(a, false),
    });
    expect(said.status, JSON.stringify(said.body)).toBe(200);
    const [low, high] = [aId, bId].sort() as [string, string];
    await sql`insert into public.friendships (user_a, user_b, source)
              values (${low}, ${high}, 'request')`;

    expect(await call(b, { action: 'block', capsuleId: id })).toEqual(OK);
    expect(await call(b, { action: 'block', capsuleId: id })).toEqual(OK);
    const rows = await b.from('blocks').select('blocked_alias');
    expect(rows.data).toEqual([{ blocked_alias: 'Zaman kapsülü' }]);
    // The capsule is gone for B; A keeps B's answer (rule 5: nothing changes on the blocked side).
    expect(await answersOf(b, id)).toEqual([]);
    expect(await answersOf(a, id)).toHaveLength(1);
    const chat = (await invoke(b, 'venue-chat', { action: 'page', venueId: venue[V] })).body as {
      messages: { body: string }[];
    };
    expect(chat.messages.map((m) => m.body)).toEqual(['Selam']);
    const contact = () =>
      sql`select private.is_blocked_between(${aId}, ${bId}) as closed`.then((r) => r[0]?.closed);
    expect(await contact()).toBe(false);
    await sql`delete from public.friendships where user_a = ${low} and user_b = ${high}`;
    expect(await contact()).toBe(true);
  });

  it('shows a capsule of someone whose nick is blocked', async () => {
    const { a, b } = await people();
    await sql`insert into public.blocks (blocker_id, blocked_id, blocked_alias, scope)
              values (${await userIdOf(b)}, ${await userIdOf(a)}, 'luna-ab12', 'anonymous')`;
    await checkInAt(a, venue, V);
    const id = await leaveCapsule(a, 'Bir');
    await leaveVenue(a);
    await checkInAt(b, venue, V);
    expect((await waiting(b))?.id).toBe(id);
  });
});

describe('time capsules: the clean-up', () => {
  it('deletes a capsule and its answers after 30 days', async () => {
    const { a, b, id } = await answered();
    await sql`update public.venue_capsules
              set created_at = now() - make_interval(days => ${TIME_CAPSULE.keepDays}, secs => 1)
              where id = ${id}`;
    expect(await mine(a)).toEqual([]);
    expect(await answersOf(b, id)).toEqual([]);
    const [job] = await sql`
      select command from cron.job where jobname = 'delete-old-venue-capsules'`;
    expect(job?.command).toBe(`select private.delete_old_venue_capsules(${TIME_CAPSULE.keepDays})`);
    await sql.unsafe(String(job?.command));
    expect(await sql`select 1 from public.venue_capsules where id = ${id}`).toHaveLength(0);
    expect(
      await sql`select 1 from public.venue_capsule_answers where capsule_id = ${id}`,
    ).toHaveLength(0);
  });
});

describe('locks (rule 10)', () => {
  // table_sessions → venue_capsules: an answer waits on the check-in before it touches the capsule.
  it('locks the check-in before the capsule when answering', async () => {
    const { a, b } = await people();
    await setTestPhoto(a);
    await checkInAt(a, venue, V);
    const id = await leaveCapsule(a, 'Bir');
    await leaveVenue(a);
    await checkInAt(b, venue, V);
    await good(b, { action: 'open', capsuleId: id });
    const userId = await userIdOf(b);
    const holder = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const writer = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      let written: Promise<unknown> = Promise.resolve();
      await holder.begin(async (tx) => {
        await tx`select id from public.table_sessions
                 where user_id = ${userId} and status = 'active' for update`;
        written = writer`select public.venue_capsule_answer(${userId}, ${id}, 'Selam', 30, 10, 20)`
          .execute()
          .catch((err: unknown) => err);
        await waitUntilBlocked('venue_capsule_answer');
        await tx`set local lock_timeout = '1s'`;
        await tx`select id from public.venue_capsules where id = ${id} for update`;
      });
      await written;
      expect(await answersOf(b, id)).toHaveLength(1);
    } finally {
      await Promise.all([holder.end(), writer.end()]);
    }
  });

  // Leaving and opening wait on the check-in too, holding nothing of the capsules meanwhile.
  it('locks the check-in first when leaving and when opening', async () => {
    const { a, b } = await people();
    await checkInAt(a, venue, V);
    const id = await leaveCapsule(a, 'Bir');
    await leaveVenue(a);
    await checkInAt(b, venue, V);
    const userId = await userIdOf(b);
    const holder = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const writer = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const ways = [
      {
        name: 'venue_capsule_leave',
        run: () => writer`select public.venue_capsule_leave(${userId}, ${venue[V] ?? ''},
          'question', 'Soru', ${randomUUID()}, 30, 5, 3)`,
      },
      {
        name: 'venue_capsule_open',
        run: () => writer`select public.venue_capsule_open(${userId}, ${id}, 30, 10)`,
      },
    ];
    try {
      for (const way of ways) {
        let done: Promise<unknown> = Promise.resolve();
        await holder.begin(async (tx) => {
          await tx`select id from public.table_sessions
                   where user_id = ${userId} and status = 'active' for update`;
          done = way.run().execute();
          await waitUntilBlocked(way.name);
          await tx`set local lock_timeout = '1s'`;
          await tx`select 1 from public.venue_capsule_rate where user_id = ${userId} for update`;
          await tx`select id from public.venue_capsules where id = ${id} for update`;
        });
        await done;
      }
      expect(await mine(b)).toHaveLength(1);
    } finally {
      await Promise.all([holder.end(), writer.end()]);
    }
  });

  // Two people taking the last place: the second waits on the capsule and finds it full.
  it('gives the last place to one of two', async () => {
    const { a, b, c } = await people();
    await checkInAt(a, venue, V);
    const id = await leaveCapsule(a, 'Bir');
    await leaveVenue(a);
    for (const p of [b, c]) {
      await checkInAt(p, venue, V);
      await good(p, { action: 'open', capsuleId: id });
    }
    const [bId, cId] = [await userIdOf(b), await userIdOf(c)];
    const one = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const two = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      let second: Promise<unknown> = Promise.resolve();
      await one.begin(async (tx) => {
        await tx`select public.venue_capsule_answer(${bId}, ${id}, 'Ben', 30, 1, 20)`;
        second = two`select public.venue_capsule_answer(${cId}, ${id}, 'Ben de', 30, 1, 20)`
          .execute()
          .catch((err: unknown) => err);
        await waitUntilBlocked('venue_capsule_answer');
      });
      expect(await second).toMatchObject({ message: 'not_found' });
    } finally {
      await Promise.all([one.end(), two.end()]);
    }
  });
});
