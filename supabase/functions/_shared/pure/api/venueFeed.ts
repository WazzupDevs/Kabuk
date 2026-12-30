// `venue-feed` Edge Function, shared with the mobile app (docs/SPEC_V4.md §4.Y).
import type { ReportReason } from '../chat.ts';
import type { OwnVenuePost, VenuePost, VenuePostReaction } from '../venueFeed.ts';

export type VenueFeedRequest =
  // A post, or with replyTo a reply to a visible post of the same feed (never to a reply). The
  // author writes with their profile whatever the check-in's identity; without a profile photo it
  // is photo_required. With quoteOf, a post quoting a visible post (never a reply) of the same
  // feed; a reply never quotes; out of reach it is quote_unavailable. The same clientId again is
  // the same post (the first one's postId; nothing written, counted or broadcast); with another
  // body, replyTo, quoteOf or answerOf it is client_id_reused. With replyTo and answerOf, a reply
  // naming the reply of the same post it answers (one the author sees and has not muted; out of
  // reach it is reply_unavailable); the replies stay one list.
  | {
      action: 'post';
      venueId: string;
      body: string;
      replyTo?: string;
      quoteOf?: string;
      answerOf?: string;
      clientId?: string;
    }
  // One page of posts, newest first; empty without a live check-in in the feed. The next page goes
  // on from the last post (`beforeId`); `before`, its time, is for a post that is gone since and for
  // the apps from before `beforeId`.
  | { action: 'page'; venueId: string; before?: string; beforeId?: string }
  // One page of the caller's own posts, newest first, each with its venue
  // (the own profile only; no check-in needed).
  | { action: 'mine'; before?: string }
  // One page of a post's replies, newest first; empty when the caller cannot see the post.
  | { action: 'replies'; postId: string; before?: string; beforeId?: string }
  // The caller's reaction (default like) on a visible post or reply; another kind replaces the
  // first; the same call again changes nothing.
  | { action: 'like'; postId: string; reaction?: VenuePostReaction }
  | { action: 'unlike'; postId: string }
  // The author's own post or reply, gone for everyone; another's or a gone one is not_found.
  | { action: 'delete'; postId: string }
  // A visible post or reply of another; the answer is the same whatever happened.
  | { action: 'report'; postId: string; reason: ReportReason }
  // The author's profiled identity, muted in the feed and in the venue and district chats. The
  // list and unmute are the venue chat's (venue-chat/mutes, unmute).
  | { action: 'mute'; postId: string }
  // Who left which reaction on the caller's own post or reply, newest first (docs/SPEC_V4.md §4.Y):
  // only its author reads it, wherever they are (owner, 17 Aralık); empty for anyone else. Not the
  // caller's own, not across a block, not a muted identity. `total` counts them all.
  | { action: 'reactions'; postId: string };

export type VenueFeedPostResponse = { postId: string };
// `today`: how many posts of the last 24 hours the reader's own feed holds, counted to 100 (the
// first page only; beside the "Akış" word).
export type VenueFeedPageResponse = { posts: VenuePost[]; today?: number };
export type VenueFeedMuteResponse = { muteId: string };
export type VenueFeedMineResponse = { posts: OwnVenuePost[] };
export type VenueFeedReaction = {
  displayName: string;
  photoUrl: string | null;
  reaction: VenuePostReaction;
  createdAt: string;
  // The row's key for "Ekle" (friends/request { venueReactionRef }), the person's age, whether the
  // two are friends and the reader's own waiting press ("Bekliyor", friends/withdraw { sentId }).
  // Optional: a server from before them sends none.
  ref?: string;
  age?: number | null;
  friend?: boolean;
  sentId?: string | null;
};
export type VenueFeedReactionsResponse = { reactions: VenueFeedReaction[]; total: number };
