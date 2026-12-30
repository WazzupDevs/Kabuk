// Sending and reading a DM, from the app (dm/send, dm/read) and from the shade (push/reply,
// push/read): the same checks and the same announcements either way.
import type { Db } from './auth.ts';
import { inBackground } from './background.ts';
import { broadcast } from './broadcast.ts';
import { dbError } from './db.ts';
import { notifyInbox } from './inbox.ts';
import { loadProfanity } from './profanity.ts';
import { profileOwner } from './profileOwner.ts';
import type { ProfileRef } from './pure/api/profile.ts';
import { AppError } from './pure/errors.ts';
import { DM_SEND_WINDOW, prepareDm } from './pure/friends.ts';
import { containsProfanity } from './pure/profanity.ts';
import { dmProfileText, dmPush, PUSH_PREFERENCE } from './pure/push.ts';
import { BROADCAST, dmChannel } from './pure/rooms.ts';
import { dropFromOutbox, notify } from './push.ts';
import { dmNotice } from './pushContent.ts';

// The text of a send or an edit, by the same rules (rule 7).
export async function checkedDmText(db: Db, raw: string): Promise<string> {
  const text = prepareDm(raw);
  if (text === null) throw new AppError('message_invalid', 'Message must be 1–500 characters.');
  if (containsProfanity(text, await loadProfanity(db))) {
    throw new AppError('profanity_rejected', 'Message rejected.');
  }
  return text;
}

export async function sendDm(
  db: Db,
  userId: string,
  threadId: string,
  raw: string,
  replyTo?: string,
): Promise<{ messageId: string; createdAt: string }> {
  const text = await checkedDmText(db, raw);
  const { data, error } = await db.rpc('dm_send_message', {
    target_user_id: userId,
    target_thread_id: threadId,
    new_body: text,
    window_seconds: DM_SEND_WINDOW.seconds,
    window_max: DM_SEND_WINDOW.max,
    ...(replyTo ? { reply_to: replyTo } : {}),
  });
  if (error) throw dbError('dm_send_message', error);
  const sent = data[0];
  if (!sent) throw new Error('dm_send_message returned no row');
  announce(db, userId, threadId, sent, () => Promise.resolve(text));
  return { messageId: sent.message_id, createdAt: sent.created_at };
}

function announce(
  db: Db,
  userId: string,
  threadId: string,
  sent: { other_user_id: string; message_id: string },
  text: () => Promise<string>,
): void {
  inBackground(broadcast(dmChannel(threadId), BROADCAST.dmMessage));
  notifyInbox([sent.other_user_id], BROADCAST.dm);
  notify(db, sent.other_user_id, {
    preference: PUSH_PREFERENCE.dm,
    legacy: dmPush(),
    content: async () => dmNotice(db, userId, threadId, sent.message_id, await text()),
  });
}

// A profile as a message (docs/SPEC_V4.md §4.AM): only one the sender may open now, by the ways of
// profile/get, and whose owner lets it be shared (their own always). The notification names it as
// the list does, asked for the one who gets it.
export async function sendDmProfile(
  db: Db,
  userId: string,
  threadId: string,
  profile: ProfileRef,
): Promise<{ messageId: string; createdAt: string }> {
  const owner = await profileOwner(db, userId, profile);
  if (!owner) throw new AppError('not_found', 'Profile not found.');
  // The same as for an owner who does not let it be shared: the profile says so too (rule 5).
  if (owner.limited) throw new AppError('profile_not_shared', 'The owner does not share it.');
  const { data, error } = await db.rpc('dm_send_profile', {
    target_user_id: userId,
    target_thread_id: threadId,
    profile_user_id: owner.id,
    window_seconds: DM_SEND_WINDOW.seconds,
    window_max: DM_SEND_WINDOW.max,
  });
  if (error) throw dbError('dm_send_profile', error);
  const sent = data[0];
  if (!sent) throw new Error('dm_send_profile returned no row');
  announce(db, userId, threadId, sent, async () => {
    const card = await db.rpc('dm_profile_cards', {
      viewer: sent.other_user_id,
      message_ids: [sent.message_id],
    });
    if (card.error) throw dbError('dm_profile_cards', card.error);
    return dmProfileText(card.data[0]?.display_name ?? null);
  });
  return { messageId: sent.message_id, createdAt: sent.created_at };
}

// The conversation was read: its ticks move, and its messages leave the reader's shade.
export async function readDm(db: Db, userId: string, threadId: string): Promise<void> {
  const { data: advanced, error } = await db.rpc('dm_mark_read', {
    target_user_id: userId,
    target_thread_id: threadId,
  });
  if (error) throw dbError('dm_mark_read', error);
  if (advanced) inBackground(broadcast(dmChannel(threadId), BROADCAST.dmStatus));
  await dropFromOutbox(db, userId, `dm:${threadId}`);
}
