import { FunctionRegion, FunctionsHttpError, isAuthApiError } from '@supabase/supabase-js';

import type { AccountRequest, AccountResponse } from '@shared/api/account.ts';
import type {
  LoginCodeResponse,
  LoginFirebaseResponse,
  LoginModeResponse,
} from '@shared/api/login.ts';
import type {
  RemoteCancelAnswer,
  RemoteSearchAnswer,
  RemoteStartAnswer,
} from '@shared/api/remote.ts';
import type {
  GiftEquipResponse,
  GiftLoginResponse,
  GiftOpenResponse,
  GiftStateResponse,
  GiftWearResponse,
} from '@shared/api/gifts.ts';
import type { CapsuleMark } from '@shared/capsuleMarks.ts';
import type { FavoriteKind } from '@shared/favorites.ts';
import type { GiftPack } from '@shared/gifts.ts';
import type {
  ChatDeleteResponse,
  ChatResponse,
  ReactResponse,
  SafetyResponse,
} from '@shared/api/chat.ts';
import type { Reaction } from '@shared/reactions.ts';
import type {
  GameOkResponse,
  KankicizRequest,
  KankicizStartAnswer,
  KauphollPool,
  KauphollRequest,
  KauphollStartAnswer,
  SignumPageAnswer,
  TabuTurnCardsResponse,
} from '@shared/api/games.ts';
import type { KankicizAnswer, KankicizBuild } from '@shared/kankiciz.ts';
import type {
  KauphollAnswer,
  KauphollCoins,
  KauphollState,
  KauphollView,
} from '@shared/kaupholl.ts';
import type { SignumAnswer, SignumState, SignumTeam, SignumView } from '@shared/signum.ts';
import type { TabuMark } from '@shared/tabuGame.ts';
import type {
  CreateRoomRequest,
  CreateRoomResponse,
  RequestJoinResponse,
  RequestProfileResponse,
  RerollNameResponse,
  RoomsOkResponse,
  SetIconResponse,
  CallResponse,
  TestBotsResponse,
} from '@shared/api/rooms.ts';
import type {
  ChangeSpotResponse,
  CheckInRequest,
  CheckInResponse,
  LeaveResponse,
  LocationModeResponse,
  SetIdentityResponse,
} from '@shared/api/checkin.ts';
import type {
  DmEditResponse,
  DmInboxResponse,
  DmKankiResponse,
  DmOkResponse,
  DmSendResponse,
  FriendsIncomingResponse,
  FriendsListResponse,
  FriendsMutualResponse,
  FriendsSentResponse,
  FriendsHistoryPhotosResponse,
  FriendsMarksResponse,
  FriendsOkResponse,
  NotificationsResponse,
} from '@shared/api/friends.ts';
import type {
  ChatProfileView,
  MediaSearchResponse,
  ProfileRequest,
  ProfileUploadUrl,
  ProfileView,
  RefreshNickResponse,
  SaveLookResponse,
} from '@shared/api/profile.ts';
import type {
  VenueChatMuteResponse,
  VenueChatMutesResponse,
  VenueChatPageResponse,
  VenueChatResponse,
} from '@shared/api/venueChat.ts';
import type { VenueChatMode } from '@shared/venueChat.ts';
import type { VenuePostReaction } from '@shared/venueFeed.ts';
import type {
  VenueFeedMineResponse,
  VenueFeedMuteResponse,
  VenueFeedPageResponse,
  VenueFeedPostResponse,
} from '@shared/api/venueFeed.ts';
import type {
  DistrictAnswerResponse,
  DistrictChatPageResponse,
  DistrictPeopleResponse,
  DistrictChatSendResponse,
  DistrictLocateResponse,
  DistrictState,
} from '@shared/api/district.ts';
import type { CapsuleKind } from '@shared/timeCapsule.ts';
import type {
  VenueCapsuleAnswersResponse,
  VenueCapsuleLeaveResponse,
  VenueCapsuleMineResponse,
  VenueCapsuleOpenResponse,
  VenueCapsuleWaitingResponse,
} from '@shared/api/venueCapsule.ts';
import type { VampirView } from '@shared/vampir.ts';
import { readSahtekarView, type SahtekarView } from '@shared/sahtekarGame.ts';
import { readKibritView, type KibritView } from '@shared/kibrit.ts';
import type { Pick } from '@shared/gameFrame.ts';
import type { GameFlowReportReason, ReportReason } from '@shared/chat.ts';
import type {
  ModerationMeResponse,
  ModerationQueueResponse,
  ModerationShowResponse,
} from '@shared/api/moderation.ts';
import type { ModerationHideTarget } from '@shared/moderation.ts';
import type { Concept, Intent } from '@shared/rooms.ts';
import { type ClockSample, readServerTime } from '@shared/clockSync.ts';
import { callName, RETRY_DELAY_MS, retriesAfter } from '@shared/apiRetry.ts';
import { type ErrorCode, isApiErrorBody } from '@shared/errors.ts';

import { isNetworkError } from '@/lib/connection';
import { useUpdateGate } from '@/features/update/updateGate';

import { appBuildHeaders } from './appBuild';
import { env } from './env';
import { reportFunctionFailure } from './errorReporting';
import { supabase } from './supabase';

export class ApiError extends Error {
  readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

// Every Edge Function call goes through here: it carries the native build number, and an
// update_required answer switches the whole app to the "Güncelleme gerekli" screen. A 5xx is
// reported (function and status only) and, for the calls in IDEMPOTENT_CALLS, sent once more after
// a short wait.
async function invoke<T>(fn: string, body: Record<string, unknown>, attempt = 1): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(fn, {
    body,
    headers: appBuildHeaders,
    region: FUNCTION_REGION,
    // A call on a stalled connection ends (audit AUTH-7): its button stops waiting and the
    // connection banner hears of it. Deleting an account removes photos and more: it gets longer.
    timeout: fn === 'account' ? ACCOUNT_TIMEOUT_MS : CALL_TIMEOUT_MS,
  });
  if (error instanceof FunctionsHttpError) {
    const status = (error.context as Response).status;
    if (status >= 500) {
      const call = callName(fn, body);
      reportFunctionFailure(call, status);
      if (retriesAfter(call, status, attempt)) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
        return invoke<T>(fn, body, attempt + 1);
      }
    }
    const payload: unknown = await error.context.json().catch(() => null);
    if (isApiErrorBody(payload)) {
      if (payload.error.code === 'update_required') useUpdateGate.getState().markRequired();
      if (payload.error.code === 'unauthorized') void signOutIfRejected();
      throw new ApiError(payload.error.code, payload.error.message);
    }
    throw new ApiError('internal', error.message);
  }
  if (error || data === null) throw new ApiError('internal', error?.message ?? 'Empty response');
  return data;
}

// Hosted projects are in Frankfurt (docs/OPS.md): Edge Function calls are pinned there (supabase-js
// sends `x-region`), so a call never runs in a far region next to the database. The local stack
// has no regions and is left as it is.
const FUNCTION_REGION = /^https:\/\/[a-z0-9]+\.supabase\.co(\/|$)/.test(env.supabaseUrl)
  ? FunctionRegion.EuCentral1
  : undefined;

const CALL_TIMEOUT_MS = 20_000;
const ACCOUNT_TIMEOUT_MS = 60_000;

// A function said the token is not valid: a deleted or banned account's token stays usable for up
// to an hour, and the app went round its sign-up screens, each saying "Oturumun sona ermiş" (audit
// AUTH-5). The Auth server decides: only when it rejects the token too is the phone signed out
// (locally; the server session is gone), never on a network failure. One check at a time.
let checking: Promise<void> | null = null;
function signOutIfRejected(): Promise<void> {
  checking ??= supabase.auth
    .getUser()
    .then(async ({ error }) => {
      if (error && isAuthApiError(error) && [401, 403, 404].includes(error.status)) {
        await supabase.auth.signOut({ scope: 'local' });
      }
    })
    .catch(() => undefined)
    .finally(() => {
      checking = null;
    });
  return checking;
}

// Update gate check on launch and foreground (the ping function does nothing else). Failures other
// than update_required are ignored: the next real call will show them.
export function pingUpdateGate(): Promise<void> {
  return invoke<{ ok: true }>('ping', {}).then(
    () => undefined,
    () => undefined,
  );
}

// Whether the server answers at all (the connection banner's check while offline): any answer,
// even an error, is a connection.
export function probeConnection(): Promise<boolean> {
  return invoke<{ ok: true }>('ping', {}).then(
    () => true,
    (err: unknown) => !isNetworkError(err),
  );
}

// The server's time with the phone's clock on both sides of the question (@shared/clockSync.ts).
// Null from a server that does not send it yet.
export async function askServerClock(): Promise<ClockSample | null> {
  const sentAt = Date.now();
  const answer = await invoke<unknown>('ping', {});
  const receivedAt = Date.now();
  const serverAt = readServerTime(answer);
  return serverAt === null ? null : { sentAt, serverAt, receivedAt };
}

export function callAccount(body: AccountRequest): Promise<AccountResponse> {
  return invoke<AccountResponse>('account', body);
}

// Sign-in through Firebase (features/auth/firebaseLogin.ts); called without a session.
export function callLoginMode(phone: string): Promise<LoginModeResponse> {
  return invoke<LoginModeResponse>('login', { action: 'mode', phone });
}

// The Supabase code of a number the mode answer marks `codeViaLogin`.
export function callLoginCode(phone: string): Promise<LoginCodeResponse> {
  return invoke<LoginCodeResponse>('login', { action: 'code', phone });
}

export function callLoginFirebase(idToken: string): Promise<LoginFirebaseResponse> {
  return invoke<LoginFirebaseResponse>('login', { action: 'firebase', idToken });
}

export function callCheckIn(body: CheckInRequest): Promise<CheckInResponse> {
  return invoke<CheckInResponse>('checkin', body);
}

// Whether the server skips the location check (dev project only).
export function callLocationMode(): Promise<LocationModeResponse> {
  return invoke<LocationModeResponse>('checkin', { action: 'location-mode' });
}

// "Bu noktadayım" and changing the spot (docs/SPEC_V3.md §4.3).
export function callChangeSpot(spotId: string): Promise<ChangeSpotResponse> {
  return invoke<ChangeSpotResponse>('checkin', { action: 'change-spot', spotId });
}

// Anonymous or profiled, once per check-in (docs/SPEC_V4.md §4.D).
export function callSetIdentity(anonymous: boolean): Promise<SetIdentityResponse> {
  return invoke<SetIdentityResponse>('checkin', { action: 'set-identity', anonymous });
}

export function callLeave(): Promise<LeaveResponse> {
  return invoke<LeaveResponse>('checkin', { action: 'leave' });
}

// The people's table (docs/SPEC_V4.md §4.E): "Masa kur" seats its owner, "Katıl" and "Bu masadayım"
// ask the owner, the owner ends the table and a participant leaves it.
export const roomsApi = {
  create: (body: Omit<CreateRoomRequest, 'action'>) =>
    invoke<CreateRoomResponse>('rooms', { action: 'create', ...body }),
  // "Lobiye aç" with the sheet's intent and game tag, "Lobiden çek" without.
  setVisibility: (
    roomId: string,
    open: boolean,
    tags: { intent?: Intent; gameTag?: Concept } = {},
  ) => invoke<RoomsOkResponse>('rooms', { action: 'set-visibility', roomId, open, ...tags }),
  // "Oyuncu aranıyor" (docs/SPEC_V4.md §4.AG): the owner's call for players, or its end.
  call: (roomId: string, calling: boolean) =>
    invoke<CallResponse>('rooms', { action: 'call', roomId, calling }),
  // The owner's icon picker (K-45, K-59).
  setIcon: (roomId: string, icon: string) =>
    invoke<SetIconResponse>('rooms', { action: 'set-icon', roomId, icon }),
  rerollName: (roomId: string) =>
    invoke<RerollNameResponse>('rooms', { action: 'reroll-name', roomId }),
  // "Katıl" (an open table) or, with `asMember`, "Bu masadayım" (a running one). The person sits
  // with the check-in's identity (docs/SPEC_V4.md §4.D).
  requestJoin: (roomId: string, asMember = false) =>
    invoke<RequestJoinResponse>('rooms', {
      action: 'request-join',
      roomId,
      ...(asMember ? { asMember } : {}),
    }),
  respond: (requestId: string, accept: boolean) =>
    invoke<RoomsOkResponse>('rooms', { action: 'respond', requestId, accept }),
  // The request card's profile (docs/SPEC_V3.md §23.E): only the owner, while the request waits;
  // not_found otherwise.
  requestProfile: (requestId: string) =>
    invoke<RequestProfileResponse>('rooms', { action: 'request-profile', requestId }),
  // Oyun Seç: one vote a person; null takes it back (docs/SPEC_V4.md §4.F).
  vote: (roomId: string, concept: string | null) =>
    invoke<RoomsOkResponse>('rooms', { action: 'vote', roomId, concept }),
  // The owner opens a game's pre-game page; `again`: "Yeniden oyna", the last game's picks.
  openGame: (roomId: string, concept: string, again = false) =>
    invoke<RoomsOkResponse>('rooms', {
      action: 'open-game',
      roomId,
      concept,
      ...(again ? { again } : {}),
    }),
  // On the pre-game page: watch ('obs') or play (null).
  pick: (roomId: string, pick: Pick | null) =>
    invoke<RoomsOkResponse>('rooms', { action: 'pick', roomId, pick }),
  endGame: (roomId: string) => invoke<RoomsOkResponse>('rooms', { action: 'end-game', roomId }),
  leaveGame: (roomId: string) => invoke<RoomsOkResponse>('rooms', { action: 'leave-game', roomId }),
  // "Masayı bitir": the owner's, for everyone.
  end: () => invoke<RoomsOkResponse>('rooms', { action: 'end' }),
  // "Masadan ayrıl": the table goes on for the others; an owner hands it to the earliest (K-13).
  leave: (roomId: string) => invoke<RoomsOkResponse>('rooms', { action: 'leave', roomId }),
  // "Masadan çıkar" (§4.E, K-88): the owner takes a person off without a block.
  remove: (roomId: string, sessionId: string) =>
    invoke<RoomsOkResponse>('rooms', { action: 'remove', roomId, sessionId }),
  // Table invites (docs/SPEC_V4.md §4.G).
  invite: (roomId: string, friendPublicId: string) =>
    invoke<RoomsOkResponse>('rooms', { action: 'invite', roomId, friendPublicId }),
  answerInvite: (inviteId: string, accept: boolean) =>
    invoke<RoomsOkResponse>('rooms', { action: 'answer-invite', inviteId, accept }),
  // Test bots (dev project only): whether the server seats them, and the owner's "Bot ekle".
  testBots: (roomId: string) => invoke<TestBotsResponse>('rooms', { action: 'test-bots', roomId }),
  addBots: (roomId: string, count: number) =>
    invoke<TestBotsResponse>('rooms', { action: 'add-bots', roomId, count }),
  removeBots: (roomId: string) =>
    invoke<TestBotsResponse>('rooms', { action: 'remove-bots', roomId }),
};

export const chatApi = {
  send: (roomId: string, body: string, replyTo?: string) =>
    invoke<ChatResponse>('chat', { action: 'send', roomId, body, ...(replyTo ? { replyTo } : {}) }),
  // docs/SPEC_V3.md §21.2: the table's one reaction; null takes it back.
  react: (messageId: string, emoji: Reaction | null) =>
    invoke<ReactResponse>('chat', { action: 'react', messageId, emoji }),
  // docs/SPEC_V4.md §4.T: the sender's own message.
  remove: (messageId: string) =>
    invoke<ChatDeleteResponse>('chat', { action: 'delete', messageId }),
};

export const safetyApi = {
  // `sessionId`: the phone reported, any phone of the room (docs/SPEC_V3.md §22.J).
  report: (roomId: string, reason: GameFlowReportReason, sessionId?: string) =>
    invoke<SafetyResponse>('safety', {
      action: 'report',
      roomId,
      reason,
      ...(sessionId ? { sessionId } : {}),
    }),
  reportProfile: (publicId: string, reason: ReportReason) =>
    invoke<SafetyResponse>('safety', { action: 'report', target: 'profile', publicId, reason }),
  reportHistory: (historyId: string, reason: GameFlowReportReason) =>
    invoke<SafetyResponse>('safety', { action: 'report', target: 'history', historyId, reason }),
  reportDm: (threadId: string, reason: ReportReason) =>
    invoke<SafetyResponse>('safety', { action: 'report', target: 'dm', threadId, reason }),
  blockFriend: (publicId: string, report?: ReportReason) =>
    invoke<SafetyResponse>('safety', { action: 'block', publicId, ...(report ? { report } : {}) }),
  blockHistory: (historyId: string, report?: GameFlowReportReason) =>
    invoke<SafetyResponse>('safety', { action: 'block', historyId, ...(report ? { report } : {}) }),
  // `sessionId`: the phone blocked; who leaves depends on both (docs/SPEC_V3.md §22.D).
  block: (roomId: string, sessionId?: string) =>
    invoke<SafetyResponse>('safety', {
      action: 'block',
      roomId,
      ...(sessionId ? { sessionId } : {}),
    }),
  // A message of the table chat (docs/SPEC_V4.md §4.T): its id; the server keeps its copy.
  // A Kibrit paper opened in the running game (docs/SPEC_V4.md §4.6.9): the answer is always ok.
  reportKibritPaper: (roomId: string, paperId: string, reason: ReportReason) =>
    invoke<SafetyResponse>('safety', {
      action: 'report',
      target: 'kibrit_paper',
      roomId,
      paperId,
      reason,
    }),
  reportRoomMessage: (messageId: string, reason: ReportReason) =>
    invoke<SafetyResponse>('safety', {
      action: 'report',
      target: 'room_message',
      messageId,
      reason,
    }),
  // Venue chat (docs/SPEC_V3.md §7.4, §7.5).
  reportVenueChat: (messageId: string, reason: ReportReason) =>
    invoke<SafetyResponse>('safety', {
      action: 'report',
      target: 'venue_chat',
      messageId,
      reason,
    }),
  blockVenueChat: (venueChatMessageId: string, report?: ReportReason) =>
    invoke<SafetyResponse>('safety', {
      action: 'block',
      venueChatMessageId,
      ...(report ? { report } : {}),
    }),
  // A venue feed post or reply, a district chat message (C+, docs/decisions/engelleme.md).
  blockVenuePost: (venuePostId: string) =>
    invoke<SafetyResponse>('safety', { action: 'block', venuePostId }),
  blockDistrictChat: (districtChatMessageId: string) =>
    invoke<SafetyResponse>('safety', { action: 'block', districtChatMessageId }),
  reportFriendRequest: (requestId: string, reason: ReportReason) =>
    invoke<SafetyResponse>('safety', {
      action: 'report',
      target: 'friend_request',
      requestId,
      reason,
    }),
  blockFriendRequest: (friendRequestId: string, report?: ReportReason) =>
    invoke<SafetyResponse>('safety', {
      action: 'block',
      friendRequestId,
      ...(report ? { report } : {}),
    }),
  unblock: (blockId: string) => invoke<SafetyResponse>('safety', { action: 'unblock', blockId }),
};

type ProfileUpdate = Omit<Extract<ProfileRequest, { action: 'update' }>, 'action'>;

export const profileApi = {
  get: (publicId: string) => invoke<ProfileView>('profile', { action: 'get', publicId }),
  getFromVenueChat: (venueChatMessageId: string) =>
    invoke<ChatProfileView>('profile', { action: 'get', venueChatMessageId }),
  getFromVenuePost: (venuePostId: string) =>
    invoke<ChatProfileView>('profile', { action: 'get', venuePostId }),
  // A profiled district chat message's sender (docs/SPEC_V4.md §4.V): the room's people only.
  getFromDistrictChat: (districtChatMessageId: string) =>
    invoke<ChatProfileView>('profile', { action: 'get', districtChatMessageId }),
  getFromDistrictPerson: (districtPersonRef: string) =>
    invoke<ChatProfileView>('profile', { action: 'get', districtPersonRef }),
  update: (changes: ProfileUpdate) =>
    invoke<{ ok: true }>('profile', { action: 'update', ...changes }),
  photoUploadUrl: () => invoke<ProfileUploadUrl>('profile', { action: 'photo-upload-url' }),
  photoCommit: (path: string) => invoke<{ ok: true }>('profile', { action: 'photo-commit', path }),
  photoRemove: () => invoke<{ ok: true }>('profile', { action: 'photo-remove' }),
  // The profile cover (docs/SPEC_V4.md §4.W): the photo's upload path.
  coverUploadUrl: () => invoke<ProfileUploadUrl>('profile', { action: 'cover-upload-url' }),
  coverCommit: (path: string) => invoke<{ ok: true }>('profile', { action: 'cover-commit', path }),
  coverRemove: () => invoke<{ ok: true }>('profile', { action: 'cover-remove' }),
  // K-9: a new anonymous nick once in 30 days.
  refreshNick: () => invoke<RefreshNickResponse>('profile', { action: 'refresh-nick' }),
  // K-46: the capsule's look; unknown parts are dropped on the server.
  setLook: (look: string) => invoke<{ ok: true }>('profile', { action: 'set-look', look }),
  // §4.U: the look and the whole worn set in one write; on not_owned or slot_conflict nothing
  // changes.
  saveLook: (look: string, accessoryIds: readonly string[]) =>
    invoke<SaveLookResponse>('profile', {
      action: 'save-look',
      look,
      accessoryIds: [...accessoryIds],
    }),
  // §4.AH: the favourite film and song. The search goes through the server (the phone never
  // reaches the catalogues); the pick is fetched again there by its id.
  mediaSearch: (kind: FavoriteKind, q: string) =>
    invoke<MediaSearchResponse>('profile', { action: 'media-search', kind, q }),
  setFavorite: (kind: FavoriteKind, id: number) =>
    invoke<{ ok: true }>('profile', { action: 'set-favorite', kind, id }),
  clearFavorite: (kind: FavoriteKind) =>
    invoke<{ ok: true }>('profile', { action: 'set-favorite', kind, clear: true }),
};

export const friendsApi = {
  list: () => invoke<FriendsListResponse>('friends', { action: 'list' }),
  // Ortak arkadaşlar, on a friend's profile only (rule 4); empty for anyone else.
  mutual: (publicId: string) =>
    invoke<FriendsMutualResponse>('friends', { action: 'mutual', publicId }),
  // The bell's list (docs/SPEC_V4.md §4.G): requests, accepted requests, matches and invites.
  notifications: () => invoke<NotificationsResponse>('friends', { action: 'notifications' }),
  sent: () => invoke<FriendsSentResponse>('friends', { action: 'sent' }),
  // Oyun geçmişi's profiled people's photos, by record (rule 4).
  historyPhotos: () =>
    invoke<FriendsHistoryPhotosResponse>('friends', { action: 'history-photos' }),
  withdraw: (sentId: string) =>
    invoke<FriendsOkResponse>('friends', { action: 'withdraw', sentId }),
  request: (historyId: string) =>
    invoke<FriendsOkResponse>('friends', { action: 'request', historyId }),
  requestFromVenueChat: (venueChatMessageId: string) =>
    invoke<FriendsOkResponse>('friends', { action: 'request', venueChatMessageId }),
  requestFromVenuePost: (venuePostId: string) =>
    invoke<FriendsOkResponse>('friends', { action: 'request', venuePostId }),
  requestFromDistrictChat: (districtChatMessageId: string) =>
    invoke<FriendsOkResponse>('friends', { action: 'request', districtChatMessageId }),
  incoming: () => invoke<FriendsIncomingResponse>('friends', { action: 'incoming' }),
  respond: (requestId: string, accept: boolean) =>
    invoke<FriendsOkResponse>('friends', { action: 'respond', requestId, accept }),
  addFromRoom: (historyId: string) =>
    invoke<FriendsOkResponse>('friends', { action: 'add-from-room', historyId }),
  // "Eklendi" pressed again (K-67): the quiet add is taken back; after a match it stays.
  withdrawAdd: (historyId: string) =>
    invoke<FriendsOkResponse>('friends', { action: 'withdraw-add', historyId }),
  // Kanki izleri (deneme özelliği `capsule_marks`): one kind word on a seat of the table just ended.
  mark: (historyId: string, mark: CapsuleMark) =>
    invoke<FriendsOkResponse>('friends', { action: 'mark', historyId, mark }),
  marks: () => invoke<FriendsMarksResponse>('friends', { action: 'marks' }),
  remove: (publicId: string, report?: ReportReason) =>
    invoke<FriendsOkResponse>('friends', {
      action: 'remove',
      publicId,
      ...(report ? { report } : {}),
    }),
};

// In-app moderation (docs/SPEC_V4.md §4.AF): only accounts in public.moderators; any other gets
// forbidden. `hide` takes a feed post or reply, a venue or district chat message away from everyone
// but its author, as enough reports would.
export const moderationApi = {
  me: () => invoke<ModerationMeResponse>('moderation', { action: 'me' }),
  hide: (target: ModerationHideTarget, id: string) =>
    invoke<{ ok: true }>('moderation', { action: 'hide', target, id }),
  queue: () => invoke<ModerationQueueResponse>('moderation', { action: 'queue' }),
  show: (reportId: string) =>
    invoke<ModerationShowResponse>('moderation', { action: 'show', reportId }),
  // What a report allows: hide its post or message, remove the photo and cover, ban, or close it.
  act: (action: 'hide-report' | 'remove-photo' | 'ban' | 'dismiss', reportId: string) =>
    invoke<{ ok: true }>('moderation', { action, reportId }),
};

export const venueChatApi = {
  // At most 10 per 10 seconds; over it rate_limited, which the app ignores (§21.2).
  react: (messageId: string, emoji: Reaction | null) =>
    invoke<ReactResponse>('venue-chat', { action: 'react', messageId, emoji }),
  // `before`: an older page, the messages before that moment (the screen's older pages).
  page: (venueId: string, before?: string) =>
    invoke<VenueChatPageResponse>('venue-chat', {
      action: 'page',
      venueId,
      ...(before ? { before } : {}),
    }),
  // `after`: what came from that moment on, newest first (a new message's broadcast; D5).
  newer: (venueId: string, after: string) =>
    invoke<VenueChatPageResponse>('venue-chat', { action: 'page', venueId, after }),
  // docs/SPEC_V4.md §4.D: a message goes with the check-in's identity; another one here is
  // identity_mismatch and nothing is written.
  // clientId (Grup 3, P5): the app's id for this message; "Tekrar dene" sends it again, and the
  // server takes the second for the first (the same messageId, nothing written twice).
  sendAs: (
    venueId: string,
    body: string,
    identity: VenueChatMode,
    replyTo: string | undefined,
    clientId: string,
  ) =>
    invoke<VenueChatResponse>('venue-chat', {
      action: 'send',
      venueId,
      body,
      identity,
      ...(replyTo ? { replyTo } : {}),
      clientId,
    }),
  remove: (messageId: string) =>
    invoke<{ ok: true }>('venue-chat', { action: 'delete', messageId }),
  mute: (messageId: string) =>
    invoke<VenueChatMuteResponse>('venue-chat', { action: 'mute', messageId }),
  unmute: (muteId: string) => invoke<{ ok: true }>('venue-chat', { action: 'unmute', muteId }),
  mutes: () => invoke<VenueChatMutesResponse>('venue-chat', { action: 'mutes' }),
};

// Mekan akışı (docs/SPEC_V4.md §4.Y): posts of the people checked in at the venue, always with the
// author's profile. clientId: the same press again is the same post (nothing written twice).
// The last post a page of the feed showed: its id, and its time in case the post is gone since.
export type FeedCursor = { before: string; beforeId: string };

export const venueFeedApi = {
  // `replyTo`: a reply to a post; `quoteOf`: a post quoting another (never both).
  // `answerOf`: with `replyTo`, the reply of the same post this one answers.
  post: (
    venueId: string,
    body: string,
    clientId: string,
    replyTo?: string,
    quoteOf?: string,
    answerOf?: string,
  ) =>
    invoke<VenueFeedPostResponse>('venue-feed', {
      action: 'post',
      venueId,
      body,
      ...(replyTo ? { replyTo } : {}),
      ...(quoteOf ? { quoteOf } : {}),
      ...(answerOf ? { answerOf } : {}),
      clientId,
    }),
  // `after`: an older page, the posts after that one in the list.
  page: (venueId: string, after?: FeedCursor) =>
    invoke<VenueFeedPageResponse>('venue-feed', { action: 'page', venueId, ...after }),
  // The caller's own posts, with their venues (the own profile only, §4.Y).
  mine: (before?: string) =>
    invoke<VenueFeedMineResponse>('venue-feed', {
      action: 'mine',
      ...(before ? { before } : {}),
    }),
  replies: (postId: string, after?: FeedCursor) =>
    invoke<VenueFeedPageResponse>('venue-feed', { action: 'replies', postId, ...after }),
  like: (postId: string, reaction: VenuePostReaction = 'like') =>
    invoke<{ ok: true }>('venue-feed', { action: 'like', postId, reaction }),
  unlike: (postId: string) => invoke<{ ok: true }>('venue-feed', { action: 'unlike', postId }),
  remove: (postId: string) => invoke<{ ok: true }>('venue-feed', { action: 'delete', postId }),
  report: (postId: string, reason: ReportReason) =>
    invoke<{ ok: true }>('venue-feed', { action: 'report', postId, reason }),
  mute: (postId: string) => invoke<VenueFeedMuteResponse>('venue-feed', { action: 'mute', postId }),
};

// Zaman kapsülü (deneme özelliği `time_capsule`; docs/SPEC_V4.md §4.AK). Nothing here names anyone.
export const venueCapsuleApi = {
  waiting: (venueId: string) =>
    invoke<VenueCapsuleWaitingResponse>('venue-capsule', { action: 'waiting', venueId }),
  // clientId: the same press again is the same capsule.
  leave: (venueId: string, kind: CapsuleKind, body: string, clientId: string) =>
    invoke<VenueCapsuleLeaveResponse>('venue-capsule', {
      action: 'leave',
      venueId,
      kind,
      body,
      clientId,
    }),
  open: (capsuleId: string) =>
    invoke<VenueCapsuleOpenResponse>('venue-capsule', { action: 'open', capsuleId }),
  // The person's one answer; everyone's answers come back.
  answer: (capsuleId: string, body: string) =>
    invoke<VenueCapsuleAnswersResponse>('venue-capsule', { action: 'answer', capsuleId, body }),
  mine: () => invoke<VenueCapsuleMineResponse>('venue-capsule', { action: 'mine' }),
  answers: (capsuleId: string) =>
    invoke<VenueCapsuleAnswersResponse>('venue-capsule', { action: 'answers', capsuleId }),
  remove: (capsuleId: string) =>
    invoke<{ ok: true }>('venue-capsule', { action: 'delete', capsuleId }),
  removeAnswer: (answerId: string) =>
    invoke<{ ok: true }>('venue-capsule', { action: 'delete-answer', answerId }),
  report: (capsuleId: string, reason: ReportReason, answerId?: string) =>
    invoke<{ ok: true }>('venue-capsule', {
      action: 'report',
      capsuleId,
      reason,
      ...(answerId ? { answerId } : {}),
    }),
  block: (capsuleId: string, answerId?: string) =>
    invoke<{ ok: true }>('venue-capsule', {
      action: 'block',
      capsuleId,
      ...(answerId ? { answerId } : {}),
    }),
};

// Semte Git and Geçit (docs/SPEC_V4.md §4.V, K-90). The coordinate goes in this one call and the
// app keeps it nowhere (rule 6); the answers carry the person's own state only.
export const districtApi = {
  state: () => invoke<DistrictState>('district', { action: 'state' }),
  // `choice`: one of the districts a previous call offered for the same place (a shared border).
  // `mocked`: the phone says a mock location app gave the position; the server refuses it.
  locate: (lat: number, lng: number, choice?: string, mocked?: boolean) =>
    invoke<DistrictLocateResponse>('district', {
      action: 'locate',
      lat,
      lng,
      ...(choice ? { choice } : {}),
      ...(mocked ? { mocked: true } : {}),
    }),
  // The dev project's hand pick (state.pickByHand only).
  pick: (ref: string) => invoke<DistrictState>('district', { action: 'pick', ref }),
  // `slot`: the question answered (state.question.slot).
  answer: (day: string, choice: number, slot: number) =>
    invoke<DistrictAnswerResponse>('district', { action: 'answer', day, choice, slot }),
  // `ref`: an open district (Skall Semti, state.openDistricts); left out, the person's own.
  enter: (ref?: string) =>
    invoke<DistrictState>('district', { action: 'enter', ...(ref ? { ref } : {}) }),
  extend: () => invoke<DistrictState>('district', { action: 'extend' }),
  leave: () => invoke<DistrictState>('district', { action: 'leave' }),
  // Once per session (identity_switch_used after); profiled needs the photo.
  setIdentity: (anonymous: boolean) =>
    invoke<DistrictState>('district', { action: 'set-identity', anonymous }),
};

// The district room's chat, as the venue chat's (the muted list is the venue chat's:
// venueChatApi.mutes, unmute).
export const districtChatApi = {
  page: (before?: string) =>
    invoke<DistrictChatPageResponse>('district-chat', {
      action: 'page',
      ...(before ? { before } : {}),
    }),
  send: (body: string, identity: VenueChatMode, replyTo: string | undefined, clientId: string) =>
    invoke<DistrictChatSendResponse>('district-chat', {
      action: 'send',
      body,
      identity,
      ...(replyTo ? { replyTo } : {}),
      clientId,
    }),
  react: (messageId: string, emoji: Reaction | null) =>
    invoke<ReactResponse>('district-chat', { action: 'react', messageId, emoji }),
  remove: (messageId: string) =>
    invoke<{ ok: true }>('district-chat', { action: 'delete', messageId }),
  mute: (messageId: string) =>
    invoke<VenueChatMuteResponse>('district-chat', { action: 'mute', messageId }),
  report: (messageId: string, reason: ReportReason) =>
    invoke<{ ok: true }>('district-chat', { action: 'report', messageId, reason }),
  // Odadakiler: everyone in the room now (rule 4's district paragraph); read only.
  people: () => invoke<DistrictPeopleResponse>('district-chat', { action: 'people' }),
};

export const dmApi = {
  send: (threadId: string, body: string, replyTo?: string) =>
    invoke<DmSendResponse>('dm', {
      action: 'send',
      threadId,
      body,
      ...(replyTo ? { replyTo } : {}),
    }),
  react: (messageId: string, emoji: Reaction | null) =>
    invoke<ReactResponse>('dm', { action: 'react', messageId, emoji }),
  read: (threadId: string) => invoke<DmOkResponse>('dm', { action: 'read', threadId }),
  // Mesajlar (docs/SPEC_V3.md §18.2): one row per friend, photos signed by the function.
  inbox: () => invoke<DmInboxResponse>('dm', { action: 'inbox' }),
  // The app is open: messages so far count as delivered, in every conversation.
  delivered: () => invoke<DmOkResponse>('dm', { action: 'delivered' }),
  // docs/SPEC_V4.md §4.X: the caller's own; the other member never sees them.
  pin: (threadId: string) => invoke<DmOkResponse>('dm', { action: 'pin', threadId }),
  unpin: (threadId: string) => invoke<DmOkResponse>('dm', { action: 'unpin', threadId }),
  archive: (threadId: string) => invoke<DmOkResponse>('dm', { action: 'archive', threadId }),
  unarchive: (threadId: string) => invoke<DmOkResponse>('dm', { action: 'unarchive', threadId }),
  // Everything up to upTo (the newest message seen; null when none) hidden from the caller only.
  clear: (threadId: string, upTo: string | null) =>
    invoke<DmOkResponse>('dm', { action: 'clear', threadId, upTo }),
  // The caller's own message, within 15 minutes of sending (pure/dmManage.ts → canEditDm).
  edit: (messageId: string, body: string) =>
    invoke<DmEditResponse>('dm', { action: 'edit', messageId, body }),
  // Ortak kanki (deneme özelliği `shared_kanki`): the pair's kanki, or its egg.
  kanki: (threadId: string) => invoke<DmKankiResponse>('dm', { action: 'kanki', threadId }),
  // The caller's own message, at any time; it reads "Mesaj silindi" for both members.
  delete: (messageId: string) => invoke<DmOkResponse>('dm', { action: 'delete', messageId }),
};

// Vampir Köylü (docs/SPEC_V4.md §4.F "Adım 4.6.6"): targets are table session ids; `step` is the
// phase's number, so a press from a phase already over changes nothing.
// Kinshi (Kapsül Anlat, docs/SPEC_V4.md §4.F "Adım 4.6.1"): the card list goes only to the phones
// that may see it (the describer, the other team, the watchers).
export const tabuApi = {
  start: (roomId: string) => invoke<GameOkResponse>('tabu', { action: 'start', roomId }),
  beginTurn: (roomId: string, step: number) =>
    invoke<GameOkResponse>('tabu', { action: 'begin-turn', roomId, step }),
  turnCards: (roomId: string) =>
    invoke<TabuTurnCardsResponse>('tabu', { action: 'turn-cards', roomId }),
  mark: (roomId: string, step: number, cardIndex: number, result: TabuMark) =>
    invoke<GameOkResponse>('tabu', { action: 'mark', roomId, step, cardIndex, result }),
  next: (roomId: string, step: number) =>
    invoke<GameOkResponse>('tabu', { action: 'next', roomId, step }),
  advance: (roomId: string) => invoke<GameOkResponse>('tabu', { action: 'advance', roomId }),
  shuffle: (roomId: string) => invoke<RoomsOkResponse>('rooms', { action: 'shuffle', roomId }),
};

// Signum (docs/SPEC_V4.md §4.F "Adım 4.6.7"). A game answer's `applied: false` is not an error:
// the phone reads the table again, without the failure haptic.
// Uzak Masa (deneme özelliği remote_table, docs/SPEC_V4.md §4.AJ).
export const remoteApi = {
  search: (roomId: string) => invoke<RemoteSearchAnswer>('remote', { action: 'search', roomId }),
  cancel: (roomId: string) => invoke<RemoteCancelAnswer>('remote', { action: 'cancel', roomId }),
  start: (roomId: string) => invoke<RemoteStartAnswer>('remote', { action: 'start', roomId }),
};

export const signumApi = {
  volunteer: (roomId: string, on: boolean) =>
    invoke<SignumPageAnswer>('signum', { action: 'volunteer', roomId, on }),
  offerCaptain: (roomId: string, sessionId: string) =>
    invoke<SignumPageAnswer>('signum', { action: 'offer-captain', roomId, sessionId }),
  randomOffer: (roomId: string, team: SignumTeam) =>
    invoke<SignumPageAnswer>('signum', { action: 'random-offer', roomId, team }),
  answerOffer: (roomId: string, accept: boolean) =>
    invoke<SignumPageAnswer>('signum', { action: 'answer-offer', roomId, accept }),
  approveCaptain: (roomId: string, team: SignumTeam, sessionId: string) =>
    invoke<SignumPageAnswer>('signum', { action: 'approve-captain', roomId, team, sessionId }),
  start: (roomId: string) => invoke<SignumPageAnswer>('signum', { action: 'start', roomId }),
  view: (roomId: string) =>
    invoke<{ room: SignumState; view: SignumView }>('signum', { action: 'view', roomId }),
  ready: (roomId: string, step: number) =>
    invoke<SignumAnswer>('signum', { action: 'ready', roomId, step }),
  clue: (roomId: string, step: number, word: string, n: number, actionId: string) =>
    invoke<SignumAnswer>('signum', { action: 'clue', roomId, step, word, n, actionId }),
  point: (roomId: string, step: number, tile: number | null, seq: number) =>
    invoke<SignumAnswer>('signum', { action: 'point', roomId, step, tile, seq }),
  reveal: (roomId: string, step: number, tile: number, actionId: string) =>
    invoke<SignumAnswer>('signum', { action: 'reveal', roomId, step, tile, actionId }),
  endTurn: (roomId: string, step: number, actionId: string) =>
    invoke<SignumAnswer>('signum', { action: 'end-turn', roomId, step, actionId }),
  advance: (roomId: string, step: number) =>
    invoke<SignumAnswer>('signum', { action: 'advance', roomId, step }),
};

export const vampirApi = {
  start: (roomId: string) => invoke<GameOkResponse>('vampir', { action: 'start', roomId }),
  view: (roomId: string) => invoke<VampirView>('vampir', { action: 'view', roomId }),
  ready: (roomId: string, step: number) =>
    invoke<GameOkResponse>('vampir', { action: 'ready', roomId, step }),
  begin: (roomId: string, step: number) =>
    invoke<GameOkResponse>('vampir', { action: 'begin', roomId, step }),
  pick: (roomId: string, step: number, target: string) =>
    invoke<VampirView>('vampir', { action: 'pick', roomId, step, target }),
  toVote: (roomId: string, step: number) =>
    invoke<GameOkResponse>('vampir', { action: 'to-vote', roomId, step }),
  vote: (roomId: string, step: number, target: string) =>
    invoke<GameOkResponse>('vampir', { action: 'vote', roomId, step, target }),
  advance: (roomId: string) => invoke<GameOkResponse>('vampir', { action: 'advance', roomId }),
};

// Krot (Sahtekar, docs/SPEC_V4.md §4.F "Adım 4.6.3"): targets are table session ids; `step` is the
// phase's number, so a press from a phase already over changes nothing. The role comes only as the
// answer to this phone's own `view` (rule 3).
export const sahtekarApi = {
  start: (roomId: string) => invoke<GameOkResponse>('sahtekar', { action: 'start', roomId }),
  view: async (roomId: string): Promise<SahtekarView> =>
    readSahtekarView(await invoke<unknown>('sahtekar', { action: 'view', roomId })),
  ready: (roomId: string, step: number) =>
    invoke<GameOkResponse>('sahtekar', { action: 'ready', roomId, step }),
  said: (roomId: string, step: number) =>
    invoke<GameOkResponse>('sahtekar', { action: 'said', roomId, step }),
  vote: (roomId: string, step: number, targets: string[]) =>
    invoke<GameOkResponse>('sahtekar', { action: 'vote', roomId, step, targets }),
  guess: (roomId: string, step: number, text: string) =>
    invoke<GameOkResponse>('sahtekar', { action: 'guess', roomId, step, text }),
  advance: (roomId: string) => invoke<GameOkResponse>('sahtekar', { action: 'advance', roomId }),
};

// Kibrit (docs/SPEC_V4.md §4.F "Adım 4.6.9", K-86): targets are table session ids; `step` is the
// phase's number. `write` and `vote` carry the phone's own rising `rev` (rule 3's exception) and
// answer with this phone's view; the paper's author and the votes never come back (rule 3).
export const kibritApi = {
  start: (roomId: string, rounds?: number) =>
    invoke<GameOkResponse>('kibrit', { action: 'start', roomId, ...(rounds ? { rounds } : {}) }),
  view: async (roomId: string): Promise<KibritView> =>
    readKibritView(await invoke<unknown>('kibrit', { action: 'view', roomId })),
  write: async (roomId: string, step: number, rev: number, text: string): Promise<KibritView> =>
    readKibritView(await invoke<unknown>('kibrit', { action: 'write', roomId, step, rev, text })),
  vote: async (roomId: string, step: number, rev: number, target: string): Promise<KibritView> =>
    readKibritView(await invoke<unknown>('kibrit', { action: 'vote', roomId, step, rev, target })),
  draw: (roomId: string, step: number) =>
    invoke<GameOkResponse>('kibrit', { action: 'draw', roomId, step }),
  toVote: (roomId: string, step: number) =>
    invoke<GameOkResponse>('kibrit', { action: 'to-vote', roomId, step }),
  skip: (roomId: string, step: number) =>
    invoke<GameOkResponse>('kibrit', { action: 'skip', roomId, step }),
  ready: (roomId: string, step: number) =>
    invoke<GameOkResponse>('kibrit', { action: 'ready', roomId, step }),
  next: (roomId: string, step: number) =>
    invoke<GameOkResponse>('kibrit', { action: 'next', roomId, step }),
  advance: (roomId: string) => invoke<GameOkResponse>('kibrit', { action: 'advance', roomId }),
};

// Sprengja (docs/SPEC_V4.md §4.F "Adım 4.6.8", K-85): every answer is `{ ok: true }`; the table's
// state comes through rooms.game_state. A late throw answers `turn_over` (the bomb went off).
export const sprengjaApi = {
  shuffle: (roomId: string) => invoke<GameOkResponse>('sprengja', { action: 'shuffle', roomId }),
  start: (roomId: string) => invoke<GameOkResponse>('sprengja', { action: 'start', roomId }),
  reveal: (roomId: string, round: number) =>
    invoke<GameOkResponse>('sprengja', { action: 'reveal', roomId, round }),
  light: (roomId: string, round: number) =>
    invoke<GameOkResponse>('sprengja', { action: 'light', roomId, round }),
  takeOver: (roomId: string, round: number, step: number) =>
    invoke<GameOkResponse>('sprengja', { action: 'take-over', roomId, round, step }),
  pass: (roomId: string, round: number, step: number) =>
    invoke<GameOkResponse>('sprengja', { action: 'pass', roomId, round, step }),
  poll: (roomId: string, round: number) =>
    invoke<GameOkResponse>('sprengja', { action: 'poll', roomId, round }),
  ready: (roomId: string, step: number) =>
    invoke<GameOkResponse>('sprengja', { action: 'ready', roomId, step }),
  advance: (roomId: string) => invoke<GameOkResponse>('sprengja', { action: 'advance', roomId }),
};

// Kankimi Çiz (docs/SPEC_V4.md §4.F "Adım 4.6.11", deneme özelliği draw_buddy). Every play answer is
// the open state and the caller's own view; `applied: false` (a stale step) is not an error.
const kankiciz = <T>(body: KankicizRequest) => invoke<T>('kankiciz', body);
export const kankicizApi = {
  start: (roomId: string) => kankiciz<KankicizStartAnswer>({ action: 'start', roomId }),
  view: (roomId: string) => kankiciz<KankicizAnswer>({ action: 'view', roomId }),
  submit: (roomId: string, step: number, build: KankicizBuild) =>
    kankiciz<KankicizAnswer>({ action: 'submit', roomId, step, build }),
  ready: (roomId: string, step: number) =>
    kankiciz<KankicizAnswer>({ action: 'ready', roomId, step }),
  advance: (roomId: string, step: number) =>
    kankiciz<KankicizAnswer>({ action: 'advance', roomId, step }),
};

// Kaupholl (docs/SPEC_V4.md §4.F "Adım 4.6.10", K-87). Every play answer is a KauphollAnswer:
// `applied: false` (phase_over, locked, outdated, unchanged, busy) is not an error, the phone shows
// the server's state and view without the failure haptic; `seq` grows with each of the caller's
// guesses or placements in a step.
const kaupholl = <T>(body: KauphollRequest) => invoke<T>('kaupholl', body);
export const kauphollApi = {
  start: (roomId: string) => kaupholl<KauphollStartAnswer>({ action: 'start', roomId }),
  pool: (roomId: string) => kaupholl<KauphollPool>({ action: 'pool', roomId }),
  view: (roomId: string) =>
    kaupholl<{ room: KauphollState; view: KauphollView }>({ action: 'view', roomId }),
  reveal: (roomId: string, step: number) =>
    kaupholl<KauphollAnswer>({ action: 'reveal', roomId, step }),
  guess: (roomId: string, step: number, seq: number, value: number, lock: boolean) =>
    kaupholl<KauphollAnswer>({ action: 'guess', roomId, step, seq, value, lock }),
  bet: (roomId: string, step: number, seq: number, coins: KauphollCoins, lock: boolean) =>
    kaupholl<KauphollAnswer>({ action: 'bet', roomId, step, seq, coins, lock }),
  ready: (roomId: string, step: number) =>
    kaupholl<KauphollAnswer>({ action: 'ready', roomId, step }),
  advance: (roomId: string, step: number) =>
    kaupholl<KauphollAnswer>({ action: 'advance', roomId, step }),
};

// Hediye paketleri (docs/SPEC_V4.md §4.U, K-89): the caller's own packs and accessories only.
export const giftsApi = {
  state: () => invoke<GiftStateResponse>('gifts', { action: 'state' }),
  // The app opened with a session: one a day counts (the server works out the day).
  login: () => invoke<GiftLoginResponse>('gifts', { action: 'login' }),
  open: (pack: GiftPack) => invoke<GiftOpenResponse>('gifts', { action: 'open', pack }),
  equip: (accessoryId: string | null) =>
    invoke<GiftEquipResponse>('gifts', { action: 'equip', accessoryId }),
  // The whole worn set (Kapsülünü süsle's Kaydet): owned, one in each slot.
  wear: (accessoryIds: readonly string[]) =>
    invoke<GiftWearResponse>('gifts', { action: 'wear', accessoryIds: [...accessoryIds] }),
};
