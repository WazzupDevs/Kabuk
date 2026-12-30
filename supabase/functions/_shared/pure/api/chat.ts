import type { GameFlowReportReason, ReportReason } from '../chat.ts';
import type { Reaction } from '../reactions.ts';

// `chat` and `safety` Edge Functions, shared with the mobile app.
export type ChatRequest =
  // replyTo: a message of the same room the sender can read (docs/SPEC_V3.md §21.1).
  | { action: 'send'; roomId: string; body: string; replyTo?: string }
  // The caller's table's one reaction on a message; null takes it back (§21.2).
  | { action: 'react'; messageId: string; emoji: Reaction | null }
  // The sender's own message, while it is at the open table (docs/SPEC_V4.md §4.T): `not_found`
  // for any other, a closed table and one the caller left included.
  | { action: 'delete'; messageId: string };
export type ChatResponse = { messageId: string };
export type ReactResponse = { ok: true };
export type ChatDeleteResponse = { ok: true };

export type SafetyRequest =
  // A table (docs/SPEC_V4.md §4.E): the person named by its table session id, at the table now or
  // before (`not_found` without one); the copy is the chat from the reporter's own seat on. A
  // person met in the game flow (a table or a history row) can also be reported for a wrong gender
  // (docs/SPEC_V3.md §23.D).
  | {
      action: 'report';
      target?: 'room';
      roomId: string;
      reason: GameFlowReportReason;
      sessionId?: string;
    }
  // A profile the reporter can see now (docs/arsiv/SPEC_V2.md §5.3); otherwise `not_found`, the same
  // answer profile/get gives.
  | { action: 'report'; target: 'profile'; publicId: string; reason: ReportReason }
  // The person of a profile card in the caller's DM (docs/SPEC_V4.md §4.AM): the same report, the
  // same not_found.
  | { action: 'report'; target: 'dm_profile'; messageId: string; reason: ReportReason }
  // An open table's card (docs/SPEC_V4.md §4.AO): the owner's words and, when the card shows a
  // profiled opener, the profile. A card without its person can be reported too; not_found once the
  // table left the lobby.
  | { action: 'report'; target: 'lobby'; roomId: string; reason: ReportReason }
  // Step 4: a DM thread (last 50 messages) or an encounter of the caller's own history. A history
  // report works after the room has ended; it copies the profile only if that table joined with
  // it. Nothing is written for an unknown row, and the answer does not change.
  | { action: 'report'; target: 'dm'; threadId: string; reason: ReportReason }
  | { action: 'report'; target: 'history'; historyId: string; reason: GameFlowReportReason }
  // Venue chat (docs/SPEC_V3.md §7.4): a message (with a copy of the venue's last 50), or a friend
  // request that came from the chat. Nothing is written for a message the caller cannot see.
  | { action: 'report'; target: 'venue_chat'; messageId: string; reason: ReportReason }
  | { action: 'report'; target: 'friend_request'; requestId: string; reason: ReportReason }
  // A message of the table chat (docs/SPEC_V4.md §4.T): its id and its copy. Nothing is written for
  // a message the caller cannot read at the table now or for its own, and the answer is the same.
  | { action: 'report'; target: 'room_message'; messageId: string; reason: ReportReason }
  // A Kibrit paper opened in the running game (docs/SPEC_V4.md §4.6.9, K-86): its copy and author go
  // only into the report. Nothing is written for one's own paper, an unopened or unknown one, or a
  // second report of the same paper, and the answer is the same.
  | {
      action: 'report';
      target: 'kibrit_paper';
      roomId: string;
      paperId: string;
      reason: ReportReason;
    }
  // At a table (docs/SPEC_V4.md §4.E, K-13): a person there by its table session id
  // (`nothing_to_block` without one). The owner's block takes that person out; anyone else's block
  // takes the blocker out.
  | { action: 'block'; roomId: string; sessionId?: string }
  // Step 4: a friend (ends the friendship, silently) or the account behind a history row. With
  // `report`, the report is written in the same transaction before anything is deleted.
  | { action: 'block'; publicId: string; report?: ReportReason }
  | { action: 'block'; historyId: string; report?: GameFlowReportReason }
  // The sender of a venue chat message, or of a friend request from the chat.
  | { action: 'block'; venueChatMessageId: string; report?: ReportReason }
  | { action: 'block'; friendRequestId: string; report?: ReportReason }
  // The author of a venue feed post or reply, the sender of a district chat message (C+: the
  // identity met there; docs/decisions/engelleme.md). Answers { ok: true } whatever it finds.
  | { action: 'block'; venuePostId: string }
  // The person of a profile card in the caller's DM (docs/SPEC_V4.md §4.AM).
  | { action: 'block'; dmMessageId: string; report?: ReportReason }
  | { action: 'block'; districtChatMessageId: string }
  // The opener an open table's card shows, with the identity it shows (§4.AO); not_found when it
  // shows nobody now.
  | { action: 'block'; lobbyRoomId: string }
  | { action: 'unblock'; blockId: string };
export type SafetyResponse = { ok: true };
