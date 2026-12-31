// Tables and their people (docs/SPEC_V4.md §4.E): create, the lobby, "Katıl" and "Bu masadayım",
// leaving and ending. The SQL functions do the locked state transitions; this handler validates,
// maps errors, and sends data-free broadcasts and pushes. Nothing sent to a requester depends on a
// decline: no broadcast, no push, no response field (rule 5). Every change of a table is announced
// on the venue channel: the lobby and the running tables are one read (venue_tables). The frame of
// the table's games (§4.F): votes, the pre-game page, its picks, ending and leaving a game; the
// table's people see each change as a change of its row. Today's app's game proposals and "Masanla
// oyna" answer update_required; the games come back with 4.6. The table invite (§4.G, step 4.7):
// the owner invites a friend, who gets it only when checked in at the same venue; the owner's answer
// never says who did (K-2), and a decline reaches nobody.
import { requireUser, serviceClient } from '../_shared/auth.ts';
import { inBackground } from '../_shared/background.ts';
import { broadcast } from '../_shared/broadcast.ts';
import { reachablePhotoUrl, signPhotos } from '../_shared/photos.ts';
import { loadProfanity } from '../_shared/profanity.ts';
import { checkLobbyWords, OPENER_PHOTOS_MAX } from '../_shared/pure/lobbyWords.ts';
import { dbError } from '../_shared/db.ts';
import { z } from '../_shared/deps.ts';
import { requireGameFeature } from '../_shared/features.ts';
import { handle } from '../_shared/http.ts';
import { notifyInbox } from '../_shared/inbox.ts';
import { AppError } from '../_shared/pure/errors.ts';
import { lobbyChanged } from '../_shared/lobby.ts';
import { dropFromOutbox, notify } from '../_shared/push.ts';
import { inviteNotice, joinAcceptedNotice, joinRequestNotice } from '../_shared/pushContent.ts';
import { addTestBots, removeTestBots, testBots } from '../_shared/testBots.ts';
import { broadcastVenueChat } from '../_shared/venueChatBroadcast.ts';
import { VENUE_CHAT_BROADCAST } from '../_shared/pure/venueChat.ts';
import { TABLE_CALL } from '../_shared/pure/tableCall.ts';
import type {
  CallResponse,
  CreateRoomResponse,
  OpenerPhotosResponse,
  RequestJoinResponse,
  RequestProfileResponse,
  RerollNameResponse,
  RoomsOkResponse,
  RoomsRequest,
  SetIconResponse,
  TestBotsResponse,
} from '../_shared/pure/api/rooms.ts';
import { ageOn, istanbulToday, parseIsoDate } from '../_shared/pure/age.ts';
import { isTableGame, PICKS } from '../_shared/pure/gameFrame.ts';
import { PHOTO_BUCKET, PHOTO_URL_SECONDS } from '../_shared/pure/profile.ts';
import {
  invitePush,
  joinAcceptedPush,
  joinRequestPush,
  PUSH_PREFERENCE,
} from '../_shared/pure/push.ts';
import {
  BROADCAST,
  GAME_TAGS,
  INTENTS,
  JOIN_REQUEST_TTL_SECONDS,
  MAX_JOIN_REQUESTS_PER_HOUR,
  PROPOSABLE_CONCEPTS,
  sessionChannel,
} from '../_shared/pure/rooms.ts';
import { SAHTEKAR } from '../_shared/pure/sahtekar.ts';
import {
  isTableIcon,
  MAX_TABLE_INVITES_PER_HOUR,
  MAX_TABLE_PHONES,
  TABLE_INVITE_TTL_SECONDS,
  TABLE_NAME_REROLLS,
} from '../_shared/pure/tables.ts';

// Today's app's proposal fields, parsed so that it hears update_required rather than bad_request.
const Players = z.number().int().min(1).max(SAHTEKAR.maxPerTable);

const Body: z.ZodType<RoomsRequest> = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('create'),
    open: z.boolean().optional(),
    intent: z.enum(INTENTS).optional(),
    gameTag: z.enum(GAME_TAGS).optional(),
    profiled: z.boolean().optional(),
    icon: z.string().refine(isTableIcon).optional(),
    showOwner: z.boolean().optional(),
    words: z.string().max(200).optional(),
  }),
  z.object({ action: z.literal('create-solo') }),
  z.object({
    action: z.literal('set-visibility'),
    roomId: z.uuid(),
    open: z.boolean(),
    intent: z.enum(INTENTS).optional(),
    gameTag: z.enum(GAME_TAGS).optional(),
    showOwner: z.boolean().optional(),
    words: z.string().max(200).optional(),
  }),
  z.strictObject({
    action: z.literal('opener-photos'),
    roomIds: z.array(z.uuid()).min(1).max(OPENER_PHOTOS_MAX),
  }),
  z.object({ action: z.literal('call'), roomId: z.uuid(), calling: z.boolean() }),
  z.object({
    action: z.literal('set-icon'),
    roomId: z.uuid(),
    icon: z.string().refine(isTableIcon),
  }),
  z.object({ action: z.literal('reroll-name'), roomId: z.uuid() }),
  z.object({
    action: z.literal('request-join'),
    roomId: z.uuid(),
    asMember: z.boolean().optional(),
    profiled: z.boolean().optional(),
  }),
  z.object({ action: z.literal('respond'), requestId: z.uuid(), accept: z.boolean() }),
  z.object({
    action: z.literal('propose-game'),
    roomId: z.uuid(),
    concept: z.enum(PROPOSABLE_CONCEPTS),
    players: Players.optional(),
  }),
  z.object({
    action: z.literal('answer-game'),
    roomId: z.uuid(),
    accept: z.boolean(),
    players: Players.optional(),
  }),
  z.object({
    action: z.literal('vote'),
    roomId: z.uuid(),
    concept: z.string().refine(isTableGame).nullable(),
  }),
  z.object({
    action: z.literal('open-game'),
    roomId: z.uuid(),
    concept: z.string().refine(isTableGame),
    again: z.boolean().optional(),
  }),
  z.object({ action: z.literal('pick'), roomId: z.uuid(), pick: z.enum(PICKS).nullable() }),
  z.object({ action: z.literal('shuffle'), roomId: z.uuid() }),
  z.object({ action: z.literal('end-game'), roomId: z.uuid() }),
  z.object({ action: z.literal('leave-game'), roomId: z.uuid() }),
  z.object({ action: z.literal('end') }),
  z.object({ action: z.literal('leave'), roomId: z.uuid() }),
  z.object({ action: z.literal('remove'), roomId: z.uuid(), sessionId: z.uuid() }),
  z.object({ action: z.literal('request-profile'), requestId: z.uuid() }),
  z.object({ action: z.literal('invite'), roomId: z.uuid(), friendPublicId: z.uuid() }),
  z.object({ action: z.literal('answer-invite'), inviteId: z.uuid(), accept: z.boolean() }),
  z.object({ action: z.literal('test-bots'), roomId: z.uuid() }),
  z.object({
    action: z.literal('add-bots'),
    roomId: z.uuid(),
    count: z
      .number()
      .int()
      .min(1)
      .max(MAX_TABLE_PHONES - 1),
  }),
  z.object({ action: z.literal('remove-bots'), roomId: z.uuid() }),
]);

const db = serviceClient();

// The request card's profile (docs/SPEC_V3.md §23.E): the name, the age and the photo of a
// requester who sat down profiled, for the owner who answers while the request waits.
// Everything else answers not_found alike; nothing in the answer names the account (rule 4).
async function requestProfile(userId: string, requestId: string): Promise<RequestProfileResponse> {
  const owner = await db.rpc('rooms_request_profile_owner', {
    target_user_id: userId,
    target_request_id: requestId,
  });
  if (owner.error) throw dbError('rooms_request_profile_owner', owner.error);
  if (!owner.data) throw new AppError('not_found', 'Request not found.');
  const { data, error } = await db
    .from('profiles')
    .select('display_name, birth_date, photo_path, photo_hidden_at')
    .eq('id', owner.data)
    .single();
  if (error) throw dbError('profiles', error);
  const born = data.birth_date ? parseIsoDate(data.birth_date) : null;
  let photoUrl: string | null = null;
  if (data.photo_path && !data.photo_hidden_at) {
    const signed = await db.storage
      .from(PHOTO_BUCKET)
      .createSignedUrl(data.photo_path, PHOTO_URL_SECONDS);
    if (signed.error) throw new Error(`storage sign failed (${signed.error.message})`);
    photoUrl = reachablePhotoUrl(signed.data.signedUrl);
  }
  return {
    displayName: data.display_name,
    age: born ? ageOn(born, istanbulToday(new Date())) : null,
    photoUrl,
  };
}

// "Lobide beni göster" and the owner's words (docs/SPEC_V4.md §4.AO), checked before they are
// written. An app that sends neither opens a nameless table.
async function cardOf(body: { showOwner?: boolean | undefined; words?: string | undefined }) {
  const card = { show_owner: body.showOwner ?? false };
  if (!body.words) return card;
  const check = checkLobbyWords(body.words, await loadProfanity(db));
  if (!check.ok) {
    if (check.reason === 'contact') {
      throw new AppError('contact_not_allowed', 'Words contain contact details.');
    }
    if (check.reason === 'profanity') {
      throw new AppError('profanity_rejected', 'Words contain inappropriate language.');
    }
    throw new AppError('message_invalid', 'Words must be at most 40 characters.');
  }
  return check.value ? { ...card, new_words: check.value } : card;
}

async function userOfSession(sessionId: string): Promise<string> {
  const session = await db.from('table_sessions').select('user_id').eq('id', sessionId).single();
  if (session.error) throw dbError('table_sessions', session.error);
  return session.data.user_id;
}

// A new request reaches the table's owner: the card on its check-in's channel, then the push.
async function tellOwner(request: {
  id: string;
  room_id: string;
  requester_phones: number;
  expires_at: string;
}): Promise<void> {
  const room = await db.from('rooms').select('owner_session_id').eq('id', request.room_id).single();
  if (room.error) throw dbError('rooms', room.error);
  const ownerSessionId = room.data.owner_session_id;
  await Promise.all([
    broadcast(sessionChannel(ownerSessionId), BROADCAST.joinRequest),
    userOfSession(ownerSessionId).then((owner) =>
      notify(db, owner, {
        preference: null,
        legacy: joinRequestPush(request.requester_phones),
        content: () => joinRequestNotice(db, request.id),
        expiresAt: request.expires_at,
      }),
    ),
  ]);
}

Deno.serve(
  handle(
    async (
      req,
      raw,
    ): Promise<
      | CallResponse
      | CreateRoomResponse
      | OpenerPhotosResponse
      | RequestJoinResponse
      | RequestProfileResponse
      | RoomsOkResponse
      | SetIconResponse
      | RerollNameResponse
      | TestBotsResponse
    > => {
      const body = Body.parse(raw);
      const user = await requireUser(req, db);

      switch (body.action) {
        // "Masa kur" (§4.E): in the lobby unless `open: false`. The seat's identity is the
        // check-in's (photo_required comes from the database).
        case 'create': {
          const { data, error } = await db.rpc('rooms_create', {
            target_user_id: user.id,
            in_lobby: body.open ?? true,
            ...(body.intent ? { new_intent: body.intent } : {}),
            ...(body.gameTag ? { new_game_tag: body.gameTag } : {}),
            ...(body.icon ? { new_icon: body.icon } : {}),
            ...(await cardOf(body)),
          });
          if (error) throw dbError('rooms_create', error);
          lobbyChanged(data);
          return { roomId: data.id };
        }

        // "Masanı lobiye aç" and "Lobiden çek": only the owner.
        case 'set-visibility': {
          const { data, error } = await db.rpc('rooms_set_visibility', {
            target_user_id: user.id,
            target_room_id: body.roomId,
            in_lobby: body.open,
            ...(body.intent ? { new_intent: body.intent } : {}),
            ...(body.gameTag ? { new_game_tag: body.gameTag } : {}),
            ...(body.open ? await cardOf(body) : {}),
          });
          if (error) throw dbError('rooms_set_visibility', error);
          lobbyChanged(data);
          return { ok: true };
        }

        case 'opener-photos': {
          const { data, error } = await db.rpc('lobby_opener_photos', {
            viewer: user.id,
            room_ids: body.roomIds,
          });
          if (error) throw dbError('lobby_opener_photos', error);
          const urls = await signPhotos(
            db,
            data.map((o) => o.photo_path),
          );
          return {
            photos: data.flatMap((o) => {
              const photoUrl = urls.get(o.photo_path);
              return photoUrl ? [{ roomId: o.room_id, photoUrl }] : [];
            }),
          };
        }

        // "Oyuncu aranıyor" (docs/SPEC_V4.md §4.AG): only the owner. The venue chat reads its page
        // again on the data-free broadcast; the line names no one (rule 4).
        case 'call': {
          const before = await db
            .from('rooms')
            .select('call_ends_at')
            .eq('id', body.roomId)
            .maybeSingle();
          if (before.error) throw dbError('rooms', before.error);
          const { data, error } = await db.rpc('rooms_call', {
            target_user_id: user.id,
            target_room_id: body.roomId,
            calling: body.calling,
            ttl_seconds: TABLE_CALL.ttlSeconds,
            cooldown_seconds: TABLE_CALL.cooldownSeconds,
          });
          if (error) throw dbError('rooms_call', error);
          if (before.data?.call_ends_at !== data.call_ends_at) {
            inBackground(broadcastVenueChat(db, data.venue_id, VENUE_CHAT_BROADCAST));
          }
          const stands = !!data.call_ends_at && Date.parse(data.call_ends_at) > Date.now();
          return { callEndsAt: stands ? data.call_ends_at : null };
        }

        // docs/SPEC_V4.md §4.E (K-45, K-59): only the owner; the name stays.
        case 'set-icon': {
          const before = await db.from('rooms').select('icon').eq('id', body.roomId).maybeSingle();
          if (before.error) throw dbError('rooms', before.error);
          const { data, error } = await db.rpc('rooms_set_icon', {
            target_user_id: user.id,
            target_room_id: body.roomId,
            new_icon: body.icon,
          });
          if (error) throw dbError('rooms_set_icon', error);
          // A change is news to the venue (the lobby and the running tables both show the icon);
          // the same icon again changes nothing.
          if (before.data?.icon !== data.icon) lobbyChanged(data);
          // The table is called by its icon (K-76).
          return { icon: data.icon ?? body.icon, name: data.name ?? '' };
        }

        // Only the owner, TABLE_NAME_REROLLS times per table; the icon stays.
        case 'reroll-name': {
          const { data, error } = await db.rpc('rooms_reroll_name', {
            target_user_id: user.id,
            target_room_id: body.roomId,
            max_rerolls: TABLE_NAME_REROLLS,
          });
          if (error) throw dbError('rooms_reroll_name', error);
          lobbyChanged(data);
          return {
            name: data.name ?? '',
            rerollsLeft: Math.max(TABLE_NAME_REROLLS - data.name_rerolls, 0),
          };
        }

        // Today's app: "Masanla oyna" and the game proposals of the side model.
        case 'create-solo':
        case 'propose-game':
        case 'answer-game':
          throw new AppError('update_required', 'This version of the app is too old. Update it.');

        // "Katıl" or "Bu masadayım" (asMember); the owner hears of it.
        case 'request-join': {
          const { data, error } = await db.rpc('rooms_request_join', {
            target_user_id: user.id,
            target_room_id: body.roomId,
            ttl_seconds: JOIN_REQUEST_TTL_SECONDS,
            max_per_hour: MAX_JOIN_REQUESTS_PER_HOUR,
            as_member: body.asMember === true,
          });
          if (error) throw dbError('rooms_request_join', error);
          // Refused across a block or after a removal: the asker sees an ordinary request, the
          // owner hears nothing (rule 5).
          // The owner hears of the others after the answer, which so takes as long either way.
          if (data.status === 'pending') inBackground(tellOwner(data));
          return { requestId: data.id, expiresAt: data.expires_at };
        }

        case 'respond': {
          const { data, error } = await db.rpc('rooms_respond', {
            target_user_id: user.id,
            target_request_id: body.requestId,
            accept: body.accept,
          });
          if (error) throw dbError('rooms_respond', error);
          // Answered: the request leaves the owner's waiting notifications.
          inBackground(dropFromOutbox(db, user.id, `join:${body.requestId}`));

          // The accept could not seat the requester (gone, cannot sit, a block): one answer for all,
          // and the request is over (rule 5).
          if (body.accept && data.status !== 'accepted') {
            throw new AppError('request_expired', 'The request is over.');
          }

          // A decline sends nothing anywhere (rule 5): the requester learns at expires_at.
          if (data.status === 'accepted') {
            const room = await db
              .from('rooms')
              .select('id, venue_id')
              .eq('id', data.room_id)
              .single();
            if (room.error) throw dbError('rooms', room.error);
            lobbyChanged(room.data);
            inBackground(
              broadcast(sessionChannel(data.requester_session_id), BROADCAST.joinAccepted),
            );
            inBackground(
              userOfSession(data.requester_session_id).then((requester) =>
                notify(db, requester, {
                  preference: null,
                  legacy: joinAcceptedPush(),
                  content: () => joinAcceptedNotice(db, data.id, data.room_id),
                }),
              ),
            );
            // A "Katıl" from a table moved its people in the same transaction (their joined_at is
            // the accept's now(), as responded_at is) and closed it: each moved person hears of the
            // accept as the requester does.
            if (data.requester_room_id) {
              const moved = await db
                .from('room_members')
                .select('session_id')
                .eq('room_id', data.room_id)
                .eq('joined_at', data.responded_at ?? '')
                .neq('session_id', data.requester_session_id);
              if (moved.error) throw dbError('room_members', moved.error);
              for (const m of moved.data) {
                inBackground(broadcast(sessionChannel(m.session_id), BROADCAST.joinAccepted));
              }
            }
          }
          return { ok: true };
        }

        // The frame of the games (§4.F). A vote is a suggestion; only the owner opens a game.
        case 'vote': {
          requireGameFeature(body.concept);
          const { error } = await db.rpc('rooms_vote', {
            target_user_id: user.id,
            target_room_id: body.roomId,
            ...(body.concept ? { new_concept: body.concept } : {}),
          });
          if (error) throw dbError('rooms_vote', error);
          return { ok: true };
        }

        case 'open-game': {
          requireGameFeature(body.concept);
          const { error } = await db.rpc('rooms_open_game', {
            target_user_id: user.id,
            target_room_id: body.roomId,
            new_concept: body.concept,
            same_picks: body.again === true,
          });
          if (error) throw dbError('rooms_open_game', error);
          return { ok: true };
        }

        case 'pick': {
          const { error } = await db.rpc('rooms_pick', {
            target_user_id: user.id,
            target_room_id: body.roomId,
            ...(body.pick ? { new_pick: body.pick } : {}),
          });
          if (error) throw dbError('rooms_pick', error);
          return { ok: true };
        }

        case 'shuffle': {
          const { error } = await db.rpc('rooms_shuffle', {
            target_user_id: user.id,
            target_room_id: body.roomId,
          });
          if (error) throw dbError('rooms_shuffle', error);
          return { ok: true };
        }

        // "Oyunu bitir": the owner only; the game ends for everyone.
        case 'end-game': {
          const { error } = await db.rpc('rooms_end_game', {
            target_user_id: user.id,
            target_room_id: body.roomId,
          });
          if (error) throw dbError('rooms_end_game', error);
          return { ok: true };
        }

        // "Oyundan çık": the person stays at the table, watching.
        case 'leave-game': {
          const { error } = await db.rpc('rooms_leave_game', {
            target_user_id: user.id,
            target_room_id: body.roomId,
          });
          if (error) throw dbError('rooms_leave_game', error);
          return { ok: true };
        }

        // "Masayı bitir" (§4.E): the owner only (not_owner); the table closes for everyone and its
        // pairs get their records (K-66).
        case 'end': {
          const { data, error } = await db.rpc('rooms_end', { target_user_id: user.id });
          if (error) throw dbError('rooms_end', error);
          if (data?.id) lobbyChanged(data);
          return { ok: true };
        }

        // "Masadan ayrıl" (K-13): the person leaves; an owner hands the table to the earliest
        // person there; the last person's leaving closes it.
        case 'leave': {
          const { data, error } = await db.rpc('rooms_leave', {
            target_user_id: user.id,
            target_room_id: body.roomId,
          });
          if (error) throw dbError('rooms_leave', error);
          lobbyChanged(data);
          return { ok: true };
        }

        // "Masadan çıkar" (§4.E, K-88): the owner takes a person off without a block. The same
        // announcement as rooms/leave and a block (rule 5); the person reads why with
        // room_exit_removed.
        case 'remove': {
          const { data, error } = await db.rpc('rooms_remove', {
            target_user_id: user.id,
            target_room_id: body.roomId,
            target_session_id: body.sessionId,
          });
          if (error) throw dbError('rooms_remove', error);
          lobbyChanged(data);
          return { ok: true };
        }

        case 'request-profile':
          return await requestProfile(user.id, body.requestId);

        // Only a friend checked in at the same venue gets it; the answer is the same for every
        // invite (K-2). The push and the inbox event go after the response.
        case 'invite': {
          const { data, error } = await db.rpc('rooms_invite', {
            target_user_id: user.id,
            target_room_id: body.roomId,
            friend_public_id: body.friendPublicId,
            ttl_seconds: TABLE_INVITE_TTL_SECONDS,
            hourly_max: MAX_TABLE_INVITES_PER_HOUR,
          });
          if (error) throw dbError('rooms_invite', error);
          for (const invite of data) {
            notifyInbox([invite.to_user_id], BROADCAST.tableInvite);
            notify(db, invite.to_user_id, {
              preference: PUSH_PREFERENCE.table_invite,
              legacy: invitePush(),
              content: () => inviteNotice(db, invite.id),
              expiresAt: invite.expires_at,
            });
          }
          return { ok: true };
        }

        // A decline sends nothing anywhere; joining changes the venue's tables.
        case 'answer-invite': {
          const { data, error } = await db.rpc('rooms_answer_invite', {
            target_user_id: user.id,
            target_invite_id: body.inviteId,
            accept: body.accept,
          });
          if (error) throw dbError('rooms_answer_invite', error);
          inBackground(dropFromOutbox(db, user.id, `invite:${body.inviteId}`));
          const answered = data[0]?.invite;
          if (body.accept && answered?.status !== 'accepted') {
            throw new AppError('invite_unavailable', 'The invite is over.');
          }
          if (body.accept && answered) {
            const room = await db
              .from('rooms')
              .select('venue_id')
              .eq('id', answered.room_id)
              .single();
            if (room.error) throw dbError('rooms', room.error);
            lobbyChanged(room.data);
          }
          return { ok: true };
        }

        // Test bots: the dev project and the local stack only (_shared/testBots.ts).
        case 'test-bots':
          return testBots(db, user.id, body.roomId);
        case 'add-bots':
          return addTestBots(db, user.id, body.roomId, body.count);
        case 'remove-bots':
          return removeTestBots(db, user.id, body.roomId);
      }
    },
  ),
);
