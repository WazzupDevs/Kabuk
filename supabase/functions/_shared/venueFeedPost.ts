// Writing to the venue feed (docs/SPEC_V4.md §4.Y), shared by venue-feed/post and the shade's
// "Yanıtla" on a reply (push/reply): length and profanity here (rule 7), the check-in, the photo, the
// rate limits and the write in SQL (venue_feed_post_once). Others hear of it from a data-free
// broadcast; the owner of the post, reply or quote it answers gets a notification (feedPush.ts).
import type { Db } from './auth.ts';
import { inBackground } from './background.ts';
import { dbError } from './db.ts';
import { notifyFeedPost } from './feedPush.ts';
import { loadProfanity } from './profanity.ts';
import { AppError } from './pure/errors.ts';
import { containsProfanity } from './pure/profanity.ts';
import { prepareVenuePost, VENUE_FEED, VENUE_FEED_BROADCAST } from './pure/venueFeed.ts';
import { broadcastVenueChat } from './venueChatBroadcast.ts';

// Every campus of the feed hears it (docs/SPEC_V4.md §4.Q); no data.
export function announceFeed(db: Db, venueId: string): void {
  inBackground(broadcastVenueChat(db, venueId, VENUE_FEED_BROADCAST));
}

export type FeedPost = {
  venueId: string;
  body: string;
  replyTo?: string;
  quoteOf?: string;
  answerOf?: string;
  clientId?: string;
};

export async function postToFeed(db: Db, userId: string, post: FeedPost): Promise<string> {
  const text = prepareVenuePost(post.body);
  if (text === null) {
    throw new AppError('message_invalid', 'Post must be 1 to 280 characters.');
  }
  // Rejected, not masked (rule 7).
  if (containsProfanity(text, await loadProfanity(db))) {
    throw new AppError('profanity_rejected', 'Post contains inappropriate language.');
  }
  const { data, error } = await db.rpc('venue_feed_post_once', {
    target_user_id: userId,
    target_venue_id: post.venueId,
    new_body: text,
    min_interval_ms: VENUE_FEED.minIntervalMs,
    window_seconds: VENUE_FEED.windowSeconds,
    window_max: VENUE_FEED.windowMax,
    ...(post.replyTo ? { reply_to: post.replyTo } : {}),
    ...(post.quoteOf ? { quote_of: post.quoteOf } : {}),
    ...(post.answerOf ? { answer_of: post.answerOf } : {}),
    ...(post.clientId ? { new_client_id: post.clientId } : {}),
  });
  if (error) throw dbError('venue_feed_post_once', error);
  const [sent] = data;
  if (!sent) throw new AppError('internal', 'venue_feed_post_once returned no row.');
  if (!sent.replayed) {
    announceFeed(db, post.venueId);
    notifyFeedPost(db, sent.post_id);
  }
  return sent.post_id;
}

// "Yanıtla" on a feed notification: an answer to that reply (or a reply to that post), written at
// the writer's live check-in. A post out of reach is reply_unavailable, as in the app.
export async function replyFromShade(
  db: Db,
  userId: string,
  postId: string,
  body: string,
  clientId?: string,
): Promise<string> {
  const [target, session] = await Promise.all([
    db.from('venue_posts').select('parent_id').eq('id', postId).maybeSingle(),
    db
      .from('table_sessions')
      .select('venue_id')
      .eq('user_id', userId)
      .eq('status', 'active')
      .gt('expires_at', new Date().toISOString())
      .limit(1)
      .maybeSingle(),
  ]);
  if (target.error) throw dbError('venue_posts', target.error);
  if (session.error) throw dbError('table_sessions', session.error);
  if (!session.data) throw new AppError('no_active_table', 'No live check-in.');
  if (!target.data) throw new AppError('reply_unavailable', 'Post is out of reach.');
  const parentId = target.data.parent_id;
  return await postToFeed(db, userId, {
    venueId: session.data.venue_id,
    body,
    replyTo: parentId ?? postId,
    ...(parentId ? { answerOf: postId } : {}),
    ...(clientId ? { clientId } : {}),
  });
}
