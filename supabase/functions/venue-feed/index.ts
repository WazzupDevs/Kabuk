// Venue feed (docs/SPEC_V4.md §4.Y): short posts of the people checked in at a venue (at any
// campus of a university, §4.Q), each with its author's profile. Length and profanity are checked
// here; the check-in, the photo, the rate limits and the writes in SQL (20261219090000_venue_feed).
// Others learn of a change from a data-free broadcast on the venue chat's topics and read the page
// again; the page signs the authors' photos. A reply, a quote and a reaction notify the owner of the
// post they are on (feedPush.ts). Reactions are counted for everyone; who left which only its owner
// reads (`reactions`, rule 4). Nothing here carries an account id, a profile id, a nick or a table
// (rules 4 and 5).
import { requireUser, serviceClient } from '../_shared/auth.ts';
import { dbError } from '../_shared/db.ts';
import { z } from '../_shared/deps.ts';
import { notifyFeedReaction } from '../_shared/feedPush.ts';
import { handle } from '../_shared/http.ts';
import { signPhotos } from '../_shared/photos.ts';
import type {
  VenueFeedMineResponse,
  VenueFeedMuteResponse,
  VenueFeedPageResponse,
  VenueFeedPostResponse,
  VenueFeedReactionsResponse,
  VenueFeedRequest,
} from '../_shared/pure/api/venueFeed.ts';
import { ageOn, istanbulToday, parseIsoDate } from '../_shared/pure/age.ts';
import { REPORT_REASONS } from '../_shared/pure/chat.ts';
import {
  isVenuePostReaction,
  VENUE_FEED,
  VENUE_POST_REACTIONS,
  type VenuePost,
  type VenuePostReaction,
} from '../_shared/pure/venueFeed.ts';
import { announceFeed, postToFeed } from '../_shared/venueFeedPost.ts';

const before = z.iso.datetime({ offset: true }).optional();
const beforeId = z.uuid().optional();

const Body: z.ZodType<VenueFeedRequest> = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('post'),
    venueId: z.uuid(),
    body: z.string().max(2000),
    replyTo: z.uuid().optional(),
    quoteOf: z.uuid().optional(),
    answerOf: z.uuid().optional(),
    clientId: z.uuid().optional(),
  }),
  z.object({ action: z.literal('page'), venueId: z.uuid(), before, beforeId }),
  z.object({ action: z.literal('mine'), before }),
  z.object({ action: z.literal('replies'), postId: z.uuid(), before, beforeId }),
  z.object({
    action: z.literal('like'),
    postId: z.uuid(),
    reaction: z.enum(VENUE_POST_REACTIONS).optional(),
  }),
  z.object({ action: z.literal('unlike'), postId: z.uuid() }),
  z.object({ action: z.literal('delete'), postId: z.uuid() }),
  z.object({ action: z.literal('report'), postId: z.uuid(), reason: z.enum(REPORT_REASONS) }),
  z.object({ action: z.literal('mute'), postId: z.uuid() }),
  z.object({ action: z.literal('reactions'), postId: z.uuid() }),
]);

const db = serviceClient();

const announce = (venueId: string) => announceFeed(db, venueId);

// The most reactions the owner's list shows (newest first).
const REACTIONS_MAX = 200;

// The age, computed here; the birth date never leaves (rule 4).
function ageOf(birthDate: string | null): number | null {
  const born = birthDate ? parseIsoDate(birthDate) : null;
  return born ? ageOn(born, istanbulToday(new Date())) : null;
}

type Row = {
  id: string;
  display_name: string | null;
  photo_path: string | null;
  body: string;
  created_at: string;
  from_me: boolean;
  likes: number;
  liked: boolean;
  my_reaction: string | null;
  top_reactions: string[];
  replies?: number;
  quotes?: number;
  last_reply_name?: string | null;
  last_reply_photo_path?: string | null;
  last_reply_body?: string | null;
  last_reply_created_at?: string | null;
  quote_id?: string | null;
  quote_display_name?: string | null;
  quote_photo_path?: string | null;
  quote_body?: string | null;
  quote_created_at?: string | null;
  quote_gone?: boolean;
  answer_id?: string | null;
  answer_display_name?: string | null;
  answer_body?: string | null;
  answer_gone?: boolean;
};

function reaction(kind: string | null): VenuePostReaction | null {
  return kind && isVenuePostReaction(kind) ? kind : null;
}

function quoteOf(r: Row, urls: Map<string, string>): VenuePost['quote'] {
  if (r.quote_gone) return { gone: true };
  if (!r.quote_id || r.quote_body == null || !r.quote_created_at) return null;
  return {
    gone: false,
    id: r.quote_id,
    displayName: r.quote_display_name ?? null,
    photoUrl: r.quote_photo_path ? (urls.get(r.quote_photo_path) ?? null) : null,
    body: r.quote_body,
    createdAt: r.quote_created_at,
  };
}

function answerOf(r: Row): VenuePost['answer'] {
  if (r.answer_gone) return { gone: true };
  if (!r.answer_id || r.answer_body == null) return null;
  return {
    gone: false,
    id: r.answer_id,
    displayName: r.answer_display_name ?? null,
    body: r.answer_body,
  };
}

// Each distinct photo path is signed once.
async function posts(rows: Row[]): Promise<VenueFeedPageResponse> {
  const urls = await signPhotos(db, [
    ...new Set(
      rows
        .flatMap((r) => [r.photo_path, r.quote_photo_path, r.last_reply_photo_path])
        .filter((p): p is string => !!p),
    ),
  ]);
  return {
    posts: rows.map((r) => ({
      id: r.id,
      displayName: r.display_name,
      photoUrl: r.photo_path ? (urls.get(r.photo_path) ?? null) : null,
      body: r.body,
      createdAt: r.created_at,
      fromMe: r.from_me,
      likes: r.likes,
      liked: r.liked,
      reaction: reaction(r.my_reaction),
      topReactions: r.top_reactions.map(reaction).filter((k) => k !== null),
      replies: r.replies ?? 0,
      quotes: r.quotes ?? 0,
      lastReply:
        r.last_reply_body != null && r.last_reply_created_at
          ? {
              displayName: r.last_reply_name ?? null,
              photoUrl: r.last_reply_photo_path
                ? (urls.get(r.last_reply_photo_path) ?? null)
                : null,
              body: r.last_reply_body,
              createdAt: r.last_reply_created_at,
            }
          : null,
      quote: quoteOf(r, urls),
      answer: answerOf(r),
    })),
  };
}

Deno.serve(
  handle(
    async (
      req,
      raw,
    ): Promise<
      | VenueFeedPostResponse
      | VenueFeedPageResponse
      | VenueFeedMineResponse
      | VenueFeedMuteResponse
      | VenueFeedReactionsResponse
      | { ok: true }
    > => {
      const body = Body.parse(raw);
      const user = await requireUser(req, db);

      if (body.action === 'page') {
        // The first page carries the day's count too (beside the "Akış" word); a later one does not.
        const [page, today] = await Promise.all([
          db.rpc('venue_feed_page_for', {
            target_user_id: user.id,
            target_venue_id: body.venueId,
            ...(body.before ? { before: body.before } : {}),
            ...(body.beforeId ? { before_id: body.beforeId } : {}),
            page_size: VENUE_FEED.pageSize,
          }),
          body.before || body.beforeId
            ? null
            : db.rpc('venue_feed_today_for', {
                target_user_id: user.id,
                target_venue_id: body.venueId,
              }),
        ]);
        if (page.error) throw dbError('venue_feed_page_for', page.error);
        if (today?.error) throw dbError('venue_feed_today_for', today.error);
        const shown = await posts(page.data);
        return today ? { ...shown, today: today.data } : shown;
      }
      // The caller's own posts with their venues: only the author reads them (rule 4).
      if (body.action === 'mine') {
        const { data, error } = await db.rpc('venue_feed_mine_for', {
          target_user_id: user.id,
          ...(body.before ? { before: body.before } : {}),
          page_size: VENUE_FEED.pageSize,
        });
        if (error) throw dbError('venue_feed_mine_for', error);
        return {
          posts: data.map((r) => ({
            id: r.id,
            venueId: r.venue_id,
            venueName: r.venue_name,
            body: r.body,
            createdAt: r.created_at,
            likes: r.likes,
            replies: r.replies,
            reaction: reaction(r.my_reaction),
            topReactions: r.top_reactions.map(reaction).filter((k) => k !== null),
            quotes: r.quotes ?? 0,
          })),
        };
      }
      if (body.action === 'replies') {
        const { data, error } = await db.rpc('venue_feed_replies_for', {
          target_user_id: user.id,
          target_post_id: body.postId,
          ...(body.before ? { before: body.before } : {}),
          ...(body.beforeId ? { before_id: body.beforeId } : {}),
          page_size: VENUE_FEED.pageSize,
        });
        if (error) throw dbError('venue_feed_replies_for', error);
        return posts(data);
      }
      if (body.action === 'like' || body.action === 'unlike') {
        const { data, error } = await db.rpc('venue_feed_like', {
          target_user_id: user.id,
          target_post_id: body.postId,
          liked: body.action === 'like',
          window_seconds: VENUE_FEED.likeWindowSeconds,
          window_max: VENUE_FEED.likeWindowMax,
          ...(body.action === 'like' && body.reaction ? { new_kind: body.reaction } : {}),
        });
        if (error) throw dbError('venue_feed_like', error);
        const row = data[0];
        if (row?.changed) {
          announce(row.post_venue_id);
          if (body.action === 'like') notifyFeedReaction(db, body.postId, user.id);
        }
        return { ok: true };
      }
      // Who left which reaction on the caller's own post or reply: only its author, wherever they
      // are (rule 4; owner, 17 Aralık); empty for anyone else. No account id goes; the age, never
      // the birth date.
      if (body.action === 'reactions') {
        const { data, error } = await db.rpc('venue_feed_own_reactions', {
          target_user_id: user.id,
          target_post_id: body.postId,
          page_size: REACTIONS_MAX,
        });
        if (error) throw dbError('venue_feed_own_reactions', error);
        const urls = await signPhotos(db, [
          ...new Set(data.flatMap((r) => (r.photo_path ? [r.photo_path] : []))),
        ]);
        return {
          reactions: data.flatMap((r) => {
            const kind = reaction(r.kind);
            return kind
              ? [
                  {
                    displayName: r.display_name,
                    photoUrl: r.photo_path ? (urls.get(r.photo_path) ?? null) : null,
                    reaction: kind,
                    createdAt: r.created_at,
                    ref: r.ref,
                    age: ageOf(r.birth_date),
                    friend: r.friend,
                    sentId: r.friend ? null : r.sent_id,
                  },
                ]
              : [];
          }),
          total: data[0]?.total ?? 0,
        };
      }
      if (body.action === 'delete') {
        const { data, error } = await db.rpc('venue_feed_delete', {
          target_user_id: user.id,
          target_post_id: body.postId,
        });
        if (error) throw dbError('venue_feed_delete', error);
        announce(data);
        return { ok: true };
      }
      // Nothing goes to the muted person, no broadcast either (rule 5).
      if (body.action === 'mute') {
        const { data, error } = await db.rpc('venue_feed_mute', {
          target_user_id: user.id,
          target_post_id: body.postId,
        });
        if (error) throw dbError('venue_feed_mute', error);
        return { muteId: data };
      }
      if (body.action === 'report') {
        const { data, error } = await db.rpc('safety_report_venue_post', {
          target_user_id: user.id,
          target_post_id: body.postId,
          new_reason: body.reason,
          hide_after: VENUE_FEED.hideAfterReports,
        });
        if (error) throw dbError('safety_report_venue_post', error);
        // Hidden by this report: everyone in the feed reads the page again.
        if (data) {
          const post = await db.from('venue_posts').select('venue_id').eq('id', body.postId);
          if (post.error) throw dbError('venue_posts', post.error);
          const venueId = post.data[0]?.venue_id;
          if (venueId) announce(venueId);
        }
        return { ok: true };
      }

      const postId = await postToFeed(db, user.id, {
        venueId: body.venueId,
        body: body.body,
        ...(body.replyTo ? { replyTo: body.replyTo } : {}),
        ...(body.quoteOf ? { quoteOf: body.quoteOf } : {}),
        ...(body.answerOf ? { answerOf: body.answerOf } : {}),
        ...(body.clientId ? { clientId: body.clientId } : {}),
      });
      return { postId };
    },
  ),
);
