// In-app moderation (docs/SPEC_V4.md §4.AF; the owner's decision, 10 December): accounts listed in
// public.moderators read the open reports, hide a feed post or a venue or district chat message,
// remove a reported profile's photos, ban a reported account and close a report. Every action is
// logged (moderation_actions). Rule 4: no account, profile or check-in id goes to the phone; a
// report is named by its own id and its evidence goes without ids (pure/moderation.ts).
import { deleteAccount } from '../_shared/accountDelete.ts';
import { requireUser, serviceClient } from '../_shared/auth.ts';
import { inBackground } from '../_shared/background.ts';
import { broadcast } from '../_shared/broadcast.ts';
import { dbError } from '../_shared/db.ts';
import { z } from '../_shared/deps.ts';
import { handle } from '../_shared/http.ts';
import { removeProfilePhotos } from '../_shared/photos.ts';
import { announceFeed } from '../_shared/venueFeedPost.ts';
import { broadcastVenueChat } from '../_shared/venueChatBroadcast.ts';
import type {
  ModerationMeResponse,
  ModerationOkResponse,
  ModerationQueueItem,
  ModerationQueueResponse,
  ModerationRequest,
  ModerationShowResponse,
} from '../_shared/pure/api/moderation.ts';
import { DISTRICT_CHAT_BROADCAST, districtChatChannel } from '../_shared/pure/district.ts';
import { AppError } from '../_shared/pure/errors.ts';
import {
  hideTargetOf,
  MODERATION_HIDE_TARGETS,
  MODERATION_NOTE_MAX,
  MODERATION_QUEUE_SIZE,
  type ModerationHideTarget,
  moderationEvidence,
  photoDataUrl,
} from '../_shared/pure/moderation.ts';
import { VENUE_CHAT_REMOVED_EVENTS } from '../_shared/pure/venueChat.ts';

const note = z.string().trim().min(1).max(MODERATION_NOTE_MAX).optional();

const Body: z.ZodType<ModerationRequest> = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('me') }),
  z.strictObject({
    action: z.literal('queue'),
    before: z.iso.datetime({ offset: true }).optional(),
  }),
  z.strictObject({ action: z.literal('show'), reportId: z.uuid() }),
  z.strictObject({
    action: z.literal('hide'),
    target: z.enum(MODERATION_HIDE_TARGETS),
    id: z.uuid(),
    reportId: z.uuid().optional(),
    note,
  }),
  z.strictObject({ action: z.literal('hide-report'), reportId: z.uuid(), note }),
  z.strictObject({ action: z.literal('remove-photo'), reportId: z.uuid(), note }),
  z.strictObject({ action: z.literal('ban'), reportId: z.uuid(), note }),
  z.strictObject({ action: z.literal('dismiss'), reportId: z.uuid(), note }),
]);

const db = serviceClient();

const OK: ModerationOkResponse = { ok: true };

type ReportRow = {
  id: string;
  created_at: string;
  reason: string;
  target_type: string;
  messages_snapshot: unknown;
  profile_snapshot: unknown;
  context: unknown;
  venue_post_id: string | null;
  venue_chat_message_id: string | null;
  district_chat_message_id: string | null;
  venue_capsule_id: string | null;
  venue_capsule_answer_id: string | null;
  reported_user_id: string | null;
  // Set when the account is gone and the report still open: its number can be banned.
  reported_phone_hash: string | null;
  // The person signed up again after the report: the photos it shows are the old account's.
  reported_returned: boolean;
};

async function isModerator(userId: string): Promise<boolean> {
  const { data, error } = await db.from('moderators').select('user_id').eq('user_id', userId);
  if (error) throw dbError('moderators', error);
  return data.length > 0;
}

function toItem(r: ReportRow, hasPhoto: boolean, hasCover: boolean): ModerationQueueItem {
  return {
    reportId: r.id,
    createdAt: r.created_at,
    reason: r.reason,
    targetType: r.target_type,
    messages: moderationEvidence(r.messages_snapshot ?? null),
    profile: moderationEvidence(r.profile_snapshot ?? null),
    context: moderationEvidence(r.context ?? null),
    hasPhoto,
    hasCover,
    canHide: hideTargetOf(r) !== null,
    canRemovePhoto: r.reported_user_id !== null && !r.reported_returned && (hasPhoto || hasCover),
    canBan: r.reported_user_id !== null || r.reported_phone_hash !== null,
  };
}

async function queue(before?: string): Promise<ModerationQueueResponse> {
  let query = db
    .from('reports')
    .select(
      'id, created_at, reason, target_type, messages_snapshot, profile_snapshot, context, venue_post_id, venue_chat_message_id, district_chat_message_id, venue_capsule_id, venue_capsule_answer_id, reported_user_id, reported_phone_hash, reported_returned',
    )
    .eq('status', 'open')
    .order('created_at', { ascending: true })
    .limit(MODERATION_QUEUE_SIZE);
  if (before) query = query.gt('created_at', before);
  const { data, error } = await query;
  if (error) throw dbError('reports', error);
  // Whether a copy was kept, without reading the bytes of every one.
  const ids = data.map((r) => r.id);
  const photos = new Set<string>();
  const covers = new Set<string>();
  if (ids.length > 0) {
    const [p, c] = await Promise.all([
      db.from('reports').select('id').in('id', ids).not('photo_copy', 'is', null),
      db.from('reports').select('id').in('id', ids).not('cover_copy', 'is', null),
    ]);
    if (p.error) throw dbError('reports', p.error);
    if (c.error) throw dbError('reports', c.error);
    for (const r of p.data) photos.add(r.id);
    for (const r of c.data) covers.add(r.id);
  }
  return { reports: data.map((r) => toItem(r, photos.has(r.id), covers.has(r.id))) };
}

async function show(reportId: string): Promise<ModerationShowResponse> {
  const { data, error } = await db
    .from('reports')
    .select(
      'id, created_at, reason, target_type, messages_snapshot, profile_snapshot, context, venue_post_id, venue_chat_message_id, district_chat_message_id, venue_capsule_id, venue_capsule_answer_id, reported_user_id, reported_phone_hash, reported_returned, photo_copy, cover_copy',
    )
    .eq('id', reportId)
    .maybeSingle();
  if (error) throw dbError('reports', error);
  if (!data) throw new AppError('not_found', 'Report not found.');
  const photo = photoDataUrl(data.photo_copy);
  const cover = photoDataUrl(data.cover_copy);
  return { report: { ...toItem(data, photo !== null, cover !== null), photo, cover } };
}

// The same announcements as a hide by reports: the feed, the venue chat (every campus) or the
// district room reads its page again.
function announceHidden(type: ModerationHideTarget, place: string): void {
  if (type === 'venue_post') announceFeed(db, place);
  else if (type === 'venue_chat') {
    inBackground(broadcastVenueChat(db, place, VENUE_CHAT_REMOVED_EVENTS));
  } else if (type === 'district_chat') {
    inBackground(broadcast(districtChatChannel(place), DISTRICT_CHAT_BROADCAST));
  }
  // A capsule has no channel: it is read again when it is next asked for.
}

async function hide(
  userId: string,
  type: ModerationHideTarget,
  id: string,
  reportId?: string,
  why?: string,
): Promise<ModerationOkResponse> {
  const { data, error } = await db.rpc('moderation_hide', {
    target_user_id: userId,
    target_kind: type,
    target_id: id,
    ...(reportId ? { target_report_id: reportId } : {}),
    ...(why ? { new_note: why } : {}),
  });
  if (error) throw dbError('moderation_hide', error);
  if (data) announceHidden(type, data);
  return OK;
}

// The row a report is about, hidden as hide does with the report given.
async function hideReport(
  userId: string,
  reportId: string,
  why?: string,
): Promise<ModerationOkResponse> {
  const { data, error } = await db
    .from('reports')
    .select(
      'target_type, venue_post_id, venue_chat_message_id, district_chat_message_id, venue_capsule_id, venue_capsule_answer_id',
    )
    .eq('id', reportId)
    .maybeSingle();
  if (error) throw dbError('reports', error);
  const target = data ? hideTargetOf(data) : null;
  if (!target) throw new AppError('not_found', 'Nothing to hide for this report.');
  return await hide(userId, target.type, target.id, reportId, why);
}

// Logs the action (a ban also keeps the number, a dismissal closes the report), then returns the
// reported account (null for a dismissal).
async function reportTarget(
  userId: string,
  reportId: string,
  action: 'remove_photo' | 'ban' | 'dismiss',
  why?: string,
): Promise<string | null> {
  const { data, error } = await db.rpc('moderation_report_target', {
    target_user_id: userId,
    target_report_id: reportId,
    new_action: action,
    ...(why ? { new_note: why } : {}),
  });
  if (error) throw dbError('moderation_report_target', error);
  return data ?? null;
}

// After a photo removal or a ban worked (moderation_report_target leaves those open).
async function closeReport(reportId: string): Promise<void> {
  const { error } = await db.from('reports').update({ status: 'reviewed' }).eq('id', reportId);
  if (error) throw dbError('reports', error);
}

Deno.serve(
  handle(
    async (
      req,
      raw,
    ): Promise<
      ModerationMeResponse | ModerationQueueResponse | ModerationShowResponse | ModerationOkResponse
    > => {
      const body = Body.parse(raw);
      const user = await requireUser(req, db);
      const moderator = await isModerator(user.id);
      if (body.action === 'me') return { moderator };
      if (!moderator) throw new AppError('forbidden', 'Not a moderator.');

      switch (body.action) {
        case 'queue':
          return await queue(body.before);
        case 'show':
          return await show(body.reportId);
        case 'hide':
          return await hide(user.id, body.target, body.id, body.reportId, body.note);
        case 'hide-report':
          return await hideReport(user.id, body.reportId, body.note);
        case 'dismiss':
          await reportTarget(user.id, body.reportId, 'dismiss', body.note);
          return OK;
        case 'remove-photo': {
          const target = await reportTarget(user.id, body.reportId, 'remove_photo', body.note);
          if (target) await removeProfilePhotos(db, target);
          await closeReport(body.reportId);
          return OK;
        }
        case 'ban': {
          // The number was kept with the log row: if the deletion fails, it already cannot sign up
          // again and the report stays open to try again.
          const target = await reportTarget(user.id, body.reportId, 'ban', body.note);
          if (target) await deleteAccount(db, target);
          await closeReport(body.reportId);
          return OK;
        }
      }
    },
  ),
);
