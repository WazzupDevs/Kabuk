// `moderation` Edge Function, shared with the mobile app (docs/SPEC_V4.md §4.AF). Every action but
// `me` is forbidden for an account that is not a moderator. Rule 4: nothing here carries an account
// id, a profile id or a check-in id; a report is named by its own id.
import type { ModerationHideTarget } from '../moderation.ts';

export type ModerationRequest =
  // Whether the caller is a moderator (the app shows the queue and the hide rows only then).
  | { action: 'me' }
  // Open reports, oldest first, one page (MODERATION_QUEUE_SIZE); before: the last row's createdAt.
  | { action: 'queue'; before?: string }
  // One report in full: its evidence without ids, and the kept photo and cover as data URLs.
  | { action: 'show'; reportId: string }
  // Hides a feed post or reply, a venue chat or district chat message for everyone but its author,
  // and closes the open reports on it. With reportId, from the queue; without, from the post or
  // message the moderator sees. { ok: true } also when it was already hidden or is gone.
  | { action: 'hide'; target: ModerationHideTarget; id: string; reportId?: string; note?: string }
  // From the queue: hides the row the report is about (as hide with its target and id, which the
  // phone never gets). not_found when the report is about no post or message.
  | { action: 'hide-report'; reportId: string; note?: string }
  // The reported account's profile photo and cover go; the report closes. Only for a report that
  // kept the photo or the cover (canRemovePhoto); otherwise not_found.
  | { action: 'remove-photo'; reportId: string; note?: string }
  // The reported account is banned: its number cannot sign up again and the account is deleted.
  | { action: 'ban'; reportId: string; note?: string }
  // The report closes with nothing done.
  | { action: 'dismiss'; reportId: string; note?: string };

export type ModerationMeResponse = { moderator: boolean };

export type ModerationQueueItem = {
  reportId: string;
  createdAt: string;
  reason: string;
  targetType: string;
  // What the report kept: the messages or posts around it, the profile; ids taken out.
  messages: unknown;
  profile: unknown;
  context: unknown;
  // Whether the report kept the photo or the cover (show sends them).
  hasPhoto: boolean;
  hasCover: boolean;
  // What the moderator can do from this report.
  canHide: boolean;
  // Only a report that kept the photo or the cover: the moderator removes what it saw.
  canRemovePhoto: boolean;
  canBan: boolean;
};

export type ModerationQueueResponse = { reports: ModerationQueueItem[] };

export type ModerationShowResponse = {
  report: ModerationQueueItem & { photo: string | null; cover: string | null };
};

export type ModerationOkResponse = { ok: true };
