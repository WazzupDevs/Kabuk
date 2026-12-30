// DMs between friends (docs/arsiv/SPEC_V2.md §6.4). The thread exists only while the friendship does.
// Broadcasts carry no data (clients reread through dm_messages_page); the push says only
// "Yeni bir mesajın var". v3 step 6 (docs/SPEC_V3.md §18.2): the Mesajlar list and the ticks; a
// status that really moves (delivered, read) is announced on dm:{thread_id} as dm_status.
// docs/SPEC_V3.md §21: a reply names a message of the same conversation; a reaction is the
// caller's one per message, announced on dm:{thread_id} as dm_reaction (no push, no unread).
// docs/SPEC_V4.md §4.X: pin, archive and clear are the caller's own (dm_thread_prefs; no broadcast,
// the other member never learns of them); an edit is announced on dm:{thread_id} as dm_edit, and
// on the other member's inbox when it is the newest message (its preview), never with a push.
import { requireUser, serviceClient } from '../_shared/auth.ts';
import { inBackground } from '../_shared/background.ts';
import { broadcast } from '../_shared/broadcast.ts';
import { dbError } from '../_shared/db.ts';
import { z } from '../_shared/deps.ts';
import { requireFeature } from '../_shared/features.ts';
import { handle } from '../_shared/http.ts';
import { checkedDmText, readDm, sendDm, sendDmProfile } from '../_shared/dmSend.ts';
import { notifyInbox } from '../_shared/inbox.ts';
import { signPhotos } from '../_shared/photos.ts';
import { ageOn, istanbulToday, parseIsoDate } from '../_shared/pure/age.ts';
import { DM_PROFILES_MAX } from '../_shared/pure/api/friends.ts';
import type {
  DmEditResponse,
  DmInboxResponse,
  DmKankiResponse,
  DmOkResponse,
  DmProfilesResponse,
  DmRequest,
  DmSendResponse,
  DmStatus,
} from '../_shared/pure/api/friends.ts';
import {
  archivedUnread,
  DM_EDIT_RATE,
  DM_EDIT_WINDOW_MS,
  DM_PIN_MAX,
  pinnedFirst,
} from '../_shared/pure/dmManage.ts';
import type { ProfileRef } from '../_shared/pure/api/profile.ts';
import { REACTION_RATE, toReaction } from '../_shared/pure/reactions.ts';
import { BROADCAST, dmChannel } from '../_shared/pure/rooms.ts';
import { toSharedKanki } from '../_shared/pure/sharedKanki.ts';

// A reaction: one of the six faces, or an emoji of the app before them (reactions.ts); null takes
// the caller's back.
const ReactionInput = z
  .custom<string | null>((v) => v === null || toReaction(v) !== null)
  .transform((v) => (v === null ? null : toReaction(v)));

const id = z.uuid();
// The ways to a profile (_shared/profileOwner.ts).
const Ref: z.ZodType<ProfileRef> = z.union([
  z.strictObject({ own: z.literal(true) }),
  z.strictObject({ publicId: id }),
  z.strictObject({ venueChatMessageId: id }),
  z.strictObject({ districtChatMessageId: id }),
  z.strictObject({ venuePostId: id }),
  z.strictObject({ lobbyRoomId: id }),
  z.strictObject({ districtPersonRef: id }),
  z.strictObject({ dmMessageId: id }),
]);

const Body: z.ZodType<DmRequest> = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('send'),
    threadId: z.uuid(),
    body: z.string().max(2000),
    replyTo: z.uuid().optional(),
  }),
  z.strictObject({ action: z.literal('send-profile'), threadId: id, profile: Ref }),
  z.strictObject({
    action: z.literal('profiles'),
    messageIds: z.array(id).min(1).max(DM_PROFILES_MAX),
  }),
  z.object({
    action: z.literal('react'),
    messageId: z.uuid(),
    emoji: ReactionInput,
  }),
  z.object({ action: z.literal('read'), threadId: z.uuid() }),
  z.object({ action: z.literal('inbox') }),
  z.object({ action: z.literal('delivered') }),
  z.object({ action: z.literal('pin'), threadId: z.uuid() }),
  z.object({ action: z.literal('unpin'), threadId: z.uuid() }),
  z.object({ action: z.literal('archive'), threadId: z.uuid() }),
  z.object({ action: z.literal('unarchive'), threadId: z.uuid() }),
  // upTo: the newest message the caller saw (null: it saw none); the mark goes no further.
  z.object({ action: z.literal('clear'), threadId: z.uuid(), upTo: z.uuid().nullable() }),
  z.object({ action: z.literal('edit'), messageId: z.uuid(), body: z.string().max(2000) }),
  z.strictObject({ action: z.literal('delete'), messageId: z.uuid() }),
  z.strictObject({ action: z.literal('kanki'), threadId: z.uuid() }),
]);

const db = serviceClient();

const isStatus = (value: string | null): value is DmStatus =>
  value === 'sent' || value === 'delivered' || value === 'read';

async function inbox(userId: string): Promise<DmInboxResponse> {
  const { data, error } = await db.rpc('dm_inbox', { viewer: userId });
  if (error) throw dbError('dm_inbox', error);
  const urls = await signPhotos(
    db,
    data.map((t) => t.photo_path).filter((p): p is string => !!p),
  );
  const threads = pinnedFirst(
    data.map((t) => ({
      threadId: t.thread_id,
      publicId: t.public_id,
      displayName: t.display_name,
      photoUrl: t.photo_path ? (urls.get(t.photo_path) ?? null) : null,
      lastBody: t.last_body,
      lastDeleted: t.last_deleted === true,
      ...(t.last_profile
        ? { lastProfile: { name: (t.last_profile_name as string | null) ?? null } }
        : {}),
      lastFromMe: t.last_from_me === true,
      lastMessageAt: t.last_message_at,
      unreadCount: t.unread_count,
      lastStatus: isStatus(t.last_status) ? t.last_status : null,
      // Null when not pinned (the generated type leaves the null out).
      pinnedAt: (t.pinned_at as string | null) ?? null,
      archived: t.archived === true,
    })),
  ).map(({ pinnedAt, ...t }) => ({ ...t, pinned: pinnedAt !== null }));
  return { threads, archivedUnread: archivedUnread(threads) };
}

// The profile cards of a page (docs/SPEC_V4.md §4.AM): each read from its profile now, with its
// owner's permission.
async function profiles(userId: string, messageIds: string[]): Promise<DmProfilesResponse> {
  const { data, error } = await db.rpc('dm_profile_cards', {
    viewer: userId,
    message_ids: messageIds,
  });
  if (error) throw dbError('dm_profile_cards', error);
  // The generated types leave the nulls out.
  const rows = data as {
    message_id: string;
    display_name: string;
    birth_date: string | null;
    bio: string | null;
    photo_path: string | null;
    cover_path: string | null;
    score: number;
    own: boolean;
  }[];
  const urls = await signPhotos(
    db,
    rows.flatMap((r) => [r.photo_path, r.cover_path]).filter((p): p is string => !!p),
  );
  const today = istanbulToday(new Date());
  return {
    profiles: Object.fromEntries(
      rows.map((r) => {
        const born = r.birth_date ? parseIsoDate(r.birth_date) : null;
        return [
          r.message_id,
          {
            displayName: r.display_name,
            age: born ? ageOn(born, today) : null,
            bio: r.bio,
            score: r.score,
            photoUrl: r.photo_path ? (urls.get(r.photo_path) ?? null) : null,
            coverUrl: r.cover_path ? (urls.get(r.cover_path) ?? null) : null,
            ...(r.own ? { own: true as const } : {}),
          },
        ];
      }),
    ),
  };
}

Deno.serve(
  handle(
    async (
      req,
      raw,
    ): Promise<
      | DmOkResponse
      | DmSendResponse
      | DmEditResponse
      | DmInboxResponse
      | DmKankiResponse
      | DmProfilesResponse
    > => {
      const body = Body.parse(raw);
      const user = await requireUser(req, db);

      switch (body.action) {
        case 'send': {
          const sent = await sendDm(db, user.id, body.threadId, body.body, body.replyTo);
          return { ok: true, ...sent };
        }

        case 'send-profile': {
          const sent = await sendDmProfile(db, user.id, body.threadId, body.profile);
          return { ok: true, ...sent };
        }

        case 'profiles':
          return await profiles(user.id, body.messageIds);

        case 'react': {
          // B4: one reaction budget for the table chat and DMs, asked in its own call (reaction_rate).
          const limited = await db.rpc('reaction_rate_hit', {
            target_user_id: user.id,
            window_seconds: REACTION_RATE.windowSeconds,
            window_max: REACTION_RATE.windowMax,
          });
          if (limited.error) throw dbError('reaction_rate_hit', limited.error);
          const { data, error } = await db.rpc('dm_react', {
            target_user_id: user.id,
            target_message_id: body.messageId,
            // null removes it; the generated argument type leaves out null.
            new_emoji: body.emoji as string,
          });
          if (error) throw dbError('dm_react', error);
          const row = data[0];
          if (row?.changed) {
            inBackground(broadcast(dmChannel(row.thread_id), BROADCAST.dmReaction));
          }
          return { ok: true };
        }

        case 'read':
          await readDm(db, user.id, body.threadId);
          return { ok: true };

        case 'inbox':
          return await inbox(user.id);

        case 'delivered': {
          const { data: threads, error } = await db.rpc('dm_mark_delivered', {
            target_user_id: user.id,
          });
          if (error) throw dbError('dm_mark_delivered', error);
          for (const threadId of threads) {
            inBackground(broadcast(dmChannel(threadId), BROADCAST.dmStatus));
          }
          return { ok: true };
        }

        case 'pin':
        case 'unpin':
        case 'archive':
        case 'unarchive':
        case 'clear': {
          const { error } = await db.rpc('dm_thread_pref', {
            target_user_id: user.id,
            target_thread_id: body.threadId,
            change: body.action,
            max_pins: DM_PIN_MAX,
            ...(body.action === 'clear' && body.upTo ? { up_to: body.upTo } : {}),
          });
          if (error) throw dbError('dm_thread_pref', error);
          return { ok: true };
        }

        case 'edit': {
          const text = await checkedDmText(db, body.body);
          // Every edit is a broadcast: a budget per account, asked alone (as reactions are).
          const limited = await db.rpc('dm_edit_rate_hit', {
            target_user_id: user.id,
            window_seconds: DM_EDIT_RATE.windowSeconds,
            window_max: DM_EDIT_RATE.windowMax,
          });
          if (limited.error) throw dbError('dm_edit_rate_hit', limited.error);
          const { data, error } = await db.rpc('dm_edit', {
            target_user_id: user.id,
            target_message_id: body.messageId,
            new_body: text,
            window_ms: DM_EDIT_WINDOW_MS,
          });
          if (error) throw dbError('dm_edit', error);
          const row = data[0];
          if (!row) throw new Error('dm_edit returned no row');
          if (row.changed) {
            inBackground(broadcast(dmChannel(row.thread_id), BROADCAST.dmEdit));
            if (row.is_last) notifyInbox([row.other_user_id], BROADCAST.dm);
          }
          return { ok: true, body: text, editedAt: (row.edited_at as string | null) ?? null };
        }

        // Ortak kanki (deneme özelliği `shared_kanki`): the pair's kanki or its egg; nothing is
        // announced, the other phone reads its own when it opens the conversation.
        case 'kanki': {
          requireFeature('shared_kanki');
          const { data, error } = await db.rpc('shared_kanki_meet', {
            viewer: user.id,
            target_thread_id: body.threadId,
          });
          if (error) throw dbError('shared_kanki_meet', error);
          const row = data[0];
          if (!row) throw new Error('shared_kanki_meet returned no row');
          return { kanki: toSharedKanki(row) };
        }

        // 17 Kasım (§4.X): the sender's own message, for both members. Announced like an edit
        // (dm_edit, no data): the readers read their loaded pages again and get the trace.
        case 'delete': {
          const limited = await db.rpc('dm_edit_rate_hit', {
            target_user_id: user.id,
            window_seconds: DM_EDIT_RATE.windowSeconds,
            window_max: DM_EDIT_RATE.windowMax,
          });
          if (limited.error) throw dbError('dm_edit_rate_hit', limited.error);
          const { data, error } = await db.rpc('dm_delete', {
            target_user_id: user.id,
            target_message_id: body.messageId,
          });
          if (error) throw dbError('dm_delete', error);
          const row = data[0];
          if (!row) throw new Error('dm_delete returned no row');
          if (row.changed) {
            inBackground(broadcast(dmChannel(row.thread_id), BROADCAST.dmEdit));
            if (row.is_last) notifyInbox([row.other_user_id], BROADCAST.dm);
          }
          return { ok: true };
        }
      }
    },
  ),
);
