import { APP_NAME } from './brand.ts';
import type { PushTarget } from './navigation.ts';

// Push notification texts are built on the server, so they live here rather than in the app's
// tr.ts (which re-exports them). A join request carries only the asking
// table's phone count, never a name (rule 4; docs/SPEC_V4.md §4.E).

// `kind`: the status bar icon the phone draws (Aura BildirimSimgeleri, 3 Kasım; the patched
// expo-notifications draws res/drawable/ic_bildirim_<kind>, a kind it has no icon for the default
// one). It names only what the title already says. `target`: the screen a tap opens
// (docs/SPEC_V3.md §18.3); no id, no sender, no content.
export const PUSH_ICONS = [
  'dm',
  'arkadas_istegi',
  'arkadas_oldunuz',
  'masa_daveti',
  'katilma_istegi',
  'istek_kabul',
  'akis_yanit',
  'akis_alinti',
  'akis_ifade',
  'sikayet',
] as const;
export type PushIcon = (typeof PUSH_ICONS)[number];
export type PushMessage = { title: string; body: string; kind: PushIcon; target?: PushTarget };

// No name: the lock screen shows neither the asking table's name nor the person's; the request card
// in the app shows it (docs/SPEC_V4.md §4.E). Only the phone count goes.
export function joinRequestPush(phones: number): PushMessage {
  return {
    title: 'Katılma isteği',
    kind: 'katilma_istegi',
    body:
      phones > 1
        ? `${phones} kişilik bir masa masana katılmak istiyor.`
        : 'Biri masana katılmak istiyor.',
  };
}

export function joinAcceptedPush(): PushMessage {
  return { title: 'İsteğin kabul edildi', body: 'Masaya katılabilirsin.', kind: 'istek_kabul' };
}

// v2 (docs/arsiv/SPEC_V2.md §6.4): no sender, no preview. The friend request text follows the DM one.
export function dmPush(): PushMessage {
  return { title: APP_NAME, body: 'Yeni bir mesajın var', kind: 'dm', target: 'messages' };
}

export function friendRequestPush(): PushMessage {
  return {
    title: APP_NAME,
    body: 'Yeni bir arkadaşlık isteğin var',
    kind: 'arkadas_istegi',
    target: 'notifications',
  };
}

// K-70 (docs/SPEC_V4.md §4.E): the silent "Arkadaş ekle" became mutual; to the first presser only.
// No venue, no table, no name (§18.3a).
export function friendMatchPush(): PushMessage {
  return {
    title: APP_NAME,
    body: 'Masada eklediğin biriyle arkadaş oldunuz',
    kind: 'arkadas_oldunuz',
    target: 'messages',
  };
}

// A friend's table invite (docs/SPEC_V4.md §4.G): no name, no table, no venue (§18.3a).
export function invitePush(): PushMessage {
  return {
    title: APP_NAME,
    body: 'Bir arkadaşın seni masasına çağırıyor',
    kind: 'masa_daveti',
    target: 'notifications',
  };
}

// The setting each push is read against before it goes (K-53, K-62): "Arkadaşlık istekleri" covers
// the requests and the matches (K-70), "Masa davetleri" the invites, "Birebir mesajlar" the DMs,
// "Akış" the feed's replies, quotes and reactions (format 2 only). The join request and its accept
// have no setting and always go.
export type PushPreference =
  'notify_dm' | 'notify_feed' | 'notify_friend_requests' | 'notify_invites';
export type PushKind = 'dm' | 'friend_request' | 'friend_match' | 'table_invite';

export const PUSH_PREFERENCE: Record<PushKind, PushPreference> = {
  dm: 'notify_dm',
  friend_request: 'notify_friend_requests',
  friend_match: 'notify_friend_requests',
  table_invite: 'notify_invites',
};

export function isExpoPushToken(token: string): boolean {
  return /^Expo(nent)?PushToken\[[^\]]+\]$/.test(token);
}

// ── Phone notifications v2 (docs/decisions/bildirimler.md, docs/SPEC_V4.md §4.AB) ─────────────────
// A phone that registered with format 2 gets only `{ v: 2, kind }` through Expo and Google: no name,
// no text. It then reads what to draw from our server (push/fetch, with its device key), so the
// message and the names never pass through the push services. An older phone gets the push above.
export const PUSH_FORMAT = 2;

// The phone's channels (its notification settings): Mesajlar, Arkadaşlık, Masa, Akış, Semt, and
// Moderasyon on a moderator's phone (a channel is created on every phone, only a moderator is sent
// anything on it).
export type PushChannel = 'messages' | 'friends' | 'table' | 'feed' | 'district' | 'moderation';

// The buttons on the shade: "Yanıtla" and "Okundu" on a message, "Katıl" and "Reddet" on an invite,
// "Kabul et" and "Reddet" on a friend request, only "Masayı aç" on a join request (the owner does not
// accept a requester it has not seen), "Yanıtla" on a reply in the feed (it answers that reply).
export type PushAction = 'reply' | 'read' | 'join' | 'decline' | 'accept' | 'reject' | 'open_table';

// Where a tap opens: a DM opens its conversation (`ref` is the thread), the join request and its
// accept the table, a feed notification the replies of `post`, a new report the moderators' queue.
export type PushOpen = 'dm' | 'messages' | 'notifications' | 'table' | 'post' | 'moderation';

// The one shown: as the app shows it at that moment. `anonymous`: an anonymous join requester,
// drawn with the capsule icon and no photo. `photoPath` stays on the server; push/fetch signs it.
export type PushPerson = { name: string; photoPath: string | null; anonymous: boolean };

// What push_outbox keeps for one notification. `group`: notifications with the same key gather in
// one card (a conversation's messages). `ref`: the thread, friend request, invite or join request the
// buttons name (an id the app is already given for it). `lock`: the lock screen's text, no name and
// no content.
export type PushContent = {
  kind: PushIcon;
  channel: PushChannel;
  group: string;
  title: string;
  body: string;
  person: PushPerson | null;
  actions: PushAction[];
  ref: string | null;
  open: PushOpen;
  lock: { title: string; body: string };
  // The feed's: the owner's own post or reply under the text ("Sen: …" for a reply), and the post
  // whose replies a tap opens.
  context?: string;
  post?: string;
};

// One row of push/fetch: the content with its photo signed.
export type PushItem = Omit<PushContent, 'person'> & {
  id: string;
  person: { name: string; photoUrl: string | null; anonymous: boolean } | null;
  createdAt: string;
  expiresAt: string;
};

const LOCK = {
  dm: { title: 'Yeni mesaj', body: '1 mesaj' },
  friendRequest: { title: 'Arkadaşlık isteği', body: 'Yeni bir arkadaşlık isteğin var' },
  match: { title: 'Arkadaşlık', body: 'Masada eklediğin biriyle arkadaş oldunuz' },
  invite: { title: 'Masa daveti', body: 'Bir arkadaşın seni masasına çağırıyor' },
  accepted: { title: 'İsteğin kabul edildi', body: 'Masaya katılabilirsin.' },
  feedReply: { title: 'Akış', body: 'Gönderine yeni bir yanıt var' },
  feedQuote: { title: 'Akış', body: 'Gönderin alıntılandı' },
  feedReaction: { title: 'Akış', body: 'Gönderine ifade bırakıldı' },
  report: { title: 'Moderasyon', body: 'Yeni şikayet' },
} as const;

// How long a notification waits in push_outbox for its phone at most.
export const PUSH_OUTBOX_HOURS = 24;

// A DM: the sender's name and the message itself; the conversation's messages gather in one card.
export function dmContent(args: {
  threadId: string;
  senderName: string;
  photoPath: string | null;
  text: string;
}): PushContent {
  return {
    kind: 'dm',
    channel: 'messages',
    group: `dm:${args.threadId}`,
    title: args.senderName,
    body: args.text,
    person: { name: args.senderName, photoPath: args.photoPath, anonymous: false },
    actions: ['reply', 'read'],
    ref: args.threadId,
    open: 'dm',
    lock: LOCK.dm,
  };
}

// A friend request, as the bell shows it (friends/notifications): from a chat or the feed, the
// sender's name, age and photo (rule 4: the sender opened them); from a table's play history, only
// the name it had at the table, no photo. Never the venue.
export function friendRequestContent(args: {
  requestId: string;
  fromChat: boolean;
  name: string;
  age: number | null;
  photoPath: string | null;
}): PushContent {
  const where = args.fromChat ? 'Sohbetten' : 'Masadan';
  return {
    kind: 'arkadas_istegi',
    channel: 'friends',
    group: `friend:${args.requestId}`,
    title: `${args.name} arkadaşlık isteği gönderdi`,
    body: args.fromChat && args.age !== null ? `${where} · ${args.age}` : where,
    person: {
      name: args.name,
      photoPath: args.fromChat ? args.photoPath : null,
      anonymous: false,
    },
    actions: ['accept', 'reject'],
    ref: args.requestId,
    open: 'notifications',
    lock: LOCK.friendRequest,
  };
}

// K-70: to the first presser only, once both pressed "Arkadaş ekle".
export function friendMatchContent(args: {
  key: string;
  name: string;
  photoPath: string | null;
}): PushContent {
  return {
    kind: 'arkadas_oldunuz',
    channel: 'friends',
    group: `match:${args.key}`,
    title: `${args.name} ile arkadaş oldunuz`,
    body: 'Masada ikiniz de birbirinizi eklediniz. Artık yazışabilirsiniz',
    person: { name: args.name, photoPath: args.photoPath, anonymous: false },
    actions: [],
    ref: null,
    open: 'messages',
    lock: LOCK.match,
  };
}

// A friend's table invite (rule 4's exception): the table's name and phones as they were when it
// went, never the venue. It leaves the shade when it runs out (expiresAt).
export function inviteContent(args: {
  inviteId: string;
  name: string;
  photoPath: string | null;
  tableName: string | null;
  phones: number;
}): PushContent {
  const table = `${args.phones} kişi · 2 dakika geçerli`;
  return {
    kind: 'masa_daveti',
    channel: 'table',
    group: `invite:${args.inviteId}`,
    title: `${args.name} seni masasına çağırıyor`,
    body: args.tableName ? `${args.tableName} · ${table}` : table,
    person: { name: args.name, photoPath: args.photoPath, anonymous: false },
    actions: ['join', 'decline'],
    ref: args.inviteId,
    open: 'notifications',
    lock: LOCK.invite,
  };
}

// A join request to the owner, as the request card shows it (docs/SPEC_V4.md §4.E): a table of
// several by its name and phones; one person profiled by name, age and photo (rooms/request-profile);
// one person anonymous by the nick, with the capsule icon and no photo. "Bu masadayım" says so.
export type JoinRequester =
  | { kind: 'table'; tableName: string; phones: number }
  | { kind: 'profiled'; name: string; age: number | null; photoPath: string | null }
  | { kind: 'anonymous'; nick: string };

export function joinRequestContent(args: {
  requestId: string;
  asMember: boolean;
  requester: JoinRequester;
}): PushContent {
  const r = args.requester;
  const name = r.kind === 'table' ? r.tableName : r.kind === 'profiled' ? r.name : r.nick;
  const note =
    r.kind === 'table'
      ? `${r.phones} kişi`
      : r.kind === 'profiled'
        ? r.age === null
          ? null
          : String(r.age)
        : 'Anonim';
  const phones = r.kind === 'table' ? r.phones : 1;
  return {
    kind: 'katilma_istegi',
    channel: 'table',
    group: `join:${args.requestId}`,
    title: args.asMember ? `${name} masanda olduğunu söylüyor` : `${name} masana katılmak istiyor`,
    body: note ? `${note} · Dokun, isteği gör` : 'Dokun, isteği gör',
    person:
      r.kind === 'table'
        ? null
        : r.kind === 'profiled'
          ? { name: r.name, photoPath: r.photoPath, anonymous: false }
          : { name: r.nick, photoPath: null, anonymous: true },
    actions: ['open_table'],
    ref: args.requestId,
    open: 'table',
    lock: { title: 'Katılma isteği', body: joinRequestPush(phones).body },
  };
}

export function joinAcceptedContent(args: { requestId: string; tableName: string }): PushContent {
  return {
    kind: 'istek_kabul',
    channel: 'table',
    group: `accepted:${args.requestId}`,
    title: `${args.tableName} seni kabul etti`,
    body: 'Masaya katıldın. Dokun, masayı aç',
    person: null,
    actions: [],
    ref: null,
    open: 'table',
    lock: LOCK.accepted,
  };
}

// ── The feed (docs/SPEC_V4.md §4.Y) ─────────────────────────────────────────────────────────────────
// Only to the owner of the post or reply, only while the owner is checked in at the venue: the
// writer's name and photo reach only the people there (rule 4). Never the venue.

// The reactions' names, as the app's reaction bar says them (tr.ts → venueFeed.reactions).
export const FEED_REACTION_NAMES: Record<string, string> = {
  like: 'Beğen',
  love: 'Bayıldım',
  haha: 'Kahkaha',
  wow: 'Vay be',
  cute: 'Çok tatlı',
  sad: 'Üzüldüm',
  angry: 'Kızdım',
};

// A reaction's notification is updated at most once in this long.
export const FEED_REACTION_PUSH_SECONDS = 15 * 60;

// A reply to the owner's post ("gönderine") or reply ("yanıtına"). "Yanıtla" answers this reply
// (`ref`); a tap opens the post's replies (`post`). A post's replies gather in one card.
export function feedReplyContent(args: {
  replyId: string;
  postId: string;
  ownerPostId: string;
  onReply: boolean;
  name: string;
  photoPath: string | null;
  text: string;
  ownerText: string;
}): PushContent {
  return {
    kind: 'akis_yanit',
    channel: 'feed',
    group: `feed:${args.ownerPostId}`,
    title: args.onReply
      ? `${args.name} yanıtına yanıt verdi`
      : `${args.name} gönderine yanıt verdi`,
    body: args.text,
    person: { name: args.name, photoPath: args.photoPath, anonymous: false },
    actions: ['reply'],
    ref: args.replyId,
    open: 'post',
    lock: LOCK.feedReply,
    context: args.onReply ? `Sen: ${args.ownerText}` : args.ownerText,
    post: args.postId,
  };
}

// A quote of the owner's post (only a post is quoted, never a reply); a tap opens the quote.
export function feedQuoteContent(args: {
  quoteId: string;
  ownerPostId: string;
  name: string;
  photoPath: string | null;
  text: string;
  ownerText: string;
}): PushContent {
  return {
    kind: 'akis_alinti',
    channel: 'feed',
    group: `feed:${args.ownerPostId}`,
    title: `${args.name} gönderini alıntıladı`,
    body: args.text,
    person: { name: args.name, photoPath: args.photoPath, anonymous: false },
    actions: [],
    ref: args.quoteId,
    open: 'post',
    lock: LOCK.feedQuote,
    context: args.ownerText,
    post: args.quoteId,
  };
}

// The reactions on the owner's post or reply (newest first), to the owner only: one names its
// reaction ("Ece gönderine Kahkaha bıraktı"), more name the first two and count the rest ("Mert,
// Ece ve 3 kişi gönderine ifade bıraktı"). One card per post, replaced when it is updated.
export function feedReactionContent(args: {
  ownerPostId: string;
  postId: string;
  onReply: boolean;
  reactors: readonly { name: string; photoPath: string | null; kind: string }[];
  total: number;
  ownerText: string;
}): PushContent | null {
  const [first, second] = args.reactors;
  if (!first) return null;
  const total = Math.max(args.total, args.reactors.length);
  const on = args.onReply ? 'yanıtına' : 'gönderine';
  let title: string;
  if (total === 1) {
    title = `${first.name} ${on} ${FEED_REACTION_NAMES[first.kind] ?? 'ifade'} bıraktı`;
  } else if (total === 2 && second) {
    title = `${first.name} ve ${second.name} ${on} ifade bıraktı`;
  } else if (second) {
    title = `${first.name}, ${second.name} ve ${total - 2} kişi ${on} ifade bıraktı`;
  } else {
    title = `${first.name} ve ${total - 1} kişi ${on} ifade bıraktı`;
  }
  return {
    kind: 'akis_ifade',
    channel: 'feed',
    group: `reaction:${args.ownerPostId}`,
    title,
    body: args.ownerText,
    person: { name: first.name, photoPath: first.photoPath, anonymous: false },
    actions: [],
    ref: args.ownerPostId,
    open: 'post',
    lock: LOCK.feedReaction,
    post: args.postId,
  };
}

// ── Moderation (docs/SPEC_V4.md §4.AF) ──────────────────────────────────────────────────────────────
// A new report, to every moderator but its reporter: one card, replaced by the next one, saying only
// how many reports are open. Rule 4: no person, no reason, no content, no venue; the queue in the app
// shows the report. A tap opens the queue.
export function newReportContent(args: { openCount: number }): PushContent {
  const open = Math.max(1, args.openCount);
  return {
    kind: 'sikayet',
    channel: 'moderation',
    group: 'moderation',
    title: 'Yeni şikayet',
    body: `Kuyrukta ${open} açık şikayet var`,
    person: null,
    actions: [],
    ref: null,
    open: 'moderation',
    lock: LOCK.report,
  };
}

// The lock screen's summary of a channel's waiting notifications: what and how many, no name
// ("Yeni mesaj · 2 sohbette 4 mesaj").
export function lockSummary(
  items: readonly Pick<PushItem, 'channel' | 'group' | 'lock'>[],
): Partial<Record<PushChannel, { title: string; body: string }>> {
  const out: Partial<Record<PushChannel, { title: string; body: string }>> = {};
  const channels = [...new Set(items.map((i) => i.channel))];
  for (const channel of channels) {
    const mine = items.filter((i) => i.channel === channel);
    const first = mine[0];
    if (!first) continue;
    if (channel === 'messages') {
      const chats = new Set(mine.map((i) => i.group)).size;
      out.messages = {
        title: LOCK.dm.title,
        body: chats > 1 ? `${chats} sohbette ${mine.length} mesaj` : `${mine.length} mesaj`,
      };
    } else {
      out[channel] =
        mine.length > 1 ? { title: first.lock.title, body: `${mine.length} bildirim` } : first.lock;
    }
  }
  return out;
}

// New device keys an account may be given a day (account/register-push with format 2).
export const PUSH_DEVICE_KEYS_PER_DAY = 20;

// A device key as account/register-push gives it: 32 random bytes, base64url.
export function isDeviceKey(key: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(key);
}
