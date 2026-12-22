// `venue-capsule` Edge Function, shared with the mobile app (docs/SPEC_V4.md §4.AK). Nothing here
// carries a name, a nick, a look, an account id or a time of day.
import type { ReportReason } from '../chat.ts';
import type {
  CapsuleAnswer,
  CapsuleKind,
  OpenedCapsule,
  OwnCapsule,
  WaitingCapsule,
} from '../timeCapsule.ts';

export type VenueCapsuleRequest =
  // The next capsule waiting at the venue for this check-in, or null.
  | { action: 'waiting'; venueId: string }
  // Leaves a capsule; the same clientId again is the same capsule.
  | { action: 'leave'; venueId: string; kind: CapsuleKind; body: string; clientId: string }
  // Breaks the seal of a waiting capsule; the same again reads the same.
  | { action: 'open'; capsuleId: string }
  // The one answer of someone who opened it, and then everyone's answers. The same again is the same.
  | { action: 'answer'; capsuleId: string; body: string }
  // The caller's own capsules; no check-in needed.
  | { action: 'mine' }
  // The answers on the caller's own capsule (marks them read) or on one the caller answered; empty
  // otherwise.
  | { action: 'answers'; capsuleId: string }
  | { action: 'delete'; capsuleId: string }
  | { action: 'delete-answer'; answerId: string }
  // The capsule, or with answerId one answer on it; the same answer whatever happened.
  | { action: 'report'; capsuleId: string; answerId?: string; reason: ReportReason }
  // Its nameless writer: hides that person's capsules and answers from the caller, nothing else.
  | { action: 'block'; capsuleId: string; answerId?: string };

export type VenueCapsuleWaitingResponse = { capsule: WaitingCapsule | null };
export type VenueCapsuleLeaveResponse = { capsuleId: string };
export type VenueCapsuleOpenResponse = { capsule: OpenedCapsule };
export type VenueCapsuleAnswersResponse = { answers: CapsuleAnswer[] };
export type VenueCapsuleMineResponse = { capsules: OwnCapsule[] };
