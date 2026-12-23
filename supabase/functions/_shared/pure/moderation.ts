// In-app moderation (docs/SPEC_V4.md §4.AF): what a moderator may hide, and the evidence of a
// report as it goes to the moderator's phone. Rule 4: no account id, profile id or check-in id
// reaches any phone, a moderator's included; a photo goes only as the report's own copy.

// The rows a moderator hides one by one (hidden_at, as enough reports would).
export const MODERATION_HIDE_TARGETS = [
  'venue_post',
  'venue_chat',
  'district_chat',
  'venue_capsule',
  'venue_capsule_answer',
] as const;
export type ModerationHideTarget = (typeof MODERATION_HIDE_TARGETS)[number];

// The open reports one queue page shows, oldest first.
export const MODERATION_QUEUE_SIZE = 50;

// A moderator's note on an action (moderation_actions.note).
export const MODERATION_NOTE_MAX = 500;

// Keys dropped from a report's snapshots before they leave the server: every id of any kind (snake
// or camel case; the moderator needs none, and a new one cannot slip through), storage paths (the
// photo goes as the report's copy), the venue (rule 4: a venue never goes to anyone) and the
// reporter's own name at the table (own_alias, and the name on a message from: 'reporter'): the
// moderator judges what was reported, not who reported it.
const DROPPED_KEY =
  /(^id$|_id$|[a-z]Id$|_ids$|[a-z]Ids$|_path$|[a-z]Path$|^venue|^own_|^own[A-Z]|reporter)/;

const NAME_KEY = /^(alias|sender_alias|senderAlias|display_name|displayName|nick)$/;

// The snapshot with those keys taken out, at any depth; everything else as stored.
export function moderationEvidence(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(moderationEvidence);
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    const byReporter = 'from' in value && value.from === 'reporter';
    for (const [key, inner] of Object.entries(value)) {
      if (DROPPED_KEY.test(key) || (byReporter && NAME_KEY.test(key))) continue;
      out[key] = moderationEvidence(inner);
    }
    return out;
  }
  return value;
}

// Which row of a report a moderator can hide, if any.
export function hideTargetOf(report: {
  target_type: string;
  venue_post_id: string | null;
  venue_chat_message_id: string | null;
  district_chat_message_id: string | null;
  venue_capsule_id: string | null;
  venue_capsule_answer_id: string | null;
}): { type: ModerationHideTarget; id: string } | null {
  if (report.venue_post_id) return { type: 'venue_post', id: report.venue_post_id };
  if (report.venue_chat_message_id) {
    return { type: 'venue_chat', id: report.venue_chat_message_id };
  }
  if (report.district_chat_message_id) {
    return { type: 'district_chat', id: report.district_chat_message_id };
  }
  // An answer's report names its capsule too: the answer is what was reported. If the answer is gone,
  // nothing is left to hide (target_type says it was not the capsule).
  if (report.venue_capsule_answer_id) {
    return { type: 'venue_capsule_answer', id: report.venue_capsule_answer_id };
  }
  if (report.venue_capsule_id && report.target_type === 'venue_capsule') {
    return { type: 'venue_capsule', id: report.venue_capsule_id };
  }
  return null;
}

// A report's kept messages or posts as the moderator's screen shows them: who (the name shown then,
// if any), what they wrote, whether it is the reported one, and, where the snapshot says it, whose
// it is: a reporter's own words must not read as the reported person's. Snapshots differ by where the report
// came from (body or text; display_name, alias or nick); anything else in them is left out.
export type EvidenceMessage = {
  who: string | null;
  text: string;
  reported: boolean;
  from: 'reporter' | 'reported' | 'other' | null;
};

function str(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

export function evidenceMessages(messages: unknown): EvidenceMessage[] {
  if (!Array.isArray(messages)) return [];
  const out: EvidenceMessage[] = [];
  for (const m of messages) {
    if (m === null || typeof m !== 'object') continue;
    const r = m as Record<string, unknown>;
    const text = str(r.body) ?? str(r.text) ?? str(r.content);
    if (text === null) continue;
    out.push({
      who: str(r.display_name) ?? str(r.alias) ?? str(r.nick),
      text,
      reported: r.reported === true,
      from: r.from === 'reporter' || r.from === 'reported' || r.from === 'other' ? r.from : null,
    });
  }
  return out;
}

// The kept messages say who wrote them, and none is the reported person's: nothing here speaks
// against that person.
export function reportedWroteNothing(messages: readonly EvidenceMessage[]): boolean {
  return (
    messages.length > 0 &&
    messages.every((m) => m.from !== null && m.from !== 'reported' && !m.reported)
  );
}

// A report's kept profile: the name and the bio, if it kept them.
export function evidenceProfile(
  profile: unknown,
): { name: string | null; bio: string | null } | null {
  if (profile === null || typeof profile !== 'object' || Array.isArray(profile)) return null;
  const r = profile as Record<string, unknown>;
  const name = str(r.display_name) ?? str(r.alias) ?? str(r.nick);
  const bio = str(r.bio);
  return name === null && bio === null ? null : { name, bio };
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64(bytes: readonly number[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = bytes[i + 1];
    const c = bytes[i + 2];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out += B64.charAt((n >> 18) & 63) + B64.charAt((n >> 12) & 63);
    out += b === undefined ? '=' : B64.charAt((n >> 6) & 63);
    out += c === undefined ? '=' : B64.charAt(n & 63);
  }
  return out;
}

// A bytea column as PostgREST returns it ("\x" and hex) to a JPEG data URL; null if it is not one.
export function photoDataUrl(hex: string | null): string | null {
  if (!hex || !hex.startsWith('\\x') || hex.length < 4 || hex.length % 2 !== 0) return null;
  const body = hex.slice(2);
  if (!/^[0-9a-f]+$/i.test(body)) return null;
  const bytes: number[] = [];
  for (let i = 0; i < body.length; i += 2) bytes.push(parseInt(body.slice(i, i + 2), 16));
  return `data:image/jpeg;base64,${base64(bytes)}`;
}
