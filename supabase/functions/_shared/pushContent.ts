// What a format-2 phone draws for each kind (docs/SPEC_V4.md §4.AB), read when the notification
// goes: each person as the app shows them at that moment to this recipient, by the same reads the
// app's own screens use. No venue, no location, no gender (rule 4, rule 12).
import type { Db } from './auth.ts';
import { dbError } from './db.ts';
import { ageOn, istanbulToday, parseIsoDate } from './pure/age.ts';
import {
  dmContent,
  friendMatchContent,
  friendRequestContent,
  inviteContent,
  joinAcceptedContent,
  joinRequestContent,
  type JoinRequester,
} from './pure/push.ts';
import type { PushDraft } from './push.ts';

type Shown = { name: string; photoPath: string | null };

function ageOf(birthDate: string | null): number | null {
  const born = birthDate ? parseIsoDate(birthDate) : null;
  return born ? ageOn(born, istanbulToday(new Date())) : null;
}

async function profileOf(db: Db, userId: string): Promise<Shown | null> {
  const { data, error } = await db
    .from('profiles')
    .select('display_name, photo_path, photo_hidden_at')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw dbError('profiles', error);
  if (!data?.display_name) return null;
  return {
    name: data.display_name,
    photoPath: data.photo_hidden_at ? null : data.photo_path,
  };
}

// A DM: sender and recipient are friends (the thread exists only then).
export async function dmNotice(
  db: Db,
  senderId: string,
  threadId: string,
  messageId: string,
  text: string,
): Promise<PushDraft | null> {
  const sender = await profileOf(db, senderId);
  if (!sender) return null;
  return {
    content: dmContent({ threadId, senderName: sender.name, photoPath: sender.photoPath, text }),
    subject: { personId: senderId, messageId },
  };
}

// The friend request the sender has waiting at the recipient, read as the bell reads it
// (my_notifications: a block hides it, an encounter's request shows the name from the table).
export async function friendRequestNotice(
  db: Db,
  fromUserId: string,
  toUserId: string,
): Promise<PushDraft | null> {
  const request = await db
    .from('friend_requests')
    .select('id')
    .eq('from_user_id', fromUserId)
    .eq('to_user_id', toUserId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (request.error) throw dbError('friend_requests', request.error);
  if (!request.data) return null;
  const requestId = request.data.id;
  const rows = await db.rpc('my_notifications', { target_user_id: toUserId });
  if (rows.error) throw dbError('my_notifications', rows.error);
  const row = rows.data.find((r) => r.kind === 'request' && r.item_id === requestId);
  if (!row) return null;
  const fromChat = row.source === 'venue_chat';
  const name = fromChat ? row.display_name : row.other_alias;
  if (!name) return null;
  return {
    content: friendRequestContent({
      requestId,
      fromChat,
      name,
      age: fromChat ? ageOf(row.birth_date) : null,
      photoPath: fromChat ? row.photo_path : null,
    }),
    subject: { personId: fromUserId },
  };
}

// K-70: the other one of a new friendship, to the first presser.
export async function friendMatchNotice(db: Db, otherId: string): Promise<PushDraft | null> {
  const other = await profileOf(db, otherId);
  if (!other) return null;
  return {
    content: friendMatchContent({
      key: crypto.randomUUID(),
      name: other.name,
      photoPath: other.photoPath,
    }),
    subject: { personId: otherId },
  };
}

// A friend's invite, with the table's name and phones as they were when it went.
export async function inviteNotice(db: Db, inviteId: string): Promise<PushDraft | null> {
  const invite = await db
    .from('table_invites')
    .select('room_name, phones, from_session_id')
    .eq('id', inviteId)
    .maybeSingle();
  if (invite.error) throw dbError('table_invites', invite.error);
  if (!invite.data) return null;
  const session = await db
    .from('table_sessions')
    .select('user_id')
    .eq('id', invite.data.from_session_id)
    .maybeSingle();
  if (session.error) throw dbError('table_sessions', session.error);
  if (!session.data) return null;
  const ownerId = session.data.user_id;
  const owner = await profileOf(db, ownerId);
  if (!owner) return null;
  return {
    content: inviteContent({
      inviteId,
      name: owner.name,
      photoPath: owner.photoPath,
      tableName: invite.data.room_name,
      phones: invite.data.phones,
    }),
    subject: { personId: ownerId },
  };
}

// A join request to the owner, as the request card shows it: a table by its name, a profiled
// person by the profile (rooms/request-profile), an anonymous one by the nick only.
export async function joinRequestNotice(db: Db, requestId: string): Promise<PushDraft | null> {
  const jr = await db
    .from('join_requests')
    .select(
      'requester_alias, requester_profiled, requester_phones, as_member, requester_session_id',
    )
    .eq('id', requestId)
    .maybeSingle();
  if (jr.error) throw dbError('join_requests', jr.error);
  if (!jr.data) return null;
  let requester: JoinRequester;
  let personId: string | undefined;
  if (jr.data.requester_phones > 1) {
    requester = {
      kind: 'table',
      tableName: jr.data.requester_alias,
      phones: jr.data.requester_phones,
    };
  } else if (jr.data.requester_profiled) {
    const session = await db
      .from('table_sessions')
      .select('user_id')
      .eq('id', jr.data.requester_session_id)
      .maybeSingle();
    if (session.error) throw dbError('table_sessions', session.error);
    if (!session.data) return null;
    const { data, error } = await db
      .from('profiles')
      .select('display_name, birth_date, photo_path, photo_hidden_at')
      .eq('id', session.data.user_id)
      .maybeSingle();
    if (error) throw dbError('profiles', error);
    if (!data) return null;
    personId = session.data.user_id;
    requester = {
      kind: 'profiled',
      name: data.display_name ?? jr.data.requester_alias,
      age: ageOf(data.birth_date),
      photoPath: data.photo_hidden_at ? null : data.photo_path,
    };
  } else {
    requester = { kind: 'anonymous', nick: jr.data.requester_alias };
  }
  return {
    content: joinRequestContent({ requestId, asMember: jr.data.as_member, requester }),
    subject: personId ? { personId } : {},
  };
}

// The accept, to the requester: the name of the table it joined.
export async function joinAcceptedNotice(
  db: Db,
  requestId: string,
  roomId: string,
): Promise<PushDraft | null> {
  const { data, error } = await db.from('rooms').select('name').eq('id', roomId).maybeSingle();
  if (error) throw dbError('rooms', error);
  if (!data?.name) return null;
  return { content: joinAcceptedContent({ requestId, tableName: data.name }), subject: {} };
}
