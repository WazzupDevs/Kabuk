// Phone notifications, format 2 (docs/SPEC_V4.md §4.AB, docs/decisions/bildirimler.md). The phone's
// notification code calls this with its device key (account/register-push), not a session: the
// app may be closed. `fetch` gives what to draw (names and messages never pass through Expo or
// Google), `ack` takes what was drawn off the outbox, and the shade's buttons go through the same
// paths as the app's: `reply` and `read` as dm/send and dm/read, `respond` as rooms/answer-invite
// (decline only) and friends/respond. A decline reaches nobody (rule 5).
import { serviceClient } from '../_shared/auth.ts';
import { dbError } from '../_shared/db.ts';
import { z } from '../_shared/deps.ts';
import { readDm, sendDm } from '../_shared/dmSend.ts';
import { answerFriendRequest } from '../_shared/friendsAnswer.ts';
import { handle } from '../_shared/http.ts';
import { signPhotos } from '../_shared/photos.ts';
import { dropFromOutbox, requireDevice } from '../_shared/push.ts';
import type {
  PushFetchResponse,
  PushOkResponse,
  PushReplyResponse,
  PushRequest,
} from '../_shared/pure/api/push.ts';
import { isDeviceKey, lockSummary, type PushContent, type PushItem } from '../_shared/pure/push.ts';

const DeviceKey = z.string().refine(isDeviceKey);

const Body: z.ZodType<PushRequest> = z.union([
  z.strictObject({ action: z.literal('fetch'), deviceKey: DeviceKey }),
  z.strictObject({
    action: z.literal('ack'),
    deviceKey: DeviceKey,
    ids: z.array(z.uuid()).max(100),
  }),
  z.strictObject({
    action: z.literal('reply'),
    deviceKey: DeviceKey,
    threadId: z.uuid(),
    body: z.string().max(2000),
  }),
  z.strictObject({ action: z.literal('read'), deviceKey: DeviceKey, threadId: z.uuid() }),
  z.strictObject({
    action: z.literal('respond'),
    deviceKey: DeviceKey,
    inviteId: z.uuid(),
    accept: z.literal(false),
  }),
  z.strictObject({
    action: z.literal('respond'),
    deviceKey: DeviceKey,
    requestId: z.uuid(),
    accept: z.boolean(),
  }),
]);

const db = serviceClient();

// At most this many notifications in one fetch, the newest.
const FETCH_MAX = 50;

type Row = { id: string; content: PushContent; created_at: string; expires_at: string };

// The kinds whose notification stops meaning anything once what it names is gone, and the table
// that names it.
const CHECKED = {
  dm: 'dm_threads',
  arkadas_istegi: 'friend_requests',
  masa_daveti: 'table_invites',
  katilma_istegi: 'join_requests',
} as const;

async function openRefs(kind: keyof typeof CHECKED, ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const now = new Date().toISOString();
  const table = CHECKED[kind];
  const { data, error } =
    table === 'dm_threads'
      ? await db.from(table).select('id').in('id', ids)
      : table === 'friend_requests'
        ? await db.from(table).select('id').in('id', ids).eq('status', 'pending')
        : await db
            .from(table)
            .select('id')
            .in('id', ids)
            .eq('status', 'pending')
            .gt('expires_at', now);
  if (error) throw dbError(table, error);
  return data.map((r) => r.id);
}

// What is still worth drawing: a conversation that still exists, a friend request still waiting, an
// invite and a join request still open. The rest leaves the outbox (a withdrawn request, a removed
// friendship, an answered invite).
async function stillOpen(rows: Row[]): Promise<Set<string>> {
  const kinds = Object.keys(CHECKED) as (keyof typeof CHECKED)[];
  const isChecked = (kind: string): kind is keyof typeof CHECKED => kind in CHECKED;
  const open = new Set(
    (
      await Promise.all(
        kinds.map((kind) =>
          openRefs(
            kind,
            rows.flatMap((r) => (r.content.kind === kind && r.content.ref ? [r.content.ref] : [])),
          ),
        ),
      )
    ).flat(),
  );
  return new Set(
    rows
      .filter(
        (r) => !isChecked(r.content.kind) || (r.content.ref !== null && open.has(r.content.ref)),
      )
      .map((r) => r.id),
  );
}

async function fetchItems(userId: string): Promise<PushFetchResponse> {
  const { data, error } = await db
    .from('push_outbox')
    .select('id, content, created_at, expires_at')
    .eq('user_id', userId)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(FETCH_MAX);
  if (error) throw dbError('push_outbox', error);
  const rows = (data as Row[]).reverse();
  const open = await stillOpen(rows);
  const gone = rows.filter((r) => !open.has(r.id)).map((r) => r.id);
  if (gone.length > 0) {
    const dropped = await db.from('push_outbox').delete().eq('user_id', userId).in('id', gone);
    if (dropped.error) throw dbError('push_outbox', dropped.error);
  }
  const kept = rows.filter((r) => open.has(r.id));
  const urls = await signPhotos(
    db,
    kept.map((r) => r.content.person?.photoPath).filter((p): p is string => !!p),
  );
  const items = kept.map((r): PushItem => {
    const { person, ...content } = r.content;
    return {
      ...content,
      id: r.id,
      person: person
        ? {
            name: person.name,
            photoUrl: person.photoPath ? (urls.get(person.photoPath) ?? null) : null,
            anonymous: person.anonymous,
          }
        : null,
      createdAt: r.created_at,
      expiresAt: r.expires_at,
    };
  });
  return { items, lock: lockSummary(items) };
}

Deno.serve(
  handle(async (_req, raw): Promise<PushFetchResponse | PushReplyResponse | PushOkResponse> => {
    const body = Body.parse(raw);
    const userId = await requireDevice(db, body.deviceKey);

    switch (body.action) {
      case 'fetch':
        return await fetchItems(userId);

      case 'ack': {
        if (body.ids.length > 0) {
          const { error } = await db
            .from('push_outbox')
            .delete()
            .eq('user_id', userId)
            .in('id', body.ids);
          if (error) throw dbError('push_outbox', error);
        }
        return { ok: true };
      }

      // A reply from the shade reads the conversation, as answering in the app does.
      case 'reply': {
        const sent = await sendDm(db, userId, body.threadId, body.body);
        await readDm(db, userId, body.threadId);
        return { ok: true, ...sent };
      }

      case 'read':
        await readDm(db, userId, body.threadId);
        return { ok: true };

      case 'respond': {
        if ('inviteId' in body) {
          const { error } = await db.rpc('rooms_answer_invite', {
            target_user_id: userId,
            target_invite_id: body.inviteId,
            accept: false,
          });
          if (error) throw dbError('rooms_answer_invite', error);
          await dropFromOutbox(db, userId, `invite:${body.inviteId}`);
        } else {
          await answerFriendRequest(db, userId, body.requestId, body.accept);
        }
        return { ok: true };
      }
    }
  }),
);
