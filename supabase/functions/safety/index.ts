// Report and block (MVP_SPEC §8, docs/arsiv/SPEC_V2.md §5.3, §6.2, §6.4). Reports: a room, a profile
// visible now, a DM thread, or an encounter of the caller's own history (also after the room has
// ended). Blocks: a phone of a room (by default the other side's leader), a friend, or the account
// behind a history row.
// History actions answer { ok: true } whatever they find, so they reveal nothing.
import { requireUser, serviceClient } from '../_shared/auth.ts';
import { inBackground } from '../_shared/background.ts';
import { dbError } from '../_shared/db.ts';
import { z } from '../_shared/deps.ts';
import { handle } from '../_shared/http.ts';
import { lobbyChanged } from '../_shared/lobby.ts';
import { photoCopyHex } from '../_shared/photos.ts';
import { broadcastVenueChat } from '../_shared/venueChatBroadcast.ts';
import type { SafetyRequest, SafetyResponse } from '../_shared/pure/api/chat.ts';
import {
  GAME_FLOW_REPORT_REASONS,
  REPORT_REASONS,
  type ReportReason,
} from '../_shared/pure/chat.ts';
import { AppError } from '../_shared/pure/errors.ts';
import { VENUE_CHAT, VENUE_CHAT_REMOVED_EVENTS } from '../_shared/pure/venueChat.ts';

const reason = z.enum(REPORT_REASONS);
// A person met in the game flow (a phone in the room, a history row) can also be reported for a
// wrong gender (docs/SPEC_V3.md §23.D); the venue chat, DMs and profiles cannot.
const gameFlowReason = z.enum(GAME_FLOW_REPORT_REASONS);

const Report = z.discriminatedUnion('target', [
  z.object({
    action: z.literal('report'),
    target: z.literal('room').optional(),
    roomId: z.uuid(),
    reason: gameFlowReason,
    sessionId: z.uuid().optional(),
  }),
  z.object({
    action: z.literal('report'),
    target: z.literal('profile'),
    publicId: z.uuid(),
    reason,
  }),
  z.strictObject({
    action: z.literal('report'),
    target: z.literal('dm_profile'),
    messageId: z.uuid(),
    reason,
  }),
  z.object({ action: z.literal('report'), target: z.literal('dm'), threadId: z.uuid(), reason }),
  z.object({
    action: z.literal('report'),
    target: z.literal('history'),
    historyId: z.uuid(),
    reason: gameFlowReason,
  }),
  z.object({
    action: z.literal('report'),
    target: z.literal('venue_chat'),
    messageId: z.uuid(),
    reason,
  }),
  z.object({
    action: z.literal('report'),
    target: z.literal('lobby'),
    roomId: z.uuid(),
    reason,
  }),
  z.object({
    action: z.literal('report'),
    target: z.literal('friend_request'),
    requestId: z.uuid(),
    reason,
  }),
  z.object({
    action: z.literal('report'),
    target: z.literal('room_message'),
    messageId: z.uuid(),
    reason,
  }),
  z.object({
    action: z.literal('report'),
    target: z.literal('kibrit_paper'),
    roomId: z.uuid(),
    paperId: z.uuid(),
    reason,
  }),
]);

const Body: z.ZodType<SafetyRequest> = z.union([
  Report,
  z.strictObject({ action: z.literal('block'), roomId: z.uuid(), sessionId: z.uuid().optional() }),
  z.strictObject({ action: z.literal('block'), publicId: z.uuid(), report: reason.optional() }),
  z.strictObject({
    action: z.literal('block'),
    historyId: z.uuid(),
    report: gameFlowReason.optional(),
  }),
  z.strictObject({
    action: z.literal('block'),
    venueChatMessageId: z.uuid(),
    report: reason.optional(),
  }),
  z.strictObject({
    action: z.literal('block'),
    friendRequestId: z.uuid(),
    report: reason.optional(),
  }),
  z.strictObject({ action: z.literal('block'), venuePostId: z.uuid() }),
  z.strictObject({
    action: z.literal('block'),
    dmMessageId: z.uuid(),
    report: reason.optional(),
  }),
  z.strictObject({ action: z.literal('block'), districtChatMessageId: z.uuid() }),
  z.strictObject({ action: z.literal('block'), lobbyRoomId: z.uuid() }),
  z.strictObject({ action: z.literal('unblock'), blockId: z.uuid() }),
]);

const db = serviceClient();

// A venue chat report; when it hides the message, everyone at the venue re-reads the chat.
async function reportVenueChat(userId: string, messageId: string, why: ReportReason) {
  const { data, error } = await db.rpc('safety_report_venue_chat', {
    target_user_id: userId,
    target_message_id: messageId,
    new_reason: why,
    snapshot_size: VENUE_CHAT.reportSnapshotSize,
    hide_after: VENUE_CHAT.hideAfterReports,
  });
  if (error) throw dbError('safety_report_venue_chat', error);
  if (data) {
    const msg = await db.from('venue_chat_messages').select('venue_id').eq('id', messageId);
    if (msg.error) throw dbError('venue_chat_messages', msg.error);
    const venueId = msg.data[0]?.venue_id;
    // Every campus of the chat hears it (docs/SPEC_V4.md §4.Q).
    if (venueId) inBackground(broadcastVenueChat(db, venueId, VENUE_CHAT_REMOVED_EVENTS));
  }
}

async function reportFriendRequest(userId: string, requestId: string, why: ReportReason) {
  const { error } = await db.rpc('safety_report_friend_request', {
    target_user_id: userId,
    target_request_id: requestId,
    new_reason: why,
  });
  if (error) throw dbError('safety_report_friend_request', error);
}

async function reportProfile(userId: string, publicId: string, why: ReportReason) {
  const view = await db.rpc('profile_view', { viewer: userId, target_public_id: publicId });
  if (view.error) throw dbError('profile_view', view.error);
  const row = view.data[0];
  if (!row || row.is_self) throw new AppError('not_found', 'Profile not found.');

  const { data, error } = await db.rpc('safety_report_profile', {
    target_user_id: userId,
    target_public_id: publicId,
    new_reason: why,
    reported_photo_path: row.photo_path ?? undefined,
    photo: await photoCopyHex(db, row.photo_path),
  });
  if (error) throw dbError('safety_report_profile', error);
  if (!data) throw new AppError('not_found', 'Profile not found.');
  const cover = await db.from('profiles').select('cover_path').eq('public_id', publicId).single();
  if (cover.error) throw dbError('profiles', cover.error);
  await keepCover(userId, publicId, cover.data.cover_path);
}

// The report recorded the cover's path (a trigger); its copy stays with the report as evidence.
async function keepCover(userId: string, publicId: string, path: string | null) {
  const copy = await photoCopyHex(db, path);
  if (path && copy) {
    const attached = await db.rpc('safety_attach_cover_copy', {
      target_user_id: userId,
      target_public_id: publicId,
      reported_cover_path: path,
      cover: copy,
    });
    if (attached.error) throw dbError('safety_attach_cover_copy', attached.error);
  }
}

// The person of a profile card in the caller's DM (docs/SPEC_V4.md §4.AM): false for a card that
// shows nothing now.
async function reportSharedProfile(userId: string, messageId: string, why: ReportReason) {
  const owner = await db.rpc('dm_profile_owner', {
    target_user_id: userId,
    target_message_id: messageId,
  });
  if (owner.error) throw dbError('dm_profile_owner', owner.error);
  if (!owner.data || owner.data === userId) return false;
  const who = await db
    .from('profiles')
    .select('public_id, photo_path, cover_path')
    .eq('id', owner.data)
    .single();
  if (who.error) throw dbError('profiles', who.error);
  const { data, error } = await db.rpc('safety_report_shared_profile', {
    target_user_id: userId,
    target_message_id: messageId,
    new_reason: why,
    reported_photo_path: who.data.photo_path ?? undefined,
    photo: await photoCopyHex(db, who.data.photo_path),
  });
  if (error) throw dbError('safety_report_shared_profile', error);
  if (data) await keepCover(userId, who.data.public_id, who.data.cover_path);
  return data;
}

// An open table's card (docs/SPEC_V4.md §4.AO): the words, and the profile only when the card shows
// it. False once the table left the lobby.
async function reportLobby(userId: string, roomId: string, why: ReportReason) {
  const owner = await db.rpc('lobby_profile_owner', {
    target_user_id: userId,
    target_room_id: roomId,
  });
  if (owner.error) throw dbError('lobby_profile_owner', owner.error);
  const who = owner.data
    ? await db
        .from('profiles')
        .select('public_id, photo_path, cover_path')
        .eq('id', owner.data)
        .single()
    : null;
  if (who?.error) throw dbError('profiles', who.error);
  const { data, error } = await db.rpc('safety_report_lobby', {
    target_user_id: userId,
    target_room_id: roomId,
    new_reason: why,
    reported_photo_path: who?.data.photo_path ?? undefined,
    photo: who ? await photoCopyHex(db, who.data.photo_path) : undefined,
  });
  if (error) throw dbError('safety_report_lobby', error);
  if (data && who) await keepCover(userId, who.data.public_id, who.data.cover_path);
  return data;
}

// The other table's current photo, only if it joined that encounter with its profile.
async function historyPhoto(userId: string, historyId: string) {
  const { data, error } = await db.rpc('history_report_photo', {
    target_user_id: userId,
    target_history_id: historyId,
  });
  if (error) throw dbError('history_report_photo', error);
  const path = data ? data : null;
  return { reported_photo_path: path ?? undefined, photo: await photoCopyHex(db, path) };
}

Deno.serve(
  handle(async (req, raw): Promise<SafetyResponse> => {
    const body = Body.parse(raw);
    const user = await requireUser(req, db);

    if (body.action === 'report') {
      if (body.target === 'profile') {
        await reportProfile(user.id, body.publicId, body.reason);
      } else if (body.target === 'dm_profile') {
        if (!(await reportSharedProfile(user.id, body.messageId, body.reason))) {
          throw new AppError('not_found', 'Profile not found.');
        }
      } else if (body.target === 'lobby') {
        if (!(await reportLobby(user.id, body.roomId, body.reason))) {
          throw new AppError('not_found', 'Table not in the lobby.');
        }
      } else if (body.target === 'venue_chat') {
        await reportVenueChat(user.id, body.messageId, body.reason);
      } else if (body.target === 'friend_request') {
        await reportFriendRequest(user.id, body.requestId, body.reason);
      } else if (body.target === 'room_message') {
        // docs/SPEC_V4.md §4.T: the same answer whether anything was written.
        const { error } = await db.rpc('safety_report_room_message', {
          target_user_id: user.id,
          target_message_id: body.messageId,
          new_reason: body.reason,
        });
        if (error) throw dbError('safety_report_room_message', error);
      } else if (body.target === 'kibrit_paper') {
        // docs/SPEC_V4.md §4.6.9 (K-86): the same answer whether anything was written; the paper's
        // author goes only into the report.
        const { error } = await db.rpc('safety_report_kibrit_paper', {
          target_user_id: user.id,
          target_room_id: body.roomId,
          target_paper_id: body.paperId,
          new_reason: body.reason,
        });
        if (error) throw dbError('safety_report_kibrit_paper', error);
      } else if (body.target === 'dm') {
        const { error } = await db.rpc('safety_report_dm', {
          target_user_id: user.id,
          target_thread_id: body.threadId,
          new_reason: body.reason,
        });
        if (error) throw dbError('safety_report_dm', error);
      } else if (body.target === 'history') {
        const { error } = await db.rpc('safety_report_history', {
          target_user_id: user.id,
          target_history_id: body.historyId,
          new_reason: body.reason,
          ...(await historyPhoto(user.id, body.historyId)),
        });
        if (error) throw dbError('safety_report_history', error);
      } else {
        const { error } = await db.rpc('safety_report', {
          target_user_id: user.id,
          target_room_id: body.roomId,
          new_reason: body.reason,
          ...(body.sessionId ? { target_session_id: body.sessionId } : {}),
        });
        if (error) throw dbError('safety_report', error);
      }
      return { ok: true };
    }

    if (body.action === 'unblock') {
      const { error } = await db.rpc('safety_unblock', {
        target_user_id: user.id,
        target_block_id: body.blockId,
      });
      if (error) throw dbError('safety_unblock', error);
      return { ok: true };
    }

    if ('publicId' in body) {
      // Silent for the friend: no broadcast, no push (the same as friends/remove).
      const { error } = await db.rpc('safety_block_friend', {
        target_user_id: user.id,
        target_public_id: body.publicId,
        report_reason: body.report,
      });
      if (error) throw dbError('safety_block_friend', error);
      return { ok: true };
    }

    // Venue chat: answers { ok: true } whatever it finds (a message the caller cannot see writes
    // nothing). The report, if any, comes first: it copies the chat before the block hides it.
    if ('venueChatMessageId' in body) {
      if (body.report) await reportVenueChat(user.id, body.venueChatMessageId, body.report);
      const { error } = await db.rpc('safety_block_venue_chat', {
        target_user_id: user.id,
        target_message_id: body.venueChatMessageId,
      });
      if (error) throw dbError('safety_block_venue_chat', error);
      // Nothing is broadcast: a block changes only the blocker's own page, which the app reads
      // again, and an event would tell the venue that somebody was just blocked (rule 5).
      return { ok: true };
    }

    // A feed post or reply, a district chat message: { ok: true } whatever it finds (C+, K-01).
    if ('venuePostId' in body) {
      const { error } = await db.rpc('safety_block_venue_post', {
        target_user_id: user.id,
        target_post_id: body.venuePostId,
      });
      if (error) throw dbError('safety_block_venue_post', error);
      return { ok: true };
    }
    if ('dmMessageId' in body) {
      if (body.report) await reportSharedProfile(user.id, body.dmMessageId, body.report);
      const { data, error } = await db.rpc('safety_block_shared_profile', {
        target_user_id: user.id,
        target_message_id: body.dmMessageId,
      });
      if (error) throw dbError('safety_block_shared_profile', error);
      // A card that shows nothing now: said, not taken for a block.
      if (!data) throw new AppError('not_found', 'Profile not found.');
      return { ok: true };
    }
    if ('districtChatMessageId' in body) {
      const { error } = await db.rpc('safety_block_district_chat', {
        target_user_id: user.id,
        target_message_id: body.districtChatMessageId,
      });
      if (error) throw dbError('safety_block_district_chat', error);
      return { ok: true };
    }

    if ('lobbyRoomId' in body) {
      const { data, error } = await db.rpc('safety_block_lobby', {
        target_user_id: user.id,
        target_room_id: body.lobbyRoomId,
      });
      if (error) throw dbError('safety_block_lobby', error);
      if (!data) throw new AppError('not_found', 'Nobody shown.');
      return { ok: true };
    }

    if ('friendRequestId' in body) {
      if (body.report) await reportFriendRequest(user.id, body.friendRequestId, body.report);
      const { error } = await db.rpc('safety_block_friend_request', {
        target_user_id: user.id,
        target_request_id: body.friendRequestId,
      });
      if (error) throw dbError('safety_block_friend_request', error);
      return { ok: true };
    }

    if ('historyId' in body) {
      const { error } = await db.rpc('safety_block_history', {
        target_user_id: user.id,
        target_history_id: body.historyId,
        report_reason: body.report,
        ...(body.report ? await historyPhoto(user.id, body.historyId) : {}),
      });
      if (error) throw dbError('safety_block_history', error);
      return { ok: true };
    }

    // At a table (docs/SPEC_V4.md §4.E, K-13): a person there by its table session id. The owner's
    // block takes that person out; anyone else's block takes the blocker out.
    const { data, error } = await db.rpc('safety_block', {
      target_user_id: user.id,
      target_room_id: body.roomId,
      ...(body.sessionId ? { target_session_id: body.sessionId } : {}),
    });
    if (error) throw dbError('safety_block', error);
    // A block takes a person out like "Masadan ayrıl": the same announcement as rooms/leave and
    // rooms/end, so nobody can tell them apart (rule 5).
    lobbyChanged(data);
    return { ok: true };
  }),
);
