import type { BadgeId } from '../badges.ts';
import type { Gender } from '../gender.ts';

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
  // Completed years (Istanbul day); the birth date itself goes to nobody else (rule 11).
  age: number | null;
  // Only on the caller's own profile; the gender goes to nobody else (rule 12).
  photoHidden?: boolean;
  birthDate?: string | null;
  gender?: Gender | null;
  // Only on the caller's own profile (docs/SPEC_V4.md §4.D, K-49): the anonymous nick and the
  // capsule look; nickRefreshAt is when the nick can be refreshed again, null when it can now.
  capsuleNick?: string | null;
  capsuleLook?: string | null;
  nickRefreshAt?: string | null;
  // Only on the caller's own profile, and only once the server seats everyone as the check-in
  // chose (AN-01/02/03, docs/decisions/karar-belgesi.md → Y-02): absent before, so an app never
  // promises an anonymous seat the server would give with the profile (seatRule.ts).
  anonymousTables?: boolean;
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
  | 'anonymousTables'
> & {
  // Only when the sender is the viewer's friend (friends see each other's public_id, rule 4).
  friendPublicId?: string;
};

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
  // A profiled row of Odadakiler (docs/SPEC_V4.md §4.V): the reference the row carries; across a
  // block only the row's own name, age and photo.
  | { action: 'get'; districtPersonRef: string }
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
      // Ayarlar → "Oyunlara katılım": the identity a check-in starts with (§4.D).
      defaultParticipation?: 'anonymous' | 'profile';
    }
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
  | { action: 'save-look'; look: string; accessoryIds: string[] };

export type ProfileUploadUrl = { path: string; token: string };
export type RefreshNickResponse = { capsuleNick: string; nickRefreshAt: string | null };
export type SetLookResponse = { capsuleLook: string };
export type SaveLookResponse = { capsuleLook: string; worn: string[] };
export type ProfileResponse =
  | ProfileView
  | ChatProfileView
  | ProfileUploadUrl
  | RefreshNickResponse
  | SetLookResponse
  | SaveLookResponse
  | { ok: true };
