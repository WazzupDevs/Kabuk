// Venue feed (docs/SPEC_V4.md §4.Y): short posts of the people checked in at a venue, each with
// its author's profile. The numbers here are the only source: the Edge Function passes them to SQL.

export const VENUE_FEED = {
  maxLength: 280,
  // Per account, posts and replies together: one per 3 seconds, at most 10 in 10 minutes.
  minIntervalMs: 3000,
  windowSeconds: 600,
  windowMax: 10,
  // Likes and their takebacks, per account: at most this many changes per window (each one is a
  // broadcast the whole venue reads the page on). A call that changes nothing is not counted.
  likeWindowSeconds: 10,
  likeWindowMax: 10,
  // A post reported by this many different accounts is hidden from everyone but its author.
  hideAfterReports: 3,
  // The hourly job deletes the rate rows of an account idle this long, and a deleted post's row
  // this long after its delete. Live posts no longer expire (1 Aralık).
  keepHours: 24,
  // One page of posts or replies.
  pageSize: 30,
} as const;

// Trimmed post, or null when empty or longer than 280 characters (code points, like the
// database's char_length).
export function prepareVenuePost(raw: string): string | null {
  const body = raw.trim();
  const length = [...body].length;
  return length >= 1 && length <= VENUE_FEED.maxLength ? body : null;
}

// The reactions of a post or reply, in the bar's order (long press on Beğen). One per person;
// another replaces the first. Only counts and the reader's own go out, never who (rules 4 and 5).
export const VENUE_POST_REACTIONS = [
  'like',
  'love',
  'haha',
  'wow',
  'cute',
  'sad',
  'angry',
] as const;
export type VenuePostReaction = (typeof VENUE_POST_REACTIONS)[number];

export function isVenuePostReaction(value: string): value is VenuePostReaction {
  return (VENUE_POST_REACTIONS as readonly string[]).includes(value);
}

// One of the caller's own posts as venue-feed/mine returns it (the own profile's Gönderilerim,
// §4.Y): the venue it was written at (only its author ever gets it, rule 4), its like and reply
// counts. A reply is never one.
export type OwnVenuePost = {
  id: string;
  venueId: string;
  venueName: string;
  body: string;
  createdAt: string;
  likes: number;
  replies: number;
  // The author's own reaction, the top three and the shown quotes, as the feed's page gives them.
  reaction: VenuePostReaction | null;
  topReactions: VenuePostReaction[];
  quotes: number;
};

// One post as venue-feed/page returns it, and one reply as venue-feed/replies does (a reply has
// no replies, quotes, reply preview or quote). The author's display name and photo (signed, if
// any); no account id, no profile id, no nick. Reactions are a count, the reader's own one and the
// three most given kinds, never who. After a day `createdAt` is only the day (00:00 in Istanbul) for
// everyone but the author, in the reply preview and the quote too.
export type VenuePost = {
  id: string;
  displayName: string | null;
  photoUrl: string | null;
  body: string;
  createdAt: string;
  fromMe: boolean;
  likes: number;
  liked: boolean;
  reaction: VenuePostReaction | null;
  topReactions: VenuePostReaction[];
  replies: number;
  quotes: number;
  // The newest reply the reader may see, for the row's preview.
  lastReply: {
    displayName: string | null;
    photoUrl: string | null;
    body: string;
    createdAt: string;
  } | null;
  // The quoted post as the reader may see it now; `gone` when it was quoted but no longer is.
  quote: VenuePostQuote | null;
  // A reply only (its replies' page): the reply of the same post it answers, as the reader may see
  // it now (name and text); `gone` when it answered one the reader can no longer see.
  answer: VenuePostAnswer | null;
};

export type VenuePostAnswer =
  { gone: false; id: string; displayName: string | null; body: string } | { gone: true };

export type VenuePostQuote =
  | {
      gone: false;
      id: string;
      displayName: string | null;
      photoUrl: string | null;
      body: string;
      createdAt: string;
    }
  | { gone: true };

// The feed changed (a post, a reply, a like, a delete, a hide): no data, the reader reads the
// page again. Sent on the venue chat's topics (venueChat.ts → venueChatChannel), on every campus
// of the feed's scope.
export const VENUE_FEED_BROADCAST = 'venue_post' as const;
