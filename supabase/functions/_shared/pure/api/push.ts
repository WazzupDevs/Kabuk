import type { PushChannel, PushItem } from '../push.ts';

// Request and response shapes of the `push` Edge Function (docs/SPEC_V4.md §4.AB). The phone's
// notification code calls it with the device key account/register-push gave it (format 2), not with
// a session: it runs while the app may be closed. A key that is unknown, revoked or replaced answers
// unauthorized alike.
type Keyed = { deviceKey: string };

// The notifications waiting for this phone, oldest first, with the lock screen's summary of each
// channel. A notification that ran out (an invite after 2 minutes) is not listed.
export type PushFetchRequest = Keyed & { action: 'fetch' };
export type PushFetchResponse = {
  items: PushItem[];
  lock: Partial<Record<PushChannel, { title: string; body: string }>>;
};

// The phone drew them: they leave the outbox. Ids it does not have are ignored.
export type PushAckRequest = Keyed & { action: 'ack'; ids: string[] };

// "Yanıtla" on a message: sent as dm/send sends it (the same checks, rule 7), then the conversation
// is read.
export type PushReplyRequest = Keyed & { action: 'reply'; threadId: string; body: string };
export type PushReplyResponse = { ok: true; messageId: string; createdAt: string };

// "Yanıtla" on a feed reply: an answer to it, written as venue-feed/post writes it (the same checks,
// rule 7; at the writer's live check-in). The same clientId again is the same post.
export type PushFeedReplyRequest = Keyed & {
  action: 'reply';
  postId: string;
  body: string;
  clientId?: string;
};
export type PushFeedReplyResponse = { ok: true; postId: string };

// "Okundu" on a message: as dm/read.
export type PushReadRequest = Keyed & { action: 'read'; threadId: string };

// "Reddet" on a table invite (joining needs the app), "Kabul et" and "Reddet" on a friend request:
// as rooms/answer-invite and friends/respond. A decline reaches nobody (rule 5).
export type PushRespondRequest = Keyed &
  (
    | { action: 'respond'; inviteId: string; accept: false }
    | { action: 'respond'; requestId: string; accept: boolean }
  );

export type PushRequest =
  | PushFetchRequest
  | PushAckRequest
  | PushReplyRequest
  | PushFeedReplyRequest
  | PushReadRequest
  | PushRespondRequest;

export type PushOkResponse = { ok: true };
