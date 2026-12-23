import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { deleteFixtureVenues, insertFixtureVenues } from './fixtures/venues.ts';
import { randomUUID } from 'node:crypto';

import postgres from 'postgres';

import { BROADCAST, messagesChannel } from '../functions/_shared/pure/rooms.ts';
import {
  checkInAt,
  errorBody,
  onboarded,
  PHONES,
  waitForBroadcast,
  waitUntilBlocked,
} from './helpers.ts';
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

const send = (client: Client, roomId: string, body: string) =>
  invoke(client, 'chat', { action: 'send', roomId, body });

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The owner's table with the guest sat down at it ("Katıl", docs/SPEC_V4.md §4.E); a third person
// checked in at the venue.
async function roomWithGuest() {
  const [owner, guest, third] = (await Promise.all(PHONES.map((p) => onboarded(p)))) as [
    Client,
    Client,
    Client,
  ];
  const [ownerSession, guestSession] = [
    (await checkInAt(owner, venue, V)).sessionId,
    (await checkInAt(guest, venue, V)).sessionId,
  ];
  await checkInAt(third, venue, V);
  const created = await invoke(owner, 'rooms', { action: 'create' });
  const roomId = (created.body as { roomId: string }).roomId;
  await invoke(guest, 'rooms', { action: 'request-join', roomId });
  const [request] =
    await sql`select id from public.join_requests where room_id = ${roomId} and status = 'pending'`;
  await invoke(owner, 'rooms', { action: 'respond', requestId: request?.id, accept: true });
  return { owner, guest, third, roomId, ownerSession, guestSession };
}

// The names the owner and the guest sat down with (their capsule nicks: anonymous women).
async function seatNames(roomId: string, ownerSession: string, guestSession: string) {
  const rows = await sql`
    select session_id, alias, joined_at from public.room_members where room_id = ${roomId}
  `;
  const of = (session: string) => rows.find((r) => r.session_id === session);
  return {
    owner: of(ownerSession)?.alias as string,
    guest: of(guestSession)?.alias as string,
    guestJoinedAt: of(guestSession)?.joined_at as Date,
  };
}

async function messages(client: Client, roomId: string) {
  const { data } = await client
    .from('messages')
    .select('sender_alias, body')
    .eq('room_id', roomId)
    .order('created_at');
  return data ?? [];
}

describe('chat/send', () => {
  it('delivers messages to everyone at the table, with the seat name, and to nobody else', async () => {
    const { owner, guest, third, roomId, ownerSession, guestSession } = await roomWithGuest();
    expect(await send(owner, roomId, '  Merhaba!  ')).toEqual({
      status: 200,
      body: { messageId: expect.any(String) },
    });
    await sleep(1100);
    await send(guest, roomId, 'Selam');

    const forOwner = await messages(owner, roomId);
    expect(forOwner.map((m) => m.body)).toEqual(['Merhaba!', 'Selam']);
    expect(await messages(guest, roomId)).toEqual(forOwner);
    expect(await messages(third, roomId)).toEqual([]);
    const names = await seatNames(roomId, ownerSession, guestSession);
    expect(forOwner.map((m) => m.sender_alias)).toEqual([names.owner, names.guest]);
  });

  // D4: the table's last activity moves at most once a minute.
  it("moves the table's last activity at most once a minute", async () => {
    const { owner, roomId } = await roomWithGuest();
    await sql`update public.rooms set last_activity_at = now() - interval '2 minutes'
      where id = ${roomId}`;
    await send(owner, roomId, 'bir');
    const [first] = await sql`select last_activity_at as at from public.rooms where id = ${roomId}`;
    expect(Date.now() - new Date(first?.at as string).getTime()).toBeLessThan(30_000);
    await sleep(1100);
    await send(owner, roomId, 'iki');
    const [second] =
      await sql`select last_activity_at as at from public.rooms where id = ${roomId}`;
    expect(second?.at).toEqual(first?.at);
  });

  it('streams new messages to the other table through Postgres Changes', async () => {
    const { owner, guest, roomId } = await roomWithGuest();
    const received = new Promise<string>((resolve, reject) => {
      const channel = guest
        .channel(`messages:${roomId}`, { config: { private: true } })
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'messages', filter: `room_id=eq.${roomId}` },
          (payload) => resolve((payload.new as { body: string }).body),
        )
        // Postgres Changes are live once the server confirms the database subscription.
        .on('system', {}, (payload: { extension?: string; status?: string }) => {
          if (payload.extension === 'postgres_changes' && payload.status === 'ok') {
            void send(owner, roomId, 'canlı mesaj');
          }
        })
        .subscribe((status) => {
          if (status === 'CHANNEL_ERROR') reject(new Error(status));
        });
      setTimeout(() => {
        void guest.removeChannel(channel);
        reject(new Error('no realtime message'));
      }, 10_000);
    });
    await expect(received).resolves.toBe('canlı mesaj');
  });

  it('filters profanity and length on the server', async () => {
    const { owner, roomId } = await roomWithGuest();
    expect(await send(owner, roomId, 'Siktir git')).toEqual({
      status: 422,
      body: errorBody('profanity_rejected'),
    });
    expect(await send(owner, roomId, 'ŞEREFSİZ')).toEqual({
      status: 422,
      body: errorBody('profanity_rejected'),
    });
    expect(await send(owner, roomId, '   ')).toEqual({
      status: 400,
      body: errorBody('message_invalid'),
    });
    expect(await send(owner, roomId, 'a'.repeat(201))).toEqual({
      status: 400,
      body: errorBody('message_invalid'),
    });
    expect((await send(owner, roomId, 'çok sıkıldım, sık sık gelelim')).status).toBe(200);
    expect(await messages(owner, roomId)).toHaveLength(1);
  });

  it('allows one message per half second per person', async () => {
    const { owner, guest, roomId } = await roomWithGuest();
    expect((await send(owner, roomId, 'bir')).status).toBe(200);
    // The last message just now (later than the clock: no timing in the test).
    await sql`update public.messages set created_at = now() + interval '1 hour'
              where room_id = ${roomId} and body = 'bir'`;
    expect(await send(owner, roomId, 'iki')).toEqual({
      status: 429,
      body: errorBody('rate_limited'),
    });
    expect((await send(guest, roomId, 'misafir')).status).toBe(200);
    await sql`update public.messages set created_at = now() - interval '1 second'
              where room_id = ${roomId} and body = 'bir'`;
    expect((await send(owner, roomId, 'üç')).status).toBe(200);
  });

  it('refuses non-members and closed rooms', async () => {
    const { owner, third, roomId } = await roomWithGuest();
    expect(await send(third, roomId, 'selam')).toEqual({
      status: 403,
      body: errorBody('not_in_room'),
    });
    // "Masayı bitir" closes the table for everyone (docs/SPEC_V4.md §4.E).
    await invoke(owner, 'rooms', { action: 'end' });
    expect(await send(owner, roomId, 'selam')).toEqual({
      status: 403,
      body: errorBody('not_in_room'),
    });
  });

  // docs/SPEC_V4.md §4.E: the table goes on after a person leaves and takes others; a later person
  // reads only what was written after it sat down.
  it('never shows a later person what was written before it sat down', async () => {
    const { owner, guest, third, roomId } = await roomWithGuest();
    await send(guest, roomId, 'eski misafir');
    await invoke(guest, 'checkin', { action: 'leave' });
    expect((await invoke(third, 'rooms', { action: 'request-join', roomId })).status).toBe(200);
    const [request] =
      await sql`select id from public.join_requests where room_id = ${roomId} and status = 'pending'`;
    await invoke(owner, 'rooms', { action: 'respond', requestId: request?.id, accept: true });
    expect(await messages(third, roomId)).toEqual([]);
    await sleep(1100);
    await send(owner, roomId, 'hoş geldin');
    expect((await messages(third, roomId)).map((m) => m.body)).toEqual(['hoş geldin']);
  });
});

describe('room chat replies and reactions (docs/SPEC_V3.md §21)', () => {
  const OK = { status: 200, body: { ok: true } };
  const sendReply = (client: Client, roomId: string, body: string, replyTo: string) =>
    invoke(client, 'chat', { action: 'send', roomId, body, replyTo });
  const react = (client: Client, messageId: string, emoji: string | null) =>
    invoke(client, 'chat', { action: 'react', messageId, emoji });
  const extras = async (client: Client, roomId: string) => {
    const { data, error } = await client.rpc('room_chat_extras', { target_room_id: roomId });
    expect(error).toBeNull();
    return Object.fromEntries((data ?? []).map((r) => [r.message_id, r]));
  };
  it('quotes a message of the table by its seat name; nothing from outside the table', async () => {
    const { owner, guest, third, roomId, ownerSession, guestSession } = await roomWithGuest();
    const names = await seatNames(roomId, ownerSession, guestSession);
    const first = await send(owner, roomId, 'Yarın aynı yerde mi?');
    const firstId = (first.body as { messageId: string }).messageId;
    const reply = await sendReply(guest, roomId, 'Olur', firstId);
    expect(reply.status).toBe(200);
    const replyId = (reply.body as { messageId: string }).messageId;

    const quote = { id: firstId, body: 'Yarın aynı yerde mi?', name: names.owner };
    expect((await extras(owner, roomId))[replyId]?.reply_to).toEqual({ ...quote, from_me: true });
    expect((await extras(guest, roomId))[replyId]?.reply_to).toEqual({ ...quote, from_me: false });
    // The messages carry the reply too (RLS read), and nobody outside the room gets extras.
    const { data: rows } = await owner
      .from('messages')
      .select('reply_to_id, replied')
      .eq('id', replyId);
    expect(rows).toEqual([{ reply_to_id: firstId, replied: true }]);
    expect(await extras(third, roomId)).toEqual({});

    await sleep(1100);
    const unavailable = { status: 409, body: errorBody('reply_unavailable') };
    expect(await sendReply(owner, roomId, 'x', randomUUID())).toEqual(unavailable);
    // A message from before the guest sat down (the owner sat 10 minutes earlier): the guest cannot
    // quote it, and sees a reply to it as gone.
    await sql`
      update public.room_members set joined_at = joined_at - interval '10 minutes'
      where room_id = ${roomId} and session_id = ${ownerSession}
    `;
    const [old] = await sql`
      insert into public.messages (room_id, session_id, sender_alias, body, created_at)
      values (${roomId}, ${ownerSession}, ${names.owner}, 'eski',
              ${names.guestJoinedAt}::timestamptz - interval '1 minute')
      returning id
    `;
    expect(await sendReply(guest, roomId, 'x', old?.id)).toEqual(unavailable);
    const toOld = await sendReply(owner, roomId, 'hatırladın mı', old?.id);
    const toOldId = (toOld.body as { messageId: string }).messageId;
    expect((await extras(guest, roomId))[toOldId]?.reply_to).toEqual({ gone: true });
    expect((await extras(owner, roomId))[toOldId]?.reply_to).toMatchObject({ body: 'eski' });

    // The quoted message deleted.
    await sql`delete from public.messages where id = ${firstId}`;
    expect((await extras(owner, roomId))[replyId]?.reply_to).toEqual({ gone: true });
  });

  it('keeps one reaction per person, named by the seat names, the same when sent twice', async () => {
    const { owner, guest, third, roomId, ownerSession, guestSession } = await roomWithGuest();
    const names = await seatNames(roomId, ownerSession, guestSession);
    const sentOwner = await send(owner, roomId, 'selam');
    const messageId = (sentOwner.body as { messageId: string }).messageId;

    const heard = waitForBroadcast(owner, messagesChannel(roomId), BROADCAST.reaction);
    await heard.subscribed;
    expect(await react(guest, messageId, 'begen')).toEqual(OK);
    await heard.received;
    await heard.close();
    expect(await react(guest, messageId, 'begen')).toEqual(OK);
    expect(await react(owner, messageId, 'begen')).toEqual(OK);
    expect((await extras(owner, roomId))[messageId]?.reactions).toEqual([
      { emoji: 'begen', count: 2, aliases: [names.guest, names.owner], mine: true },
    ]);
    expect(await react(guest, messageId, 'kizgin')).toEqual(OK);
    expect(await react(owner, messageId, null)).toEqual(OK);
    expect((await extras(owner, roomId))[messageId]?.reactions).toEqual([
      { emoji: 'kizgin', count: 1, aliases: [names.guest], mine: false },
    ]);
    expect((await extras(guest, roomId))[messageId]?.reactions).toEqual([
      { emoji: 'kizgin', count: 1, aliases: [names.guest], mine: true },
    ]);

    expect(await react(guest, messageId, '💩')).toEqual({
      status: 400,
      body: errorBody('bad_request'),
    });
    expect(await react(third, messageId, 'begen')).toEqual({
      status: 403,
      body: errorBody('not_in_room'),
    });
    expect(await react(guest, randomUUID(), 'begen')).toEqual({
      status: 404,
      body: errorBody('not_found'),
    });
    // No account id anywhere in what a person reads.
    const seen = JSON.stringify(await extras(owner, roomId));
    expect(seen).not.toContain(await userIdOf(guest));

    await sql`delete from public.messages where id = ${messageId}`;
    expect(await sql`select count(*)::int as n from public.message_reactions`).toEqual([{ n: 0 }]);
  });

  // chat_react (docs/SPEC_V3.md §21.3): the check-in and the table, then the message's reactions.
  it('reacts only after taking the room', async () => {
    const { owner, guest, roomId } = await roomWithGuest();
    const sentOwner = await send(owner, roomId, 'selam');
    const messageId = (sentOwner.body as { messageId: string }).messageId;
    expect(await react(guest, messageId, 'begen')).toEqual(OK);
    const guestId = await userIdOf(guest);

    const holder = postgres(dbUrl, { max: 1, onnotice: () => {} });
    const reacting = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      let reacted: Promise<unknown> = Promise.resolve();
      await holder.begin(async (tx) => {
        await tx`select id from public.rooms where id = ${roomId} for update`;
        reacted =
          reacting`select changed from public.chat_react(${guestId}, ${messageId}, 'kizgin')`
            .execute()
            .catch((err: unknown) => err);
        await waitUntilBlocked('chat_react');
        await tx`set local lock_timeout = '2s'`;
        const held = await tx`
          select emoji from public.message_reactions where message_id = ${messageId} for update
        `;
        expect(held).toHaveLength(1);
      });
      expect(await reacted).toEqual([{ changed: true }]);
    } finally {
      await Promise.all([holder.end(), reacting.end()]);
    }
  });

  // B4: ten reactions per ten seconds per person (table chat and DMs together, reaction_rate).
  it('limits reactions per person', async () => {
    const { owner, guest, roomId } = await roomWithGuest();
    const messageId = (
      (await invoke(owner, 'chat', { action: 'send', roomId, body: 'selam' })).body as {
        messageId: string;
      }
    ).messageId;
    for (let i = 0; i < 10; i++) {
      expect(await react(guest, messageId, i % 2 === 0 ? 'begen' : null)).toEqual(OK);
    }
    expect(await react(guest, messageId, 'ask')).toEqual({
      status: 429,
      body: errorBody('rate_limited'),
    });
    expect(await react(owner, messageId, 'ask')).toEqual(OK);
    await sql`update public.reaction_rate set window_started_at = now() - interval '11 seconds'`;
    expect(await react(guest, messageId, 'ask')).toEqual(OK);
  });
});

describe('safety/report', () => {
  it('knows the reported person’s words from an earlier check-in at the same table', async () => {
    const { owner, guest, roomId, ownerSession, guestSession } = await roomWithGuest();
    const names = await seatNames(roomId, ownerSession, guestSession);
    const [earlier] = await sql`
      insert into public.table_sessions (user_id, venue_id, status, ended_at, expires_at)
      select user_id, venue_id, 'ended', now(), expires_at
      from public.table_sessions where id = ${ownerSession}
      returning id`;
    await sql`
      insert into public.messages (room_id, session_id, sender_alias, body, created_at)
      values (${roomId}, ${earlier?.id}, ${names.owner}, 'eski söz', now() + interval '1 second'),
             (${roomId}, ${guestSession}, ${names.guest}, 'cevap', now() + interval '2 seconds')`;
    expect(
      (
        await invoke(guest, 'safety', {
          action: 'report',
          roomId,
          reason: 'harassment',
          sessionId: ownerSession,
        })
      ).status,
    ).toBe(200);
    const [report] =
      await sql`select messages_snapshot from public.reports where room_id = ${roomId}`;
    expect(report?.messages_snapshot).toEqual([
      expect.objectContaining({ body: 'eski söz', from: 'reported' }),
      expect.objectContaining({ body: 'cevap', from: 'reporter' }),
    ]);
    expect(await userIdOf(owner)).not.toBe(await userIdOf(guest));
  });

  it('stores the last 50 messages and the reported account, hidden from clients', async () => {
    const { owner, guest, roomId, ownerSession, guestSession } = await roomWithGuest();
    const names = await seatNames(roomId, ownerSession, guestSession);
    for (let i = 1; i <= 60; i++) {
      await sql`
        insert into public.messages (room_id, session_id, sender_alias, body, created_at)
        values (${roomId}, ${ownerSession}, ${names.owner}, ${`mesaj ${i}`}, now() + make_interval(secs => ${i}))
      `;
    }
    // docs/SPEC_V4.md §4.E: the report names a person of the table.
    expect(
      await invoke(guest, 'safety', { action: 'report', roomId, reason: 'harassment' }),
    ).toEqual({ status: 404, body: errorBody('not_found') });
    expect(
      await invoke(guest, 'safety', {
        action: 'report',
        roomId,
        reason: 'harassment',
        sessionId: ownerSession,
      }),
    ).toEqual({
      status: 200,
      body: { ok: true },
    });

    const [report] = await sql`select * from public.reports where room_id = ${roomId}`;
    expect(report).toMatchObject({
      reporter_id: await userIdOf(guest),
      reported_user_id: await userIdOf(owner),
      reason: 'harassment',
      status: 'open',
    });
    const snapshot = report?.messages_snapshot as { body: string; alias: string; from: string }[];
    expect(snapshot).toHaveLength(50);
    // Whose words they are: the reporter's own must not read as the reported person's.
    const mine = (
      await sql`
        select m.body from public.messages m join public.table_sessions ts on ts.id = m.session_id
        where m.room_id = ${roomId} and ts.user_id = ${await userIdOf(guest)}`
    ).map((m) => m.body as string);
    for (const m of snapshot) {
      expect(m.from).toBe(mine.includes(m.body) ? 'reporter' : 'reported');
    }
    expect(snapshot[0]?.body).toBe('mesaj 11');
    expect(snapshot[49]?.body).toBe('mesaj 60');

    const { error } = await guest.from('reports').select('id');
    expect(error?.code).toBe('42501');
  });

  it('validates the reason', async () => {
    const { guest, roomId, ownerSession } = await roomWithGuest();
    expect(
      (
        await invoke(guest, 'safety', {
          action: 'report',
          roomId,
          reason: 'nope',
          sessionId: ownerSession,
        })
      ).status,
    ).toBe(400);
  });
});

// docs/SPEC_V4.md §4.T: the held message's "Bildir" and "Sil" in the table chat.
describe("table chat: report a message, delete one's own", () => {
  const OK = { status: 200, body: { ok: true } };
  const reportMessage = (client: Client, messageId: string, reason: string) =>
    invoke(client, 'safety', { action: 'report', target: 'room_message', messageId, reason });
  const remove = (client: Client, messageId: string) =>
    invoke(client, 'chat', { action: 'delete', messageId });
  const idOf = (sent: { body: unknown }) => (sent.body as { messageId: string }).messageId;

  it('stores the message id and its copy, against the sender; the same answer for anything else', async () => {
    const { owner, guest, third, roomId, ownerSession, guestSession } = await roomWithGuest();
    const names = await seatNames(roomId, ownerSession, guestSession);
    const messageId = idOf(await send(owner, roomId, 'kaba bir söz'));
    const own = idOf(await send(guest, roomId, 'kendi mesajım'));

    expect(await reportMessage(guest, messageId, 'harassment')).toEqual(OK);
    const rows = await sql`
      select * from public.reports where target_type = 'room_message' and room_id = ${roomId}
    `;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      reporter_id: await userIdOf(guest),
      reported_user_id: await userIdOf(owner),
      room_message_id: messageId,
      reason: 'harassment',
      status: 'open',
    });
    expect(rows[0]?.messages_snapshot).toEqual([
      expect.objectContaining({ alias: names.owner, body: 'kaba bir söz', reported: true }),
    ]);

    // One's own message, a person not at the table, an unknown id: nothing written, same answer.
    expect(await reportMessage(guest, own, 'spam')).toEqual(OK);
    expect(await reportMessage(third, messageId, 'spam')).toEqual(OK);
    expect(await reportMessage(guest, randomUUID(), 'spam')).toEqual(OK);
    const [count] = await sql`
      select count(*)::int as n from public.reports where target_type = 'room_message'
        and room_id = ${roomId}
    `;
    expect(count?.n).toBe(1);
    expect((await reportMessage(guest, messageId, 'wrong_gender')).status).toBe(400);
    const { error } = await guest.from('reports').select('id');
    expect(error?.code).toBe('42501');
  });

  it('keeps the copy when the sender deletes the message', async () => {
    const { owner, guest, roomId } = await roomWithGuest();
    const messageId = idOf(await send(owner, roomId, 'silinecek'));
    expect(await reportMessage(guest, messageId, 'spam')).toEqual(OK);
    expect(await remove(owner, messageId)).toEqual(OK);
    const [report] = await sql`
      select room_message_id, messages_snapshot from public.reports
      where target_type = 'room_message' and room_id = ${roomId}
    `;
    expect(report?.room_message_id).toBeNull();
    expect(report?.messages_snapshot).toEqual([
      expect.objectContaining({ body: 'silinecek', reported: true }),
    ]);
  });

  it("deletes only the sender's own message, with its reactions, and tells the table", async () => {
    const { owner, guest, third, roomId } = await roomWithGuest();
    const messageId = idOf(await send(owner, roomId, 'yanlış yazdım'));
    await sleep(1100);
    const reply = idOf(
      await invoke(guest, 'chat', { action: 'send', roomId, body: 'ne?', replyTo: messageId }),
    );
    expect(await invoke(guest, 'chat', { action: 'react', messageId, emoji: 'begen' })).toEqual(OK);

    expect(await remove(guest, messageId)).toEqual({ status: 404, body: errorBody('not_found') });
    // Not at the table: the same answer as an unknown id (rule 5).
    expect(await remove(third, messageId)).toEqual({ status: 404, body: errorBody('not_found') });
    expect(await remove(owner, randomUUID())).toEqual({
      status: 404,
      body: errorBody('not_found'),
    });

    const heard = waitForBroadcast(guest, messagesChannel(roomId), BROADCAST.messageGone);
    await heard.subscribed;
    try {
      expect(await remove(owner, messageId)).toEqual(OK);
      await heard.received;
    } finally {
      await heard.close();
    }
    expect((await messages(guest, roomId)).map((m) => m.body)).toEqual(['ne?']);
    const [reactions] = await sql`
      select count(*)::int as n from public.message_reactions where message_id = ${messageId}
    `;
    expect(reactions?.n).toBe(0);
    // The reply stays and says its message is gone.
    const { data } = await guest.rpc('room_chat_extras', { target_room_id: roomId });
    const row = (data ?? []).find((r) => r.message_id === reply);
    expect(row?.reply_to).toEqual({ gone: true });
    // A second delete finds nothing.
    expect(await remove(owner, messageId)).toEqual({ status: 404, body: errorBody('not_found') });
  });

  it('deletes only while the sender is at the open table', async () => {
    const { owner, guest, roomId } = await roomWithGuest();
    const messageId = idOf(await send(guest, roomId, 'sonra silerim'));
    await invoke(owner, 'rooms', { action: 'end' });
    expect(await remove(guest, messageId)).toEqual({ status: 404, body: errorBody('not_found') });
  });

  // Rule 10: the check-in, then the room, then the message (and its reactions).
  it('locks the check-in and the room before the message', async () => {
    const { owner, roomId, ownerSession } = await roomWithGuest();
    const ownerId = await userIdOf(owner);
    const holds = [
      (tx: postgres.TransactionSql) =>
        tx`select id from public.table_sessions where id = ${ownerSession} for no key update`,
      (tx: postgres.TransactionSql) =>
        tx`select id from public.rooms where id = ${roomId} for update`,
    ];
    for (const hold of holds) {
      await sleep(1100);
      const messageId = idOf(await send(owner, roomId, 'kilit'));
      const holder = postgres(dbUrl, { max: 1, onnotice: () => {} });
      const deleting = postgres(dbUrl, { max: 1, onnotice: () => {} });
      try {
        let deleted: Promise<unknown> = Promise.resolve();
        await holder.begin(async (tx) => {
          await hold(tx);
          deleted = deleting`select public.chat_delete(${ownerId}, ${messageId}) as room`
            .execute()
            .catch((err: unknown) => err);
          await waitUntilBlocked('chat_delete');
          // The delete waits before the message: it is free to lock here.
          await tx`set local lock_timeout = '2s'`;
          const held = await tx`select id from public.messages where id = ${messageId} for update`;
          expect(held).toHaveLength(1);
        });
        expect(await deleted).toEqual([{ room: roomId }]);
      } finally {
        await Promise.all([holder.end(), deleting.end()]);
      }
    }
  });
});

describe('safety/block and unblock', () => {
  it('blocks the person it names, takes them out of the table, and can be undone', async () => {
    const { owner, guest, third, roomId, ownerSession, guestSession } = await roomWithGuest();
    const names = await seatNames(roomId, ownerSession, guestSession);
    expect(
      await invoke(owner, 'safety', { action: 'block', roomId, sessionId: guestSession }),
    ).toEqual({
      status: 200,
      body: { ok: true },
    });

    const [row] = await sql`select id, blocked_id from public.blocks`;
    expect(row?.blocked_id).toBe(await userIdOf(guest));
    const { data: blocks } = await owner.from('blocks').select('id, blocked_alias, created_at');
    expect(blocks).toEqual([
      { id: row?.id, blocked_alias: names.guest, created_at: expect.any(String) },
    ]);
    expect((await guest.from('blocks').select('id')).data).toEqual([]);
    // K-13: the owner's block takes the person out; the table goes on (tableModel.test.ts has the
    // other roads).
    const here = await sql`
      select session_id from public.room_members where room_id = ${roomId} and left_at is null
    `;
    expect(here).toEqual([{ session_id: ownerSession }]);

    // Someone else's block id does nothing.
    expect(await invoke(third, 'safety', { action: 'unblock', blockId: row?.id })).toEqual({
      status: 200,
      body: { ok: true },
    });
    expect(await sql`select 1 from public.blocks`).toHaveLength(1);

    expect(await invoke(owner, 'safety', { action: 'unblock', blockId: row?.id })).toEqual({
      status: 200,
      body: { ok: true },
    });
    expect((await owner.from('blocks').select('id')).data).toEqual([]);
  });

  // Rule 4: the blocked account's id never reaches the blocker's client.
  it('never shows the blocked account id to the client', async () => {
    const { owner, roomId, guestSession } = await roomWithGuest();
    await invoke(owner, 'safety', { action: 'block', roomId, sessionId: guestSession });
    expect((await owner.from('blocks').select('blocked_id')).error?.code).toBe('42501');
    expect((await owner.from('blocks').select('*')).error?.code).toBe('42501');
  });

  it('needs another person at the table', async () => {
    const [owner] = [await onboarded(PHONES[0])];
    const { sessionId } = await checkInAt(owner, venue, V);
    const created = await invoke(owner, 'rooms', { action: 'create' });
    const roomId = (created.body as { roomId: string }).roomId;
    for (const body of [
      { action: 'block', roomId },
      { action: 'block', roomId, sessionId },
    ]) {
      expect(await invoke(owner, 'safety', body)).toEqual({
        status: 409,
        body: errorBody('nothing_to_block'),
      });
    }
  });
});

describe('cleanup jobs', () => {
  it('deletes messages 24 hours after the room closed and reports after 30 days', async () => {
    const { owner, guest, roomId, ownerSession } = await roomWithGuest();
    await send(owner, roomId, 'silinecek');
    await invoke(guest, 'safety', {
      action: 'report',
      roomId,
      reason: 'spam',
      sessionId: ownerSession,
    });
    await invoke(owner, 'rooms', { action: 'end' });

    await sql`update public.rooms set closed_at = now() - interval '23 hours' where id = ${roomId}`;
    await sql`select private.delete_old_messages()`;
    expect(await sql`select 1 from public.messages where room_id = ${roomId}`).toHaveLength(1);

    await sql`update public.rooms set closed_at = now() - interval '25 hours' where id = ${roomId}`;
    // A message is written before its table closes (delete_old_messages starts from the messages).
    await sql`update public.messages set created_at = now() - interval '26 hours'
      where room_id = ${roomId}`;
    await sql`select private.delete_old_messages()`;
    expect(await sql`select 1 from public.messages where room_id = ${roomId}`).toHaveLength(0);
    // The report keeps its copy after the messages are gone.
    const [report] =
      await sql`select messages_snapshot from public.reports where room_id = ${roomId}`;
    expect((report?.messages_snapshot as unknown[]).length).toBe(1);

    await sql`update public.reports set created_at = now() - interval '31 days' where room_id = ${roomId}`;
    await sql`select private.delete_old_reports()`;
    expect(await sql`select 1 from public.reports where room_id = ${roomId}`).toHaveLength(0);

    const jobs =
      await sql`select jobname, schedule from cron.job where jobname like 'delete-old-%' order by jobname`;
    expect(jobs.map((j) => [j.jobname, j.schedule])).toEqual([
      // The PostHog deletion queue (account.test.ts checks what it deletes).
      ['delete-old-analytics-deletions', '41 3 * * *'],
      // Sign-in records after 2 years (its own test below).
      ['delete-old-auth-audit', '47 * * * *'],
      // Ended check-ins and their tables after 90 days (its own test below).
      ['delete-old-checkins', '*/10 * * * *'],
      // An edited DM's earlier texts (dmManage.test.ts checks what it deletes).
      ['delete-old-dm-versions', '29 * * * *'],
      // A closed table's game rows, old requests and invites (D9; its own test below).
      ['delete-old-game-rows', '23 * * * *'],
      ['delete-old-messages', '0 * * * *'],
      // The moderation log after 2 years (docs/SPEC_V4.md §4.AF).
      ['delete-old-moderation-actions', '23 3 * * *'],
      // Phone notifications that ran out (push.test.ts checks what fetch gives).
      ['delete-old-push-outbox', '*/10 * * * *'],
      ['delete-old-reports', '0 * * * *'],
      // Time capsules after 30 days (venueCapsule.test.ts checks what it deletes).
      ['delete-old-venue-capsules', '31 * * * *'],
      // The venue chat's own job (venueChat.test.ts checks its command).
      ['delete-old-venue-chat', '17 * * * *'],
      ['delete-old-venue-feed', '19 * * * *'],
    ]);
  });

  it('deletes a closed table’s game rows, requests and invites a day on (D9)', async () => {
    const { owner, roomId, ownerSession } = await roomWithGuest();
    await invoke(owner, 'rooms', { action: 'end' });
    await sql`
      insert into public.game_events (room_id, session_id, type, payload)
      values (${roomId}, ${ownerSession}, 'game_completed', '{}'::jsonb)
    `;
    await sql`
      insert into public.game_secrets (room_id, game_no, concept, secret)
      values (${roomId}, 1, 'sahtekar', '{}'::jsonb)
    `;
    await sql`update public.rooms set game_state = '{"gameNo": 1}'::jsonb where id = ${roomId}`;
    const left = async () => {
      const [row] = await sql`
        select (select count(*)::int from public.game_events where room_id = ${roomId}) as events,
               (select count(*)::int from public.game_secrets where room_id = ${roomId}) as secrets,
               (select count(*)::int from public.join_requests where room_id = ${roomId}) as requests,
               (select game_state from public.rooms where id = ${roomId}) as state
      `;
      return row;
    };
    const requests = (await left())?.requests as number;

    await sql`update public.rooms set closed_at = now() - interval '23 hours' where id = ${roomId}`;
    await sql`select private.delete_old_game_rows()`;
    expect(await left()).toEqual({ events: 1, secrets: 1, requests, state: { gameNo: 1 } });

    await sql`update public.rooms set closed_at = now() - interval '25 hours' where id = ${roomId}`;
    await sql`update public.join_requests set created_at = now() - interval '25 hours',
      expires_at = now() - interval '25 hours' where room_id = ${roomId}`;
    await sql`select private.delete_old_game_rows()`;
    expect(await left()).toEqual({ events: 0, secrets: 0, requests: 0, state: {} });
  });

  it('deletes sign-in records 2 years on', async () => {
    const [kept, gone] = [randomUUID(), randomUUID()];
    await sql`
      insert into auth.audit_log_entries (id, payload, created_at, ip_address)
      values (${kept}, '{}'::json, now() - interval '23 months', '127.0.0.1'),
             (${gone}, '{}'::json, now() - interval '25 months', '127.0.0.1')
    `;
    await sql`select private.delete_old_auth_audit()`;
    expect(
      await sql`select id from auth.audit_log_entries where id in ${sql([kept, gone])}`,
    ).toEqual([{ id: kept }]);
    await sql`delete from auth.audit_log_entries where id = ${kept}`;
    const [job] = await sql`select command from cron.job where jobname = 'delete-old-auth-audit'`;
    expect(job?.command).toBe('select private.delete_old_auth_audit()');
  });

  it('deletes a check-in with its table 90 days after it ended; a report outlives it', async () => {
    const { owner, guest, third, roomId, ownerSession, guestSession } = await roomWithGuest();
    await invoke(guest, 'safety', {
      action: 'report',
      roomId,
      reason: 'spam',
      sessionId: ownerSession,
    });
    await invoke(owner, 'rooms', { action: 'end' });
    const thirdSession = (
      await sql`select id from public.table_sessions
                where user_id = ${await userIdOf(third)} and status = 'active'`
    )[0]?.id as string;
    const ended = [ownerSession, guestSession];
    const endedAgo = async (days: number) => {
      await sql`update public.table_sessions
                set status = 'ended', ended_at = now() - make_interval(days => ${days})
                where id in ${sql(ended)}`;
    };
    const left = async () =>
      (
        await sql`select id from public.table_sessions
                  where id in ${sql([ownerSession, guestSession, thirdSession])} order by id`
      ).map((r) => r.id as string);

    await endedAgo(89);
    await sql`select private.delete_old_checkins()`;
    expect(await left()).toEqual([...ended, thirdSession].sort());

    await endedAgo(91);
    expect(await sql`select private.delete_old_checkins() as n`).toEqual([{ n: 2 }]);
    // The active check-in stays; the ended ones go with their table and its seats.
    expect(await left()).toEqual([thirdSession]);
    expect(await sql`select 1 from public.rooms where id = ${roomId}`).toHaveLength(0);
    expect(await sql`select 1 from public.room_members where room_id = ${roomId}`).toHaveLength(0);
    // The report keeps its own rule (30 days); its table reads as gone.
    expect(
      await sql`select room_id from public.reports where reporter_id = ${await userIdOf(guest)}`,
    ).toEqual([{ room_id: null }]);

    const [job] = await sql`select schedule, command from cron.job
                            where jobname = 'delete-old-checkins'`;
    expect(job).toEqual({
      schedule: '*/10 * * * *',
      command: 'select private.delete_old_checkins()',
    });
  });

  // Rule 10: the job picks a check-in `for no key update skip locked`; one a user action holds is
  // skipped at once, not waited for, and goes on the next run.
  it('skips an old check-in a user action holds and takes it on the next run', async () => {
    const { owner, ownerSession, guestSession } = await roomWithGuest();
    await invoke(owner, 'rooms', { action: 'end' });
    await sql`update public.table_sessions
              set status = 'ended', ended_at = now() - interval '91 days'
              where id in ${sql([ownerSession, guestSession])}`;
    const holding = postgres(dbUrl, { max: 1, onnotice: () => {} });
    try {
      await holding.begin(async (tx) => {
        await tx`select id from public.table_sessions where id = ${ownerSession} for no key update`;
        // skip locked: this returns at once instead of waiting for the holder.
        expect(await sql`select private.delete_old_checkins() as n`).toEqual([{ n: 1 }]);
      });
    } finally {
      await holding.end();
    }
    expect(await sql`select private.delete_old_checkins() as n`).toEqual([{ n: 1 }]);
    expect(
      await sql`select 1 from public.table_sessions where id in ${sql([ownerSession, guestSession])}`,
    ).toHaveLength(0);
  });
});
