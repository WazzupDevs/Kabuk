export type ErrorCode =
  | 'bad_request'
  | 'unauthorized'
  | 'consent_outdated'
  | 'onboarding_required'
  | 'profile_required'
  | 'under_age'
  | 'birth_date_invalid'
  | 'venue_not_found'
  | 'too_far'
  | 'location_mocked'
  | 'alias_exhausted'
  | 'spot_required'
  | 'spot_invalid'
  | 'different_spot'
  | 'in_room'
  | 'reroll_limit'
  | 'proposal_pending'
  | 'no_proposal'
  | 'no_active_table'
  | 'already_in_room'
  | 'room_not_available'
  | 'request_pending'
  | 'rate_limited'
  | 'request_expired'
  | 'request_not_found'
  | 'not_in_room'
  | 'nothing_to_block'
  | 'nothing_to_remove'
  | 'message_invalid'
  | 'profanity_rejected'
  | 'wrong_concept'
  | 'two_tables'
  | 'not_owner'
  | 'needs_two_tables'
  | 'game_in_progress'
  | 'no_game'
  | 'not_describer'
  | 'turn_over'
  | 'turn_not_started'
  | 'not_your_seat'
  | 'not_player'
  | 'not_enough_players'
  | 'too_many_players'
  | 'no_objections_left'
  | 'no_passes_left'
  | 'too_soon'
  | 'no_cards'
  | 'not_holder'
  | 'not_starter'
  | 'not_found'
  // The favourite film and song's catalogue (TMDB, Apple) cannot be reached now (§4.AH).
  | 'media_unavailable'
  // The kimya test's answers are not the round last given (§4.AI.1).
  | 'round_mismatch'
  // The profile's owner does not let others share it (§4.AM).
  | 'profile_not_shared'
  // Usernames (§4.AN): not a name; taken, held or refused; changed less than 30 days ago.
  | 'username_invalid'
  | 'username_taken'
  | 'username_too_soon'
  | 'reply_unavailable'
  | 'quote_unavailable'
  | 'pin_limit'
  | 'thread_archived'
  | 'edit_expired'
  | 'edit_limit'
  | 'photo_required'
  | 'identity_mismatch'
  | 'identity_switch_used'
  | 'district_required'
  | 'gate_closed'
  | 'question_expired'
  | 'no_question'
  | 'no_session'
  | 'not_due'
  | 'nick_refresh_too_soon'
  | 'client_id_reused'
  | 'icon_taken'
  | 'already_in_table'
  | 'table_full'
  | 'forbidden'
  | 'invite_unavailable'
  | 'wrong_side'
  | 'not_leader'
  | 'display_name_required'
  | 'display_name_invalid'
  | 'bio_invalid'
  | 'contact_not_allowed'
  | 'photo_invalid'
  | 'already_friends'
  | 'not_friends'
  | 'not_judge'
  | 'not_captain'
  | 'not_guesser'
  | 'not_your_turn'
  | 'bad_clue'
  | 'clue_on_board'
  | 'tile_open'
  | 'not_pointed'
  | 'action_id_conflict'
  | 'seq_conflict'
  | 'content_unavailable'
  | 'pack_locked'
  | 'no_pack'
  | 'not_owned'
  | 'slot_conflict'
  | 'questions_exhausted'
  | 'captain_missing'
  | 'not_in_team'
  | 'no_offer'
  | 'not_candidate'
  | 'no_candidate'
  | 'method_not_allowed'
  | 'update_required'
  | 'feature_off'
  // login/firebase: the number may not sign up (not a Turkish mobile, banned).
  | 'signup_not_allowed'
  | 'internal';

export type ApiErrorBody = { error: { code: ErrorCode; message: string } };

export class AppError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = 'AppError';
    this.code = code;
  }
}

export function toErrorBody(code: ErrorCode, message: string): ApiErrorBody {
  return { error: { code, message } };
}

export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null || !('error' in value)) return false;
  const error = (value as { error: unknown }).error;
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { code?: unknown }).code === 'string' &&
    typeof (error as { message?: unknown }).message === 'string'
  );
}

// Codes the database functions raise (errcode P0001, message = code). Anything else is internal.
const DOMAIN_ERROR_CODES: readonly ErrorCode[] = [
  // A value zod cannot check alone (a Sahtekar vote for the voter's own seat, a guess outside the
  // options).
  'bad_request',
  'no_active_table',
  'already_in_room',
  'spot_required',
  'spot_invalid',
  'different_spot',
  'in_room',
  'reroll_limit',
  // No free table name at the venue (rooms/reroll-name, rooms/create; docs/SPEC_V4.md §4.E).
  'alias_exhausted',
  'proposal_pending',
  'no_proposal',
  'room_not_available',
  'request_pending',
  'rate_limited',
  'request_expired',
  'request_not_found',
  'not_in_room',
  'nothing_to_block',
  'nothing_to_remove',
  'wrong_concept',
  'two_tables',
  'not_owner',
  'needs_two_tables',
  'game_in_progress',
  'no_game',
  'not_describer',
  'turn_over',
  'turn_not_started',
  'not_your_seat',
  'not_player',
  'not_enough_players',
  'too_many_players',
  'no_objections_left',
  'no_passes_left',
  'too_soon',
  'no_cards',
  // Sprengja (§4.F "Adım 4.6.8"): a throw from one without the bomb; a card or fuse pressed by
  // one who does not start the round.
  'not_holder',
  'not_starter',
  'not_friends',
  'not_judge',
  // Replies and reactions (docs/SPEC_V3.md §21): a quoted message out of reach, a reacted one gone.
  'reply_unavailable',
  // Mekan akışı (§4.Y): a quoted post out of reach.
  'quote_unavailable',
  'not_found',
  'media_unavailable',
  'round_mismatch',
  'profile_not_shared',
  'username_invalid',
  'username_taken',
  'username_too_soon',
  // DM yönetimi (docs/SPEC_V4.md §4.X): a sixth pin, a pin in the archive, an edit too late, a
  // sixth real edit of one message.
  'pin_limit',
  'thread_archived',
  'edit_expired',
  'edit_limit',
  // "Profilimle" needs a visible profile photo; the venue chat mode is chosen once per check-in
  // (docs/SPEC_V3.md §22.G).
  'photo_required',
  // The check-in's identity (docs/SPEC_V4.md §4.D): one change per check-in; a message sent with a
  // stale identity is not written. The nick is refreshed once in 30 days (K-9).
  'identity_mismatch',
  'identity_switch_used',
  // Semte Git (docs/SPEC_V4.md §4.V).
  'district_required',
  'gate_closed',
  'question_expired',
  'no_question',
  'no_session',
  'not_due',
  'nick_refresh_too_soon',
  // A venue chat message's client id used again for another message (venue_chat_send_once).
  'client_id_reused',
  // An account without a nick cannot write an anonymous venue chat message (venue_chat_send).
  'onboarding_required',
  // A table's icon (docs/SPEC_V4.md §4.E, K-45): another open or running table at the venue has it.
  'icon_taken',
  // The table of people (§4.E): one table at a time; at most MAX_TABLE_PHONES phones together.
  'already_in_table',
  'table_full',
  // In-app moderation (docs/SPEC_V4.md §4.AF): the caller is not a moderator, or the report is
  // about one.
  'forbidden',
  // A table invite that ran out, a closed or full table, an owner who is not the inviter any more:
  // one answer for all (docs/SPEC_V4.md §4.G).
  'invite_unavailable',
  // Teams (§22.B, §22.D): an account goes back only to its side; only a leader ends the room.
  'wrong_side',
  'not_leader',
  // start_paced_table_session: the venue cannot have been reached since the last check-in.
  'too_far',
];

export function isDomainErrorCode(value: string): value is ErrorCode {
  return (DOMAIN_ERROR_CODES as readonly string[]).includes(value);
}
