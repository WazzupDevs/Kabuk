// Zaman kapsülü (deneme özelliği `time_capsule`; docs/SPEC_V4.md §4.AK): nameless capsules left at a
// venue and the answers of those who come later. Length, contact details and profanity are checked
// here; who may open what, the limits and the writes in SQL (20270125090000_venue_capsules). No name,
// nick, look, account id or time of day goes to anyone (rules 4 and 5), and nothing is broadcast.
import { requireUser, serviceClient } from '../_shared/auth.ts';
import { dbError } from '../_shared/db.ts';
import { z } from '../_shared/deps.ts';
import { requireFeature } from '../_shared/features.ts';
import { handle } from '../_shared/http.ts';
import { loadProfanity } from '../_shared/profanity.ts';
import type {
  VenueCapsuleAnswersResponse,
  VenueCapsuleLeaveResponse,
  VenueCapsuleMineResponse,
  VenueCapsuleOpenResponse,
  VenueCapsuleRequest,
  VenueCapsuleWaitingResponse,
} from '../_shared/pure/api/venueCapsule.ts';
import { REPORT_REASONS } from '../_shared/pure/chat.ts';
import { AppError } from '../_shared/pure/errors.ts';
import {
  CAPSULE_KINDS,
  type CapsuleKind,
  checkCapsuleText,
  isCapsuleKind,
  TIME_CAPSULE,
} from '../_shared/pure/timeCapsule.ts';

const text = z.string().max(2000);
const target = { capsuleId: z.uuid(), answerId: z.uuid().optional() };

const Body: z.ZodType<VenueCapsuleRequest> = z.discriminatedUnion('action', [
  z.object({ action: z.literal('waiting'), venueId: z.uuid() }),
  z.object({
    action: z.literal('leave'),
    venueId: z.uuid(),
    kind: z.enum(CAPSULE_KINDS),
    body: text,
    clientId: z.uuid(),
  }),
  z.object({ action: z.literal('open'), capsuleId: z.uuid() }),
  z.object({ action: z.literal('answer'), capsuleId: z.uuid(), body: text }),
  z.object({ action: z.literal('mine') }),
  z.object({ action: z.literal('answers'), capsuleId: z.uuid() }),
  z.object({ action: z.literal('delete'), capsuleId: z.uuid() }),
  z.object({ action: z.literal('delete-answer'), answerId: z.uuid() }),
  z.object({ action: z.literal('report'), ...target, reason: z.enum(REPORT_REASONS) }),
  z.object({ action: z.literal('block'), ...target }),
]);

const db = serviceClient();

// The row a block from a capsule leaves in Engellenenler: the same for every person.
const BLOCK_LABEL = 'Zaman kapsülü';

const keep = { keep_days: TIME_CAPSULE.keepDays };
const room = { ...keep, max_answers: TIME_CAPSULE.maxAnswers };

function kindOf(value: string): CapsuleKind {
  if (!isCapsuleKind(value)) throw new AppError('internal', 'Unknown capsule kind.');
  return value;
}

async function checked(raw: string): Promise<string> {
  const check = checkCapsuleText(raw, await loadProfanity(db));
  if (check.ok) return check.value;
  if (check.reason === 'contact') {
    throw new AppError('contact_not_allowed', 'Text contains contact details.');
  }
  if (check.reason === 'profanity') {
    throw new AppError('profanity_rejected', 'Text contains inappropriate language.');
  }
  throw new AppError('message_invalid', 'Text must be 1 to 200 characters.');
}

async function answers(userId: string, capsuleId: string): Promise<VenueCapsuleAnswersResponse> {
  const { data, error } = await db.rpc('venue_capsule_answers_for', {
    target_user_id: userId,
    target_capsule_id: capsuleId,
    ...keep,
  });
  if (error) throw dbError('venue_capsule_answers_for', error);
  return {
    answers: data.map((a) => ({
      id: a.id,
      body: a.body,
      daysAgo: a.days_ago,
      fromMe: a.from_me,
    })),
  };
}

type Response =
  | VenueCapsuleWaitingResponse
  | VenueCapsuleLeaveResponse
  | VenueCapsuleOpenResponse
  | VenueCapsuleAnswersResponse
  | VenueCapsuleMineResponse
  | { ok: true };

Deno.serve(
  handle(async (req, raw): Promise<Response> => {
    const body = Body.parse(raw);
    const user = await requireUser(req, db);
    requireFeature('time_capsule');
    const me = { target_user_id: user.id };

    switch (body.action) {
      case 'waiting': {
        const { data, error } = await db.rpc('venue_capsule_waiting', {
          ...me,
          target_venue_id: body.venueId,
          ...room,
        });
        if (error) throw dbError('venue_capsule_waiting', error);
        const [c] = data;
        return { capsule: c ? { id: c.id, kind: kindOf(c.kind), daysAgo: c.days_ago } : null };
      }
      case 'leave': {
        const { data, error } = await db.rpc('venue_capsule_leave', {
          ...me,
          target_venue_id: body.venueId,
          new_kind: body.kind,
          new_body: await checked(body.body),
          new_client_id: body.clientId,
          ...keep,
          max_live: TIME_CAPSULE.maxLive,
          max_daily: TIME_CAPSULE.maxDaily,
        });
        if (error) throw dbError('venue_capsule_leave', error);
        return { capsuleId: data };
      }
      case 'open': {
        const { data, error } = await db.rpc('venue_capsule_open', {
          ...me,
          target_capsule_id: body.capsuleId,
          ...room,
        });
        if (error) throw dbError('venue_capsule_open', error);
        const [c] = data;
        if (!c) throw new AppError('internal', 'venue_capsule_open returned no row.');
        return { capsule: { id: c.id, kind: kindOf(c.kind), body: c.body, daysAgo: c.days_ago } };
      }
      case 'answer': {
        const { error } = await db.rpc('venue_capsule_answer', {
          ...me,
          target_capsule_id: body.capsuleId,
          new_body: await checked(body.body),
          ...room,
          max_daily: TIME_CAPSULE.maxAnswersDaily,
        });
        if (error) throw dbError('venue_capsule_answer', error);
        return await answers(user.id, body.capsuleId);
      }
      case 'mine': {
        const { data, error } = await db.rpc('venue_capsules_mine', { ...me, ...keep });
        if (error) throw dbError('venue_capsules_mine', error);
        return {
          capsules: data.map((c) => ({
            id: c.id,
            kind: kindOf(c.kind),
            body: c.body,
            venueName: c.venue_name,
            daysAgo: c.days_ago,
            sealed: c.sealed,
            answers: c.answers,
            fresh: c.fresh,
          })),
        };
      }
      case 'answers': {
        const list = await answers(user.id, body.capsuleId);
        const { error } = await db.rpc('venue_capsule_seen', {
          ...me,
          target_capsule_id: body.capsuleId,
          answer_ids: list.answers.map((a) => a.id),
        });
        if (error) throw dbError('venue_capsule_seen', error);
        return list;
      }
      case 'delete': {
        const { error } = await db.rpc('venue_capsule_delete', {
          ...me,
          target_capsule_id: body.capsuleId,
        });
        if (error) throw dbError('venue_capsule_delete', error);
        return { ok: true };
      }
      case 'delete-answer': {
        const { error } = await db.rpc('venue_capsule_answer_delete', {
          ...me,
          target_answer_id: body.answerId,
        });
        if (error) throw dbError('venue_capsule_answer_delete', error);
        return { ok: true };
      }
      case 'report': {
        const { error } = await db.rpc('safety_report_venue_capsule', {
          ...me,
          target_capsule_id: body.capsuleId,
          new_reason: body.reason,
          ...keep,
          hide_after: TIME_CAPSULE.hideAfterReports,
          ...(body.answerId ? { target_answer_id: body.answerId } : {}),
        });
        if (error) throw dbError('safety_report_venue_capsule', error);
        return { ok: true };
      }
      case 'block': {
        const { error } = await db.rpc('safety_block_venue_capsule', {
          ...me,
          target_capsule_id: body.capsuleId,
          label: BLOCK_LABEL,
          ...keep,
          ...(body.answerId ? { target_answer_id: body.answerId } : {}),
        });
        if (error) throw dbError('safety_block_venue_capsule', error);
        return { ok: true };
      }
    }
  }),
);
