import type { BadgeId } from '../badges.ts';
import type { FavoriteKind, MediaHit } from '../favorites.ts';
import type { Gender } from '../gender.ts';
import type { FilmKind, SongKind } from '../kimya.ts';
import type { KimyaQuestion, KimyaView } from '../kimyaName.ts';

// The favourite film and song (docs/SPEC_V4.md §4.AH): part of the profile, seen where the bio is.
// The pictures are signed like the photo; the song opens on Apple Music (Apple's rule for its
// artwork). The kinds make the mood (§4.AI); null for a favourite picked before it, and absent
// from a function older than it.
export type Favorites = {
  film: {
    title: string;
    year: number | null;
    posterUrl: string | null;
    kind?: FilmKind | null;
  } | null;
  song: {
    title: string;
    artist: string | null;
    artUrl: string | null;
    url: string;
    kind?: SongKind | null;
  } | null;
  // The kimya (§4.AI.1): the name's tone and essence as keys and the signature's sides; null
  // without both favourites and their kinds, absent from a function older than it. Worked out by
  // the server (the birth date and the test's answers never leave it).
  kimya?: KimyaView | null;
};

// `profile` Edge Function (docs/arsiv/SPEC_V2.md §5), shared with the mobile app.
export type ProfileView = {
  publicId: string;
  displayName: string | null;
  bio: string | null;
  // Signed URL valid for an hour; null without a photo or when it is hidden.
  photoUrl: string | null;
  // The profile cover (rule 4: part of the profile), signed like the photo; null without one or
  // while the photo is hidden after reports.
  coverUrl: string | null;
  badges: BadgeId[];
  // Absent from a function older than §4.AH.
  favorites?: Favorites;
  // Completed years (Istanbul day); the birth date itself goes to nobody else (rule 11).
  age: number | null;
  // The skall score (§4.AL, score.ts), as of today's first count: everybody who may see the profile
  // sees it. How many friends the person has, never who. Absent from a function older than them.
  score?: number;
  friendCount?: number;
  // Its owner lets others send it to their friends (§4.AM); on the own profile, the setting.
  shareable?: boolean;
  // Only on a friend's profile, when both have a kimya: the two kimyas' chemistry, 35–99 (§4.AI.1).
  chemistry?: number;
  // Usernames (§4.AN): only on the own profile and a friend's; null without one.
  username?: string | null;
  // Only on the own profile: "Adımla bulunabileyim", and when the name may change (null: now).
  usernameFindable?: boolean;
  usernameChangeAt?: string | null;
  // Only on the caller's own profile; the gender goes to nobody else (rule 12).
  photoHidden?: boolean;
  birthDate?: string | null;
  gender?: Gender | null;
  // Only on the caller's own profile (docs/SPEC_V4.md §4.D, K-49): the anonymous nick and the
  // capsule look; nickRefreshAt is when the nick can be refreshed again, null when it can now.
  capsuleNick?: string | null;
  capsuleLook?: string | null;
  nickRefreshAt?: string | null;
};

// The profile behind a profiled venue chat message (docs/SPEC_V3.md §7.5): no public_id; it opens
// through the message only.
export type ChatProfileView = Omit<
  ProfileView,
  | 'publicId'
  | 'photoHidden'
  | 'birthDate'
  | 'gender'
  | 'capsuleNick'
  | 'capsuleLook'
  | 'nickRefreshAt'
  | 'username'
  | 'usernameFindable'
  | 'usernameChangeAt'
> & {
  // Only when the sender is the viewer's friend (friends see each other's public_id, rule 4).
  friendPublicId?: string;
};

// What a profile is opened or shared through (_shared/profileOwner.ts).
export type ProfileRef =
  | { own: true }
  | { publicId: string }
  | { venueChatMessageId: string }
  | { districtChatMessageId: string }
  | { venuePostId: string }
  | { lobbyRoomId: string }
  | { districtPersonRef: string }
  | { dmMessageId: string };

export type ProfileRequest =
  | { action: 'get'; publicId: string }
  // No live table at the venue, an anonymous, hidden or deleted message, a block either way and an
  // unknown id all answer not_found alike.
  | { action: 'get'; venueChatMessageId: string }
  // A profiled district chat message's sender (docs/SPEC_V4.md §4.V).
  | { action: 'get'; districtChatMessageId: string }
  // The author of a venue feed post or reply the reader may see (docs/SPEC_V4.md §4.Y): the same
  // view, the same not_found for everything else.
  | { action: 'get'; venuePostId: string }
  // The profiled opener an open table's card shows (docs/SPEC_V4.md §4.AO).
  | { action: 'get'; lobbyRoomId: string }
  // A profiled row of Odadakiler (docs/SPEC_V4.md §4.V): the reference the row carries; across a
  // block only the row's own name, age and photo.
  | { action: 'get'; districtPersonRef: string }
  // A profile card in the viewer's own DM (§4.AM): the chat view; not_found once the owner turned
  // the permission off, the account is gone or the viewer blocked it.
  | { action: 'get'; dmMessageId: string }
  | {
      action: 'update';
      displayName?: string;
      bio?: string;
      notifyDm?: boolean;
      notifyFriendRequests?: boolean;
      // "Masa davetleri" (docs/SPEC_V4.md §4.G, K-53, K-62).
      notifyInvites?: boolean;
      // "Akış": replies, quotes and reactions in the feed (docs/SPEC_V4.md §4.AB).
      notifyFeed?: boolean;
      // Ayarlar → Gizlilik → "Profil paylaşımı" (§4.AM).
      shareProfile?: boolean;
      // Ayarlar → "Oyunlara katılım": the identity a check-in starts with (§4.D).
      defaultParticipation?: 'anonymous' | 'profile';
    }
  // §4.AN: whether the name could be saved now. Taken, held, reserved and rude answer alike.
  | { action: 'check-username'; username: string }
  // Kaydet: the name and "Adımla bulunabileyim"; the same name again changes only the switch.
  // username_invalid, username_taken, username_too_soon.
  | { action: 'set-username'; username: string; findable: boolean }
  | { action: 'photo-upload-url' }
  | { action: 'photo-commit'; path: string }
  | { action: 'photo-remove' }
  // The profile cover: the same upload path as the photo (rules 1 and 6).
  | { action: 'cover-upload-url' }
  | { action: 'cover-commit'; path: string }
  | { action: 'cover-remove' }
  // K-9: a new nick once in 30 days (nick_refresh_too_soon before); the old one is never given
  // again, and old messages keep it.
  | { action: 'refresh-nick' }
  // K-47 (step 4.4b): the decoration screen's Kaydet. The look is checked against the catalog (an
  // unknown part is dropped) and answered as written; the emotions stay on the phone (K-52). Old
  // messages and a running table's seat keep the look they were written with (K-10).
  | { action: 'set-look'; look: string }
  // §4.U: Kaydet in one write: the look's parts and the whole worn set (owned, no two in one slot;
  // not_owned, slot_conflict). On an error nothing changes, the look included.
  // `pieces` (§4.AP): the 3D pieces, one a slot (kankiPieces.ts; an unknown one is dropped), they go
  // with the look; absent, the worn ones stay. A pack's piece must be owned too.
  | { action: 'save-look'; look: string; accessoryIds: string[]; pieces?: string[] }
  // §4.AH: a catalogue search through the server (the phone never reaches TMDB or Apple); at most
  // ten hits, rate_limited past the window's limit.
  | { action: 'media-search'; kind: FavoriteKind; q: string }
  // §4.AH: the record is fetched again from the catalogue by its id; not_found when it has none
  // (an adult or explicit title too).
  | { action: 'set-favorite'; kind: FavoriteKind; id: number }
  | { action: 'set-favorite'; kind: FavoriteKind; clear: true }
  // §4.AI.1: the test's round, three new questions (without their sides); the round is kept so
  // only it can be answered.
  | { action: 'kimya-questions' }
  // The round's three answers (option 0–3 each); only their sides are kept. round_mismatch when
  // they are not the round last given.
  | { action: 'kimya-answer'; answers: { id: string; option: number }[] };

export type ProfileUploadUrl = { path: string; token: string };
export type CheckUsernameResponse = { free: boolean };
export type RefreshNickResponse = { capsuleNick: string; nickRefreshAt: string | null };
export type SetLookResponse = { capsuleLook: string };
export type SaveLookResponse = { capsuleLook: string; worn: string[] };
export type MediaSearchResponse = { hits: MediaHit[] };
export type KimyaQuestionsResponse = { questions: KimyaQuestion[] };
export type ProfileResponse =
  | ProfileView
  | ChatProfileView
  | ProfileUploadUrl
  | RefreshNickResponse
  | CheckUsernameResponse
  | SetLookResponse
  | SaveLookResponse
  | MediaSearchResponse
  | KimyaQuestionsResponse
  | { ok: true };
