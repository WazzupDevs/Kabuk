import { z } from './deps.ts';
import {
  APP_BUILD_HEADER,
  APP_PLATFORM_HEADER,
  minBuildFor,
  needsUpdate,
  platformFrom,
} from './pure/appVersion.ts';
import { AppError, type ErrorCode, toErrorBody } from './pure/errors.ts';

const STATUS: Record<ErrorCode, number> = {
  bad_request: 400,
  consent_outdated: 409,
  onboarding_required: 403,
  profile_required: 409,
  under_age: 403,
  birth_date_invalid: 422,
  venue_not_found: 404,
  too_far: 403,
  location_mocked: 403,
  alias_exhausted: 409,
  spot_required: 422,
  spot_invalid: 422,
  different_spot: 409,
  in_room: 409,
  reroll_limit: 429,
  proposal_pending: 409,
  no_proposal: 409,
  no_active_table: 409,
  already_in_room: 409,
  room_not_available: 409,
  request_pending: 409,
  rate_limited: 429,
  request_expired: 409,
  request_not_found: 404,
  not_in_room: 403,
  nothing_to_block: 409,
  nothing_to_remove: 409,
  message_invalid: 400,
  profanity_rejected: 422,
  wrong_concept: 409,
  two_tables: 409,
  not_owner: 403,
  needs_two_tables: 409,
  game_in_progress: 409,
  no_game: 409,
  questions_exhausted: 409,
  not_describer: 403,
  turn_over: 409,
  turn_not_started: 409,
  not_your_seat: 403,
  not_player: 403,
  not_holder: 409,
  not_starter: 403,
  not_enough_players: 409,
  too_many_players: 409,
  no_objections_left: 409,
  no_passes_left: 409,
  too_soon: 429,
  no_cards: 500,
  not_found: 404,
  // A catalogue's trouble, not ours: not a 5xx (no retry, no error report).
  media_unavailable: 424,
  round_mismatch: 409,
  profile_not_shared: 403,
  username_invalid: 400,
  username_taken: 409,
  username_too_soon: 409,
  reply_unavailable: 409,
  quote_unavailable: 409,
  pin_limit: 409,
  thread_archived: 409,
  edit_expired: 409,
  edit_limit: 409,
  photo_required: 409,
  identity_mismatch: 409,
  district_required: 409,
  gate_closed: 403,
  question_expired: 409,
  no_question: 409,
  no_session: 409,
  not_due: 409,
  client_id_reused: 409,
  identity_switch_used: 409,
  nick_refresh_too_soon: 409,
  icon_taken: 409,
  already_in_table: 409,
  table_full: 409,
  forbidden: 403,
  invite_unavailable: 409,
  wrong_side: 409,
  not_leader: 403,
  display_name_required: 409,
  display_name_invalid: 422,
  bio_invalid: 422,
  contact_not_allowed: 422,
  photo_invalid: 422,
  already_friends: 409,
  not_friends: 403,
  not_judge: 403,
  not_captain: 403,
  not_guesser: 403,
  not_your_turn: 409,
  bad_clue: 422,
  clue_on_board: 422,
  tile_open: 409,
  not_pointed: 409,
  action_id_conflict: 409,
  seq_conflict: 409,
  content_unavailable: 409,
  pack_locked: 409,
  no_pack: 409,
  not_owned: 409,
  slot_conflict: 409,
  captain_missing: 409,
  not_in_team: 409,
  no_offer: 409,
  not_candidate: 409,
  no_candidate: 409,
  unauthorized: 401,
  method_not_allowed: 405,
  update_required: 426,
  feature_off: 404,
  signup_not_allowed: 403,
  internal: 500,
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function errorResponse(code: ErrorCode, message: string): Response {
  return json(toErrorBody(code, message), STATUS[code]);
}

// Wraps a handler: POST + JSON only, and every failure leaves as `{ error: { code, message } }`.
// Every function refuses builds older than its platform's minimum (MIN_APP_BUILD, MIN_APP_BUILD_IOS) before doing anything (forced update gate;
// pure/appVersion.ts). Read per request, so a new minimum applies without a redeploy. `updateGate:
// false` is for a caller that is not the app's JS and sends no build: the phone's notification code
// (push), which only a format-2 app (0.13 and later) has; gated, every notification would be lost.
export function handle(
  fn: (req: Request, body: unknown) => Promise<unknown>,
  opts: { updateGate?: boolean } = {},
) {
  return async (req: Request): Promise<Response> => {
    const minBuild = minBuildFor(platformFrom(req.headers.get(APP_PLATFORM_HEADER)), {
      android: Deno.env.get('MIN_APP_BUILD'),
      ios: Deno.env.get('MIN_APP_BUILD_IOS'),
    });
    if (opts.updateGate !== false && needsUpdate(req.headers.get(APP_BUILD_HEADER), minBuild)) {
      return errorResponse('update_required', 'This version of the app is too old. Update it.');
    }
    if (req.method !== 'POST') {
      return errorResponse('method_not_allowed', 'Only POST is supported.');
    }
    try {
      let body: unknown;
      try {
        body = await req.json();
      } catch {
        throw new AppError('bad_request', 'Body must be JSON.');
      }
      return json(await fn(req, body));
    } catch (err) {
      if (err instanceof AppError) return errorResponse(err.code, err.message);
      if (err instanceof z.ZodError) return errorResponse('bad_request', 'Invalid request.');
      // What went wrong, without what was in it: a database error's `details` and `hint` carry the
      // row's values ("Key (x)=(y)"), so only its code and message go to the log.
      const e = (typeof err === 'object' && err !== null ? err : {}) as Record<string, unknown>;
      console.error('internal', {
        name: e.name,
        code: e.code,
        message: String(e.message ?? err).slice(0, 300),
        stack: err instanceof Error ? err.stack : undefined,
      });
      return errorResponse('internal', 'Unexpected error.');
    }
  };
}
