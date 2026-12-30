// Friends (docs/arsiv/SPEC_V2.md §6.2–§6.5, docs/SPEC_V3.md §7.5). Requests and "Arkadaş ekle" start
// from the caller's own history row (historyId) or a profiled venue chat message
// (venueChatMessageId), never from a profile id; they answer { ok: true } whatever happens on
// the other side (swallowed, blocked, declined earlier), except `already_friends`. A decline
// sends nothing anywhere. Removal is silent for the other side.
import { requireUser, serviceClient } from '../_shared/auth.ts';
import { dbError } from '../_shared/db.ts';
import { requireFeature } from '../_shared/features.ts';
import { z } from '../_shared/deps.ts';
import { handle } from '../_shared/http.ts';
import { announce as announceTo, answerFriendRequest } from '../_shared/friendsAnswer.ts';
import { notifyInbox, requireDisplayName } from '../_shared/inbox.ts';
import { notify } from '../_shared/push.ts';
import { friendMatchNotice } from '../_shared/pushContent.ts';
import { signPhotos } from '../_shared/photos.ts';
import type {
  Friend,
  FriendsIncomingResponse,
  FriendsListResponse,
  FriendsMutualResponse,
  FriendsSentResponse,
  FriendsAddResponse,
  FriendsFindResponse,
  FriendsHistoryPhotosResponse,
  FriendsMarksResponse,
  FriendsOkResponse,
  FriendsRequest,
  NotificationItem,
  NotificationsResponse,
} from '../_shared/pure/api/friends.ts';
import { ageOn, istanbulToday, parseIsoDate } from '../_shared/pure/age.ts';
import {
  CAPSULE_MARKS,
  CAPSULE_MARKS_DAILY_MAX,
  toMarkTotals,
} from '../_shared/pure/capsuleMarks.ts';
import { REPORT_REASONS } from '../_shared/pure/chat.ts';
import { AppError } from '../_shared/pure/errors.ts';
import { matchPushRecipient, MUTUAL_FRIENDS_SHOWN } from '../_shared/pure/friends.ts';
import { inviteState, isUnseen } from '../_shared/pure/notifications.ts';
import { friendMatchPush, PUSH_PREFERENCE } from '../_shared/pure/push.ts';
import { BROADCAST } from '../_shared/pure/rooms.ts';
import { USERNAME_FINDS_DAILY, usernameOf } from '../_shared/pure/username.ts';
import { VENUE_CHAT } from '../_shared/pure/venueChat.ts';

const Body: z.ZodType<FriendsRequest> = z.union([
  z.object({ action: z.literal('list') }),
  z.strictObject({ action: z.literal('request'), historyId: z.uuid() }),
  z.strictObject({ action: z.literal('request'), venueChatMessageId: z.uuid() }),
  // The district chat's (docs/SPEC_V4.md §4.V): the same kind of request, named after the district.
  z.strictObject({ action: z.literal('request'), districtChatMessageId: z.uuid() }),
  z.strictObject({ action: z.literal('request'), venuePostId: z.uuid() }),
  z.strictObject({ action: z.literal('request'), dmMessageId: z.uuid() }),
  z.strictObject({ action: z.literal('request'), venueReactionRef: z.uuid() }),
  z.strictObject({ action: z.literal('request'), usernameRef: z.uuid() }),
  z.strictObject({ action: z.literal('request'), lobbyRoomId: z.uuid() }),
  z.strictObject({ action: z.literal('find-username'), username: z.string().max(100) }),
  z.object({ action: z.literal('incoming') }),
  z.object({ action: z.literal('respond'), requestId: z.uuid(), accept: z.boolean() }),
  z.object({ action: z.literal('add-from-room'), historyId: z.uuid() }),
  z.object({ action: z.literal('withdraw-add'), historyId: z.uuid() }),
  z.strictObject({
    action: z.literal('mark'),
    historyId: z.uuid(),
    mark: z.enum(CAPSULE_MARKS),
  }),
  z.strictObject({ action: z.literal('marks') }),
  z.object({
    action: z.literal('remove'),
    publicId: z.uuid(),
    report: z.enum(REPORT_REASONS).optional(),
  }),
  z.object({ action: z.literal('notifications') }),
  z.strictObject({ action: z.literal('mutual'), publicId: z.uuid() }),
  z.strictObject({ action: z.literal('sent') }),
  z.strictObject({ action: z.literal('withdraw'), sentId: z.uuid() }),
  z.strictObject({ action: z.literal('history-photos') }),
]);

const db = serviceClient();
const announce = (userId: string, result: Parameters<typeof announceTo>[2]) =>
  announceTo(db, userId, result);

// Requests from the venue chat: name, age and photo of the sender (S6); no public_id, no alias.
async function incoming(userId: string): Promise<FriendsIncomingResponse> {
  const { data, error } = await db.rpc('friends_incoming_venue_chat', { target_user_id: userId });
  if (error) throw dbError('friends_incoming_venue_chat', error);
  const urls = await signPhotos(
    db,
    data.map((r) => r.photo_path).filter((p): p is string => !!p),
  );
  const today = istanbulToday(new Date());
  return {
    requests: data.map((r) => {
      const born = r.birth_date ? parseIsoDate(r.birth_date) : null;
      return {
        requestId: r.request_id,
        venueName: r.venue_name,
        displayName: r.display_name,
        age: born ? ageOn(born, today) : null,
        photoUrl: r.photo_path ? (urls.get(r.photo_path) ?? null) : null,
        createdAt: r.created_at,
      };
    }),
  };
}

// The bell's list (docs/SPEC_V4.md §4.G): my_notifications's rows with their photos signed and the
// age instead of the birth date; new after the list was last opened.
async function notifications(userId: string): Promise<NotificationsResponse> {
  const [rows, seen] = await Promise.all([
    db.rpc('my_notifications', { target_user_id: userId }),
    db.from('profiles').select('notifications_seen_at').eq('id', userId).maybeSingle(),
  ]);
  if (rows.error) throw dbError('my_notifications', rows.error);
  if (seen.error) throw dbError('profiles', seen.error);
  const seenAt = seen.data?.notifications_seen_at ?? null;
  const urls = await signPhotos(
    db,
    rows.data.map((r) => r.photo_path).filter((p): p is string => !!p),
  );
  const today = istanbulToday(new Date());
  const now = Date.now();
  const items = rows.data.flatMap((r): NotificationItem[] => {
    const base = { createdAt: r.created_at, isNew: isUnseen(r.created_at, seenAt) };
    const photoUrl = r.photo_path ? (urls.get(r.photo_path) ?? null) : null;
    const born = r.birth_date ? parseIsoDate(r.birth_date) : null;
    switch (r.kind) {
      case 'request':
        if (!r.item_id) return [];
        return [
          {
            ...base,
            kind: 'request',
            requestId: r.item_id,
            state: r.status === 'accepted' ? 'accepted' : 'pending',
            source: r.source === 'venue_chat' ? 'venue_chat' : 'encounter',
            venueName: r.venue_name,
            historyId: r.history_id,
            otherAlias: r.other_alias,
            displayName: r.display_name,
            age: born ? ageOn(born, today) : null,
            photoUrl,
            publicId: r.public_id,
          },
        ];
      case 'accepted':
        if (!r.item_id || !r.public_id) return [];
        return [
          {
            ...base,
            kind: 'accepted',
            requestId: r.item_id,
            publicId: r.public_id,
            displayName: r.display_name,
            photoUrl,
          },
        ];
      case 'match':
        if (!r.public_id) return [];
        return [
          { ...base, kind: 'match', publicId: r.public_id, displayName: r.display_name, photoUrl },
        ];
      case 'invite':
        if (!r.item_id || !r.public_id || !r.expires_at) return [];
        return [
          {
            ...base,
            kind: 'invite',
            inviteId: r.item_id,
            state: inviteState(r.status ?? 'pending', r.expires_at, now),
            publicId: r.public_id,
            displayName: r.display_name,
            photoUrl,
            tableName: r.room_name,
            phones: r.phones ?? 0,
            expiresAt: r.expires_at,
          },
        ];
      default:
        return [];
    }
  });
  return { notifications: items, unseen: items.filter((i) => i.isNew).length };
}

async function list(userId: string): Promise<FriendsListResponse> {
  const { data, error } = await db.rpc('friends_of', { viewer: userId });
  if (error) throw dbError('friends_of', error);
  const urls = await signPhotos(
    db,
    data.map((f) => f.photo_path).filter((p): p is string => !!p),
  );
  const friends: Friend[] = data.map((f) => ({
    publicId: f.public_id,
    displayName: f.display_name,
    photoUrl: f.photo_path ? (urls.get(f.photo_path) ?? null) : null,
    since: f.since,
    threadId: f.thread_id,
    lastMessageAt: f.last_message_at,
    unread: f.unread,
  }));
  return { friends };
}

// Rule 4: only on a friend's profile. Not a friend, blocked or unknown: the same empty answer.
async function mutual(userId: string, publicId: string): Promise<FriendsMutualResponse> {
  const { data, error } = await db.rpc('friends_mutual', {
    viewer: userId,
    target_public_id: publicId,
  });
  if (error) throw dbError('friends_mutual', error);
  const shown = data.slice(0, MUTUAL_FRIENDS_SHOWN);
  const urls = await signPhotos(
    db,
    shown.map((f) => f.photo_path).filter((p): p is string => !!p),
  );
  return {
    count: data.length,
    friends: shown.map((f) => ({
      publicId: f.public_id,
      displayName: f.display_name,
      photoUrl: f.photo_path ? (urls.get(f.photo_path) ?? null) : null,
    })),
  };
}

// "Gönderdiğin": the caller's presses, every one waiting (rule 5).
// "Arkadaş ekle" (§4.AN). The searched text goes to no log or event.
async function findUsername(userId: string, raw: string): Promise<FriendsFindResponse> {
  const username = usernameOf(raw);
  if (!username) return { found: null };
  const { data, error } = await db.rpc('username_find', {
    viewer: userId,
    target_name: username,
    daily_max: USERNAME_FINDS_DAILY,
  });
  if (error) throw dbError('username_find', error);
  const row = data[0];
  if (row?.outcome === 'rate_limited') throw new AppError('rate_limited', 'Too many searches.');
  if (row?.outcome !== 'found') return { found: null };
  const urls = await signPhotos(db, row.photo_path ? [row.photo_path] : []);
  return {
    found: {
      ref: row.ref,
      username,
      displayName: row.display_name,
      photoUrl: row.photo_path ? (urls.get(row.photo_path) ?? null) : null,
      requested: row.requested,
      ...(row.friend_public_id ? { friendPublicId: row.friend_public_id } : {}),
    },
  };
}

async function sent(userId: string): Promise<FriendsSentResponse> {
  const { data, error } = await db.rpc('friends_sent', { viewer: userId });
  if (error) throw dbError('friends_sent', error);
  return { sent: data.map((p) => ({ id: p.id, name: p.to_name, sentAt: p.sent_at })) };
}

// Oyun geçmişi's profiled people (rule 4): the photo of each of the caller's own records.
async function historyPhotos(userId: string): Promise<FriendsHistoryPhotosResponse> {
  const { data, error } = await db.rpc('history_photos_for', { target_user_id: userId });
  if (error) throw dbError('history_photos_for', error);
  const urls = await signPhotos(db, [...new Set(data.map((r) => r.photo_path))]);
  return {
    photos: data.flatMap((r) => {
      const photoUrl = urls.get(r.photo_path);
      return photoUrl ? [{ historyId: r.history_id, photoUrl }] : [];
    }),
  };
}

Deno.serve(
  handle(
    async (
      req,
      raw,
    ): Promise<
      | FriendsListResponse
      | FriendsMutualResponse
      | FriendsSentResponse
      | FriendsHistoryPhotosResponse
      | FriendsFindResponse
      | FriendsIncomingResponse
      | FriendsOkResponse
      | FriendsMarksResponse
      | FriendsAddResponse
      | NotificationsResponse
    > => {
      const body = Body.parse(raw);
      const user = await requireUser(req, db);

      switch (body.action) {
        case 'list':
          return await list(user.id);

        case 'notifications':
          return await notifications(user.id);

        case 'mutual':
          return await mutual(user.id, body.publicId);

        case 'sent':
          return await sent(user.id);

        case 'find-username':
          return await findUsername(user.id, body.username);

        case 'history-photos':
          return await historyPhotos(user.id);

        // "Geri çek": the same answer whatever happened. The person whose waiting request went
        // reads their inbox again; nothing says why.
        case 'withdraw': {
          const { data, error } = await db.rpc('friends_withdraw', {
            target_user_id: user.id,
            target_press_id: body.sentId,
          });
          if (error) throw dbError('friends_withdraw', error);
          if (data) notifyInbox([data], BROADCAST.friendRequest);
          return { ok: true };
        }

        case 'incoming':
          return await incoming(user.id);

        case 'request': {
          await requireDisplayName(db, user.id);
          const { data, error } =
            'venueChatMessageId' in body
              ? await db.rpc('friends_request_venue_chat', {
                  target_user_id: user.id,
                  target_message_id: body.venueChatMessageId,
                  daily_max: VENUE_CHAT.dailyFriendRequests,
                })
              : 'districtChatMessageId' in body
                ? await db.rpc('friends_request_district_chat', {
                    target_user_id: user.id,
                    target_message_id: body.districtChatMessageId,
                    daily_max: VENUE_CHAT.dailyFriendRequests,
                  })
                : 'venuePostId' in body
                  ? await db.rpc('friends_request_venue_post', {
                      target_user_id: user.id,
                      target_post_id: body.venuePostId,
                      daily_max: VENUE_CHAT.dailyFriendRequests,
                    })
                  : 'venueReactionRef' in body
                    ? await db.rpc('friends_request_venue_reaction', {
                        target_user_id: user.id,
                        target_ref: body.venueReactionRef,
                        daily_max: VENUE_CHAT.dailyFriendRequests,
                      })
                    : 'dmMessageId' in body
                      ? await db.rpc('friends_request_shared_profile', {
                          target_user_id: user.id,
                          target_message_id: body.dmMessageId,
                          daily_max: VENUE_CHAT.dailyFriendRequests,
                        })
                      : 'usernameRef' in body
                        ? await db.rpc('friends_request_username', {
                            target_user_id: user.id,
                            target_ref: body.usernameRef,
                            daily_max: VENUE_CHAT.dailyFriendRequests,
                          })
                        : 'lobbyRoomId' in body
                          ? await db.rpc('friends_request_lobby', {
                              target_user_id: user.id,
                              target_room_id: body.lobbyRoomId,
                              daily_max: VENUE_CHAT.dailyFriendRequests,
                            })
                          : await db.rpc('friends_request', {
                              target_user_id: user.id,
                              target_history_id: body.historyId,
                            });
          if (error) throw dbError('friends_request', error);
          const result = data[0];
          if (result?.outcome === 'already_friends') {
            throw new AppError('already_friends', 'Already friends.');
          }
          announce(user.id, result);
          return { ok: true };
        }

        case 'respond':
          await answerFriendRequest(db, user.id, body.requestId, body.accept);
          return { ok: true };

        case 'add-from-room': {
          await requireDisplayName(db, user.id);
          const { data, error } = await db.rpc('friends_add_from_room', {
            target_user_id: user.id,
            target_history_id: body.historyId,
          });
          if (error) throw dbError('friends_add_from_room', error);
          const result = data[0];
          announce(user.id, result);
          // K-70: the match is told to the first presser; the second sees it in this answer. A
          // friendship from before comes back as 'ok' (rule 4): an anonymous friend stays unnamed.
          const recipient = matchPushRecipient(result?.outcome, result?.other_user_id);
          if (recipient) {
            notify(db, recipient, {
              preference: PUSH_PREFERENCE.friend_match,
              legacy: friendMatchPush(),
              content: () => friendMatchNotice(db, user.id),
            });
          }
          return {
            ok: true,
            friends:
              result?.outcome === 'friendship_created' || result?.outcome === 'already_matched',
          };
        }

        // K-67: nothing goes to the other side, whatever the outcome.
        case 'withdraw-add': {
          const { data, error } = await db.rpc('friends_withdraw_add', {
            target_user_id: user.id,
            target_history_id: body.historyId,
          });
          if (error) throw dbError('friends_withdraw_add', error);
          return { ok: true, friends: data === 'already_matched' };
        }

        // Kanki izleri (deneme özelliği `capsule_marks`): silent, the same answer whatever happens.
        case 'mark': {
          requireFeature('capsule_marks');
          const { error } = await db.rpc('capsule_mark_give', {
            target_user_id: user.id,
            target_history_id: body.historyId,
            new_mark: body.mark,
            daily_max: CAPSULE_MARKS_DAILY_MAX,
          });
          if (error) throw dbError('capsule_mark_give', error);
          return { ok: true };
        }

        case 'marks': {
          requireFeature('capsule_marks');
          const { data, error } = await db.rpc('capsule_marks_of', { target_user_id: user.id });
          if (error) throw dbError('capsule_marks_of', error);
          return { marks: toMarkTotals(data) };
        }

        case 'remove': {
          const { error } = await db.rpc('friends_remove', {
            target_user_id: user.id,
            target_public_id: body.publicId,
            report_reason: body.report,
          });
          if (error) throw dbError('friends_remove', error);
          return { ok: true };
        }
      }
    },
  ),
);
