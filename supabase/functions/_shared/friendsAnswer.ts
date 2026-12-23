// The friendship announcements, and answering a request, from the app (friends/*) and from the
// shade (push/respond).
import type { Db } from './auth.ts';
import { dbError } from './db.ts';
import { notifyInbox, requireDisplayName } from './inbox.ts';
import { friendRequestPush, PUSH_PREFERENCE } from './pure/push.ts';
import { AppError } from './pure/errors.ts';
import { BROADCAST } from './pure/rooms.ts';
import { dropFromOutbox, notify } from './push.ts';
import { friendRequestNotice } from './pushContent.ts';

export type Outcome = { outcome: string; other_user_id: string | null };

// A new friendship tells both inboxes; nothing else is broadcast from here but a new request.
export function announce(db: Db, userId: string, result: Outcome | undefined): void {
  if (!result?.other_user_id) return;
  const other = result.other_user_id;
  if (result.outcome === 'friendship_created') {
    notifyInbox([userId, other], BROADCAST.friendshipChanged);
  } else if (result.outcome === 'request_created') {
    notifyInbox([other], BROADCAST.friendRequest);
    notify(db, other, {
      preference: PUSH_PREFERENCE.friend_request,
      legacy: friendRequestPush(),
      content: () => friendRequestNotice(db, userId, other),
    });
  }
}

// "Kabul et" or "Reddet": a decline sends nothing anywhere (rule 5).
export async function answerFriendRequest(
  db: Db,
  userId: string,
  requestId: string,
  accept: boolean,
): Promise<void> {
  if (accept) await requireDisplayName(db, userId);
  const { data, error } = await db.rpc('friends_respond', {
    target_user_id: userId,
    target_request_id: requestId,
    accept,
  });
  if (error) throw dbError('friends_respond', error);
  if (data[0]?.outcome === 'gone') {
    throw new AppError('request_not_found', 'The request is gone.');
  }
  announce(db, userId, data[0]);
  await dropFromOutbox(db, userId, `friend:${requestId}`);
}
