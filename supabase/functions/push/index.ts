// Phone notifications, format 2 (docs/SPEC_V4.md §4.AB, docs/decisions/bildirimler.md). The phone's
// notification code calls this with its device key (account/register-push), not a session: the
// app may be closed. `fetch` gives what to draw (names and messages never pass through Expo or
// Google), `ack` takes what was drawn off the outbox, and the shade's buttons go through the same
// paths as the app's: `reply` and `read` as dm/send and dm/read (`reply` with a post as
// venue-feed/post), `respond` as rooms/answer-invite (decline only) and friends/respond. A decline
// reaches nobody (rule 5).
import { serviceClient } from '../_shared/auth.ts';
import { dbError } from '../_shared/db.ts';
import { z } from '../_shared/deps.ts';
import { readDm, sendDm } from '../_shared/dmSend.ts';
import { answerFriendRequest } from '../_shared/friendsAnswer.ts';
import { handle } from '../_shared/http.ts';
import { signPhotos } from '../_shared/photos.ts';
import { dropFromOutbox, type PushSubject, requireDevice } from '../_shared/push.ts';
import type {
  PushFeedReplyResponse,
  PushFetchResponse,
  PushOkResponse,
  PushReplyResponse,
  PushRequest,
} from '../_shared/pure/api/push.ts';
import {
  dmProfileText,
  isDeviceKey,
  lockSummary,
  type PushContent,
  type PushItem,
} from '../_shared/pure/push.ts';
import { replyFromShade } from '../_shared/venueFeedPost.ts';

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
  z.strictObject({
    action: z.literal('reply'),
    deviceKey: DeviceKey,
    postId: z.uuid(),
    body: z.string().max(2000),
    clientId: z.uuid().optional(),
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

type Row = {
  id: string;
  content: PushContent;
  subject: PushSubject;
  created_at: string;
  expires_at: string;
};

const now = () => new Date().toISOString();
const refsOf = (rows: Row[], kind: string) =>
  rows.flatMap((r) => (r.content.kind === kind && r.content.ref ? [r.content.ref] : []));

async function pendingIds(
  table: 'friend_requests' | 'table_invites',
  ids: string[],
): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const { data, error } =
    table === 'friend_requests'
      ? await db.from(table).select('id').in('id', ids).eq('status', 'pending')
      : await db
          .from(table)
          .select('id')
          .in('id', ids)
          .eq('status', 'pending')
          .gt('expires_at', now());
  if (error) throw dbError(table, error);
  return new Set(data.map((r) => r.id));
}

// The messages still there, with their text now: a deleted one is gone, an edited one shows its new
// text (dm_delete: no push carries a deleted message's text).
async function liveMessages(userId: string, rows: Row[]): Promise<Map<string, string>> {
  const ids = rows.flatMap((r) =>
    r.content.kind === 'dm' && r.subject.messageId ? [r.subject.messageId] : [],
  );
  if (ids.length === 0) return new Map();
  const { data, error } = await db
    .from('dm_messages')
    .select('id, body, is_profile')
    .in('id', ids)
    .is('deleted_at', null);
  if (error) throw dbError('dm_messages', error);
  // A profile card's line is asked again for the reader (§4.AM): the name goes with the permission.
  const shared = data.filter((m) => m.is_profile).map((m) => m.id);
  const names = new Map<string, string | null>();
  if (shared.length > 0) {
    const cards = await db.rpc('dm_profile_cards', { viewer: userId, message_ids: shared });
    if (cards.error) throw dbError('dm_profile_cards', cards.error);
    for (const c of cards.data) names.set(c.message_id, c.display_name);
  }
  return new Map(
    data.map((m) => [m.id, m.is_profile ? dmProfileText(names.get(m.id) ?? null) : m.body]),
  );
}

// Join requests the reader may still see (rooms_request_profile_owner's terms): pending and open,
// to a table not closed whose owner is the reader now, with an active check-in.
async function ownedRequests(userId: string, ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const jr = await db
    .from('join_requests')
    .select('id, room_id')
    .in('id', ids)
    .eq('status', 'pending')
    .gt('expires_at', now());
  if (jr.error) throw dbError('join_requests', jr.error);
  const roomIds = [...new Set(jr.data.map((r) => r.room_id))];
  if (roomIds.length === 0) return new Set();
  const rooms = await db
    .from('rooms')
    .select('id, owner_session_id')
    .in('id', roomIds)
    .neq('status', 'closed');
  if (rooms.error) throw dbError('rooms', rooms.error);
  const sessionIds = rooms.data.flatMap((r) => (r.owner_session_id ? [r.owner_session_id] : []));
  if (sessionIds.length === 0) return new Set();
  const sessions = await db
    .from('table_sessions')
    .select('id')
    .in('id', sessionIds)
    .eq('user_id', userId)
    .eq('status', 'active')
    .gt('expires_at', now());
  if (sessions.error) throw dbError('table_sessions', sessions.error);
  const mine = new Set(sessions.data.map((s) => s.id));
  const owned = new Set(
    rooms.data.filter((r) => r.owner_session_id && mine.has(r.owner_session_id)).map((r) => r.id),
  );
  return new Set(jr.data.filter((r) => owned.has(r.room_id)).map((r) => r.id));
}

// The people of these matches still the reader's friends, with no block between them.
async function stillFriends(userId: string, people: string[]): Promise<Set<string>> {
  if (people.length === 0) return new Set();
  const list = people.join(',');
  const [friends, blocks] = await Promise.all([
    db
      .from('friendships')
      .select('user_a, user_b')
      .or(
        `and(user_a.eq.${userId},user_b.in.(${list})),and(user_b.eq.${userId},user_a.in.(${list}))`,
      ),
    db
      .from('blocks')
      .select('blocker_id, blocked_id')
      // A block on a nameless or an anonymous identity leaves a friendship as it is (rule 5).
      .in('scope', ['account', 'profiled'])
      .or(
        `and(blocker_id.eq.${userId},blocked_id.in.(${list})),and(blocked_id.eq.${userId},blocker_id.in.(${list}))`,
      ),
  ]);
  if (friends.error) throw dbError('friendships', friends.error);
  if (blocks.error) throw dbError('blocks', blocks.error);
  const blocked = new Set(blocks.data.flatMap((b) => [b.blocker_id, b.blocked_id]));
  return new Set(
    friends.data
      .map((f) => (f.user_a === userId ? f.user_b : f.user_a))
      .filter((id) => !blocked.has(id)),
  );
}

const FEED_KINDS = new Set(['akis_yanit', 'akis_alinti', 'akis_ifade']);

// The feed's notifications still to be drawn: the post and the reader's own post under it still
// seen by the reader (checked in at the feed, not deleted or hidden, no block with its writer, not
// muted), nobody it names blocked or muted since, and every reaction it names still there.
async function feedOpen(userId: string, rows: Row[]): Promise<Set<string>> {
  const feed = rows.filter((r) => FEED_KINDS.has(r.content.kind) && r.subject.postId);
  if (feed.length === 0) return new Set();
  const named = (r: Row) => [
    ...(r.subject.people ?? []),
    ...(r.subject.personId ? [r.subject.personId] : []),
  ];
  const postsOf = (r: Row) => [
    r.subject.postId ?? '',
    ...(r.subject.ownerPostId ? [r.subject.ownerPostId] : []),
  ];
  const reacted = feed.filter((r) => r.content.kind === 'akis_ifade');
  const [posts, hidden, likes] = await Promise.all([
    db.rpc('push_feed_posts_shown', {
      target_user_id: userId,
      target_post_ids: [...new Set(feed.flatMap(postsOf))],
    }),
    db.rpc('push_feed_people_hidden', {
      target_user_id: userId,
      people: [...new Set(feed.flatMap(named))],
    }),
    reacted.length === 0
      ? Promise.resolve({ data: [], error: null })
      : db
          .from('venue_post_likes')
          .select('post_id, user_id')
          .in('post_id', [...new Set(reacted.map((r) => r.subject.postId ?? ''))]),
  ]);
  if (posts.error) throw dbError('push_feed_posts_shown', posts.error);
  if (hidden.error) throw dbError('push_feed_people_hidden', hidden.error);
  if (likes.error) throw dbError('venue_post_likes', likes.error);
  const shown = new Set(posts.data);
  const gone = new Set(hidden.data);
  const left = new Set(likes.data.map((l) => `${l.post_id}:${l.user_id}`));
  const stillReacted = (r: Row) =>
    r.content.kind !== 'akis_ifade' ||
    (r.subject.people ?? []).every((id) => left.has(`${r.subject.postId ?? ''}:${id}`));
  return new Set(
    feed
      .filter(
        (r) =>
          postsOf(r).every((id) => shown.has(id)) &&
          !named(r).some((id) => gone.has(id)) &&
          stillReacted(r),
      )
      .map((r) => r.id),
  );
}

// The photos still to be shown: the same file the notification named, not hidden since.
async function shownPhotos(rows: Row[]): Promise<Map<string, string>> {
  const people = [
    ...new Set(
      rows.flatMap((r) =>
        r.content.person?.photoPath && r.subject.personId ? [r.subject.personId] : [],
      ),
    ),
  ];
  if (people.length === 0) return new Map();
  const { data, error } = await db
    .from('profiles')
    .select('id, photo_path, photo_hidden_at')
    .in('id', people);
  if (error) throw dbError('profiles', error);
  const current = new Map(data.map((p) => [p.id, p.photo_hidden_at ? null : p.photo_path]));
  const paths = rows.flatMap((r) => {
    const path = r.content.person?.photoPath;
    const personId = r.subject.personId;
    return path && personId && current.get(personId) === path ? [path] : [];
  });
  return await signPhotos(db, paths);
}

// What is still worth drawing: a message not deleted (with its text now), a friend request still
// waiting, an invite still open, a join request the reader still owns, a match with a friend still
// unblocked, a feed notification the reader may still see. The rest leaves the outbox (a withdrawn request, a removed friendship, an answered
// invite, a handed-over table).
async function stillOpen(
  userId: string,
  rows: Row[],
): Promise<{ open: Set<string>; texts: Map<string, string> }> {
  const [texts, requests, invites, joins, friends, feed] = await Promise.all([
    liveMessages(userId, rows),
    pendingIds('friend_requests', refsOf(rows, 'arkadas_istegi')),
    pendingIds('table_invites', refsOf(rows, 'masa_daveti')),
    ownedRequests(userId, refsOf(rows, 'katilma_istegi')),
    stillFriends(
      userId,
      rows.flatMap((r) =>
        r.content.kind === 'arkadas_oldunuz' && r.subject.personId ? [r.subject.personId] : [],
      ),
    ),
    feedOpen(userId, rows),
  ]);
  const keep = (r: Row): boolean => {
    const ref = r.content.ref ?? '';
    switch (r.content.kind) {
      case 'dm':
        return !!r.subject.messageId && texts.has(r.subject.messageId);
      case 'arkadas_istegi':
        return requests.has(ref);
      case 'masa_daveti':
        return invites.has(ref);
      case 'katilma_istegi':
        return joins.has(ref);
      case 'arkadas_oldunuz':
        return !!r.subject.personId && friends.has(r.subject.personId);
      case 'akis_yanit':
      case 'akis_alinti':
      case 'akis_ifade':
        return feed.has(r.id);
      default:
        return true;
    }
  };
  return { open: new Set(rows.filter(keep).map((r) => r.id)), texts };
}

async function fetchItems(userId: string): Promise<PushFetchResponse> {
  const { data, error } = await db
    .from('push_outbox')
    .select('id, content, subject, created_at, expires_at')
    .eq('user_id', userId)
    .gt('expires_at', now())
    .order('created_at', { ascending: false })
    .limit(FETCH_MAX);
  if (error) throw dbError('push_outbox', error);
  const rows = (data as unknown as Row[]).reverse();
  const { open, texts } = await stillOpen(userId, rows);
  const gone = rows.filter((r) => !open.has(r.id)).map((r) => r.id);
  if (gone.length > 0) {
    const dropped = await db.from('push_outbox').delete().eq('user_id', userId).in('id', gone);
    if (dropped.error) throw dbError('push_outbox', dropped.error);
  }
  const kept = rows.filter((r) => open.has(r.id));
  const urls = await shownPhotos(kept);
  const items = kept.map((r): PushItem => {
    const { person, ...content } = r.content;
    const text = r.subject.messageId ? texts.get(r.subject.messageId) : undefined;
    return {
      ...content,
      ...(text !== undefined ? { body: text } : {}),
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
  handle(
    async (
      _req,
      raw,
    ): Promise<PushFetchResponse | PushReplyResponse | PushFeedReplyResponse | PushOkResponse> => {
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

        // A reply from the shade reads the conversation, as answering in the app does. On a feed
        // notification it answers that reply (or replies to that post), as the app's replies page.
        case 'reply': {
          if ('postId' in body) {
            const postId = await replyFromShade(db, userId, body.postId, body.body, body.clientId);
            return { ok: true, postId };
          }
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
    },
    // The phone's own code calls with a device key and no app build (§4.AB).
    { updateGate: false },
  ),
);
