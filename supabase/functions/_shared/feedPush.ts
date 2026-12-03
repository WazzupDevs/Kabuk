// The venue feed's phone notifications (docs/SPEC_V4.md §4.Y, §4.AB): a reply, a reply to a reply, a
// quote and a reaction, to the owner of the post or reply they are on. Who they go to is decided in
// SQL (push_feed_targets, push_feed_reaction_target: checked in at the feed, no block, not muted,
// never one's own); format 2 only, under "Akış". Sent after the response.
import type { Db } from './auth.ts';
import { inBackground } from './background.ts';
import { dbError } from './db.ts';
import {
  FEED_REACTION_PUSH_SECONDS,
  feedQuoteContent,
  feedReactionContent,
  feedReplyContent,
} from './pure/push.ts';
import { deliverNotice } from './push.ts';

export function notifyFeedPost(db: Db, postId: string): void {
  inBackground(feedPost(db, postId));
}

export function notifyFeedReaction(db: Db, postId: string, actorId: string): void {
  inBackground(feedReaction(db, postId, actorId));
}

async function feedPost(db: Db, postId: string): Promise<void> {
  const targets = await db.rpc('push_feed_targets', { target_post_id: postId });
  if (targets.error) throw dbError('push_feed_targets', targets.error);
  if (targets.data.length === 0) return;
  const post = await db
    .from('venue_posts')
    .select('author_user_id, body, parent_id')
    .eq('id', postId)
    .maybeSingle();
  if (post.error) throw dbError('venue_posts', post.error);
  if (!post.data) return;
  const authorId = post.data.author_user_id;
  const author = await db
    .from('profiles')
    .select('display_name, photo_path, photo_hidden_at')
    .eq('id', authorId)
    .maybeSingle();
  if (author.error) throw dbError('profiles', author.error);
  const name = author.data?.display_name;
  if (!name) return;
  const photoPath = author.data?.photo_hidden_at ? null : (author.data?.photo_path ?? null);
  const { body, parent_id: parentId } = post.data;
  await Promise.all(
    targets.data.map((t) =>
      deliverNotice(db, t.recipient_id, {
        preference: 'notify_feed',
        legacy: null,
        content: () =>
          Promise.resolve({
            content:
              t.role === 'quote'
                ? feedQuoteContent({
                    quoteId: postId,
                    ownerPostId: t.owner_post_id,
                    name,
                    photoPath,
                    text: body,
                    ownerText: t.owner_body,
                  })
                : feedReplyContent({
                    replyId: postId,
                    postId: parentId ?? postId,
                    ownerPostId: t.owner_post_id,
                    onReply: t.role === 'answer',
                    name,
                    photoPath,
                    text: body,
                    ownerText: t.owner_body,
                  }),
            subject: { personId: authorId, postId, ownerPostId: t.owner_post_id },
          }),
      }),
    ),
  );
}

// The owner's card for the post's reactions, updated at most once in 15 minutes (push_marks).
async function feedReaction(db: Db, postId: string, actorId: string): Promise<void> {
  const target = await db.rpc('push_feed_reaction_target', {
    target_post_id: postId,
    actor_id: actorId,
  });
  if (target.error) throw dbError('push_feed_reaction_target', target.error);
  const row = target.data[0];
  if (!row) return;
  const ownerId = row.recipient_id;
  await deliverNotice(db, ownerId, {
    preference: 'notify_feed',
    legacy: null,
    replace: true,
    content: async () => {
      const due = await db.rpc('push_mark_due', {
        target_user_id: ownerId,
        target_group: `reaction:${postId}`,
        min_seconds: FEED_REACTION_PUSH_SECONDS,
      });
      if (due.error) throw dbError('push_mark_due', due.error);
      if (!due.data) return null;
      const list = await db.rpc('venue_feed_reactions_for', {
        target_user_id: ownerId,
        target_post_id: postId,
        page_size: 2,
      });
      if (list.error) throw dbError('venue_feed_reactions_for', list.error);
      const content = feedReactionContent({
        ownerPostId: postId,
        postId: row.open_post_id,
        onReply: row.is_reply,
        reactors: list.data.map((r) => ({
          name: r.display_name,
          photoPath: r.photo_path ?? null,
          kind: r.kind,
        })),
        total: list.data[0]?.total ?? 0,
        ownerText: row.owner_body,
      });
      const first = list.data[0];
      if (!content || !first) return null;
      return {
        content,
        subject: { personId: first.reactor_id, postId, people: list.data.map((r) => r.reactor_id) },
      };
    },
  });
}
