import type { Db } from './auth.ts';
import { inBackground } from './background.ts';
import { dbError } from './db.ts';
import { AppError } from './pure/errors.ts';
import {
  PUSH_FORMAT,
  PUSH_OUTBOX_HOURS,
  type PushContent,
  type PushIcon,
  type PushMessage,
  type PushPreference,
} from './pure/push.ts';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

async function post(message: Record<string, unknown>): Promise<void> {
  const res = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(message),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`push failed (${res.status})`);
  // Expo answers 200 even when it could not hand the message on (no FCM credentials, a token it no
  // longer knows): the reason is in the ticket. Only its code goes to the log, never the token.
  const ticket = ((await res.json().catch(() => null)) as { data?: unknown } | null)?.data;
  const t = (Array.isArray(ticket) ? ticket[0] : ticket) as
    { status?: string; details?: { error?: string } } | undefined;
  if (t?.status === 'error') console.error('push ticket', { error: t.details?.error ?? 'unknown' });
}

// Today's push, for a phone that did not register format 2 (an older app): drawn by
// expo-notifications. Best effort: a missing token or an unreachable push service never fails the
// request. No Expo account is needed to send to Expo push tokens.
export async function sendPush(token: string | null, message: PushMessage): Promise<void> {
  if (!token) return;
  await post({
    to: token,
    title: message.title,
    body: message.body,
    sound: 'default',
    // Android: Expo sends a data message, the app's expo-notifications draws it and reads `kind`
    // for its icon (pure/push.ts → PushMessage).
    data: { kind: message.kind, ...(message.target ? { target: message.target } : {}) },
  });
}

// A format-2 phone (docs/SPEC_V4.md §4.AB): a data message with no title and no body, only that
// something of this kind waits; the phone reads it with push/fetch and draws it itself. Nothing in it
// names a person, a table or a message.
async function sendDataPush(token: string, kind: PushIcon, ttlSeconds: number): Promise<void> {
  await post({ to: token, data: { v: PUSH_FORMAT, kind }, priority: 'high', ttl: ttlSeconds });
}

// A notification for one account: read against its setting (null: the join request and its accept,
// which have none), then to its phone in the format it registered. `content` is built only for a
// format-2 phone, and may say null when there is nothing to draw any more. Sent after the response.
// Kept beside the content and checked again at push/fetch, never sent to a phone: the account the
// notification shows (its photo, a block, a friendship), the DM it carries (deleted, edited), the
// feed's post (deleted, hidden, the owner no longer at the venue) and the people a reaction names.
export type PushSubject = {
  personId?: string;
  messageId?: string;
  postId?: string;
  ownerPostId?: string;
  people?: string[];
};
export type PushDraft = { content: PushContent; subject: PushSubject };

export type Notice = {
  preference: PushPreference | null;
  // null: nothing for an older app (the feed's notifications are format 2 only).
  legacy: PushMessage | null;
  content: () => Promise<PushDraft | null>;
  // When it stops meaning anything (an invite, a join request); otherwise PUSH_OUTBOX_HOURS.
  expiresAt?: string;
  // The card is replaced, not added to (a reaction's summary): the group's waiting rows go first.
  replace?: boolean;
};

export function notify(db: Db, userId: string, notice: Notice): void {
  inBackground(deliverNotice(db, userId, notice));
}

export async function deliverNotice(db: Db, userId: string, notice: Notice): Promise<void> {
  const [profile, device] = await Promise.all([
    db
      .from('profiles')
      .select('push_token, notify_dm, notify_feed, notify_friend_requests, notify_invites')
      .eq('id', userId)
      .maybeSingle(),
    db
      .from('push_devices')
      .select('format')
      .eq('user_id', userId)
      .not('key_hash', 'is', null)
      .maybeSingle(),
  ]);
  if (profile.error) throw dbError('profiles', profile.error);
  if (device.error) throw dbError('push_devices', device.error);
  const token = profile.data?.push_token;
  if (!profile.data || !token) return;
  if (notice.preference && !profile.data[notice.preference]) return;
  if (device.data?.format !== PUSH_FORMAT) {
    if (notice.legacy) await sendPush(token, notice.legacy);
    return;
  }
  const draft = await notice.content();
  if (!draft) return;
  const { content, subject } = draft;
  const now = Date.now();
  const expiresAt = notice.expiresAt ?? new Date(now + PUSH_OUTBOX_HOURS * 3600_000).toISOString();
  const ttl = Math.floor((Date.parse(expiresAt) - now) / 1000);
  if (ttl <= 0) return;
  if (notice.replace) await dropFromOutbox(db, userId, content.group);
  // Written alone, no other lock held (rule 10).
  const { error } = await db.from('push_outbox').insert({
    user_id: userId,
    kind: content.kind,
    group_key: content.group,
    content,
    subject,
    expires_at: expiresAt,
  });
  if (error) throw dbError('push_outbox', error);
  await sendDataPush(token, content.kind, ttl);
}

// The device key: 32 random bytes, base64url. Only its SHA-256 (hex) is kept (push_devices).
export function newDeviceKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '');
}

export async function hashDeviceKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// The account a device key belongs to now; an unknown, revoked or replaced key is unauthorized.
export async function requireDevice(db: Db, key: string): Promise<string> {
  const { data, error } = await db
    .from('push_devices')
    .select('user_id')
    .eq('key_hash', await hashDeviceKey(key))
    .eq('format', PUSH_FORMAT)
    .maybeSingle();
  if (error) throw dbError('push_devices', error);
  if (!data) throw new AppError('unauthorized', 'Unknown device key.');
  return data.user_id;
}

// Takes waiting notifications off a phone's outbox: those of a conversation that was read, of a
// request that was answered. Written alone (rule 10).
export async function dropFromOutbox(db: Db, userId: string, group: string): Promise<void> {
  const { error } = await db
    .from('push_outbox')
    .delete()
    .eq('user_id', userId)
    .eq('group_key', group);
  if (error) throw dbError('push_outbox', error);
}
