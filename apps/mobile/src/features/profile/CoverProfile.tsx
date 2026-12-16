import type { ProfileView } from '@shared/api/profile.ts';
import type { Friend } from '@shared/api/friends.ts';
import { upperTr } from '@shared/trText.ts';
import { router } from 'expo-router';
import { type ReactNode, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuraBackground } from '@/aura/AuraBackground';
import { CapIcon } from '@/aura/CapIcon';
import { Btn, Glass, Round, T } from '@/aura/kit';
import { openMenu } from '@/components/Menu';
import { PhotoPreview } from '@/components/PhotoPreview';
import { ScreenStatusBar } from '@/components/StatusScrim';
import { openDm } from '@/features/friends/openDm';
import { FavoritePosters, hasFavorites, moodBridgeWidth } from '@/features/profile/Favorites';
import { ProfileCoverArt } from '@/features/profile/ProfileCover';
import { ProfileFace } from '@/features/profile/ProfileFace';
import { tr } from '@/i18n/tr';
import {
  BarBand,
  CoverRound,
  type Flight,
  FlyingFace,
  FlyingName,
  RiseLayer,
  ScrollBody,
  Tap,
  type useScrollOffset,
  useScrollPast,
} from '@/motion';
import { TOP_BAR_ROW } from '@/motion/TopBar';
import { AURA } from '@/theme/aura';
import { KIT, KIT_TYPE } from '@/theme/auraKit';
import { FAVORITES as FAV } from '@/theme/favorites';
import { OWN_PROFILE } from '@/theme/ownProfile';
import { BADGE_LOOK, OTHER_PROFILE as O2, PERSON } from '@/theme/person';
import { PROFILE_PAGE } from '@/theme/profileCover';
import { useTheme } from '@/theme/ThemeProvider';
import { ICON, SPACING } from '@/theme/tokens';

const P = PROFILE_PAGE;
const OWN = P.own;
const B = PERSON;

// What another person's profile page shows: a friend's (people/[publicId]) and a sender's opened
// through a message or a post (SenderProfileScreen) alike (the owner's call, 27 Kasım: one page).
export type CoverProfileData = Pick<
  ProfileView,
  'displayName' | 'age' | 'bio' | 'photoUrl' | 'coverUrl' | 'badges' | 'favorites'
>;

// The `kapak` page (docs/design/iskelet.md → 3.1, 5.6), the own profile's layout: the cover (riso
// paper without one) at half the scroll; the photo in its white ring over the cover's foot, the
// name, the quiet bio, the page's buttons (`acts`) under it; what goes under the upper part
// (`below`: a friend's mutual friends); the badges in a grouped card, none without them. Scrolled,
// the photo shrinks to 0.75 over 60–180 and fades over 120–190, the name fades over 200–240, the
// band comes in over 190–230 and the small face with the name into the bar's middle over 230–260
// (tuval Profil; its measures theme/person.ts). `menu` is the ⋮ menu's rows (none: no ⋮);
// `children` the page's dialogs.
export function CoverProfile({
  profile,
  y,
  acts,
  below,
  menu,
  testID,
  children,
}: {
  profile: CoverProfileData;
  y: ReturnType<typeof useScrollOffset>;
  acts?: ReactNode;
  below?: ReactNode;
  menu?: ReactNode;
  testID?: string;
  children?: ReactNode;
}) {
  const { scheme } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const [preview, setPreview] = useState(false);
  // The bio's and the buttons' foot, once laid out (not on a frame).
  const [wordsFoot, setWordsFoot] = useState(0);
  const moreRef = useRef<View>(null);
  // Yön D (§4.AH): with a favourite film or song the photo, the name and the bio move to the left
  // and the posters stand at the right; without, the page stays centred.
  const favorites = profile.favorites;
  const aside = hasFavorites(favorites);
  const wordsSide = aside ? FAV.side : O2.side;

  // The own profile's cover, photo and name, and how they move (the owner's call, 24 Kasım): the
  // canvas (390 wide, PROFILE_PAGE) on this phone, heights moved by its status bar, widths from the
  // centre by its width; the upper part rises at -0.35 and fades, the photo and the name fly into
  // the bar as the content under them reaches it.
  const dy = insets.top - P.canvasStatus;
  const sx = width / P.canvasWidth;
  const atX = (x: number) => width / 2 + (x - P.canvasWidth / 2) * sx;
  const barFoot = insets.top + TOP_BAR_ROW;
  const barMid = insets.top + SPACING[2] + KIT.size.topBtn / 2;
  const coverHeight = OWN.cover + dy;
  const faceFlight: Flight = {
    arrive: OWN.arrive,
    speed: OWN.rise,
    from: { x: aside ? FAV.side + OWN.photo / 2 : atX(OWN.photoAt.x), y: OWN.photoAt.y + dy },
    to: { x: atX(OWN.faceTo.x), y: barMid },
  };
  const nameFlight: Flight = {
    arrive: OWN.arrive,
    speed: OWN.rise,
    from: { x: atX(OWN.nameAt.x), y: OWN.nameAt.y + dy },
    to: { x: atX(OWN.nameTo.x), y: barMid },
  };
  // In the bar the name keeps clear of the small photo and of the menu.
  const nameLeft = faceFlight.to.x + OWN.face / 2 + SPACING[2];
  const nameRight = width - B.bar.side - KIT.size.topBtn - SPACING[2];
  // Beside the mood bridge the name keeps clear of the mood's name on its line.
  const bridgeW = moodBridgeWidth(favorites, width);
  const nameMax = Math.min(
    width - 2 * wordsSide,
    (nameRight - nameLeft) / OWN.nameScale,
    bridgeW === null ? Infinity : width - wordsSide - FAV.side - bridgeW - FAV.bridge.besidePhoto,
  );
  const line = KIT_TYPE.profileName.lineHeight ?? 0;
  const nameHeight = line * Math.min(fontScale, MAX_TEXT_SCALE);
  const wordsTop = OWN.nameAt.y + dy + (nameHeight - (line - OWN_PROFILE.nameLine)) / 2;
  // The content under the upper part reaches the bar's foot at 316 (lower when the words need it).
  const contentTop = Math.max(barFoot + OWN.arrive, wordsFoot + O2.contentGap);
  const arrival = contentTop - barFoot;
  const name = profile.displayName ?? tr.profile.noName;
  const fullName =
    profile.displayName && profile.age !== null
      ? tr.profile.nameWithAge(profile.displayName, profile.age)
      : name;
  const ground = AURA[scheme].ground;
  const look = B[scheme];
  const onBar = useScrollPast((OWN_PROFILE.band[0] + OWN_PROFILE.band[1]) / 2);

  return (
    <View testID={testID} style={{ flex: 1, backgroundColor: ground }}>
      <AuraBackground />
      <ScreenStatusBar style={onBar && scheme === 'light' ? 'dark' : 'light'} />
      <ScrollBody
        y={y}
        snapToOffsets={[0, arrival]}
        snapToEnd={false}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + SPACING[8] }}
      >
        <RiseLayer
          speed={OWN.rise}
          fade={OWN.riseFade}
          scaleTo={OWN.riseScale}
          shrink={[0, arrival]}
          origin={OWN_PROFILE.riseOrigin}
          height={contentTop}
        >
          <ProfileCoverArt
            url={profile.coverUrl}
            height={coverHeight}
            accessibilityLabel={profile.coverUrl ? tr.profile.cover : undefined}
          />
          {/* The photo's place: the flying photo over the page draws it; this keeps its touch (it
              opens large, the owner's call, 28 Ekim). Alone: no capsule beside it on another
              person's profile (rule 4). */}
          <View
            style={{
              position: 'absolute',
              top: faceFlight.from.y - OWN.photo / 2,
              left: faceFlight.from.x - OWN.photo / 2,
            }}
          >
            <Tap
              testID="profile-photo-open"
              accessibilityLabel={tr.profile.photoOpen}
              disabled={!profile.photoUrl}
              onPress={() => setPreview(true)}
            >
              <View style={{ width: OWN.photo, height: OWN.photo }} />
            </Tap>
          </View>
          {aside ? (
            <View
              style={{
                position: 'absolute',
                top: faceFlight.from.y - OWN.photo / 2 + FAV.poster.top,
                right: FAV.side,
              }}
            >
              <FavoritePosters favorites={favorites} />
            </View>
          ) : null}
          {/* tuval ProfilBaskasi `.bio`, `.acts`: the quiet bio 4 under the name; the buttons 20
              under it. */}
          <View
            onLayout={(e) =>
              setWordsFoot(Math.ceil(e.nativeEvent.layout.y + e.nativeEvent.layout.height))
            }
            style={{
              position: 'absolute',
              top: wordsTop,
              left: wordsSide,
              right: wordsSide,
              alignItems: aside ? 'flex-start' : 'center',
            }}
          >
            {profile.bio ? (
              <View style={{ alignSelf: 'stretch', marginTop: O2.bioTop }}>
                <T v="body" color={look.bio} center={!aside}>
                  {profile.bio}
                </T>
              </View>
            ) : null}
            {acts ? (
              <View style={{ alignSelf: 'stretch', marginTop: O2.actsTop }}>{acts}</View>
            ) : null}
          </View>
        </RiseLayer>
        <PhotoPreview url={profile.photoUrl} visible={preview} onClose={() => setPreview(false)} />
        <View style={{ paddingHorizontal: O2.side, minHeight: height - barFoot }}>
          {below}
          {profile.badges.length > 0 ? (
            <View style={{ alignSelf: 'stretch', marginTop: B.badgesTop }}>
              <View style={{ marginLeft: B.eyebrow.in, marginBottom: B.eyebrow.bottom }}>
                <T v="sheetEyebrow" color={look.eyebrow} accessibilityRole="header">
                  {upperTr(tr.profile.badgesTitle)}
                </T>
              </View>
              <Glass
                face={look.card}
                radius={B.badgeCard.radius}
                style={{
                  padding: B.badgeCard.pad,
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: B.badgeCard.gap,
                }}
              >
                {profile.badges.map((badge) => {
                  const badgeTone = look.badge[BADGE_LOOK[badge].tone];
                  return (
                    <View
                      key={badge}
                      style={{
                        height: B.badge.height,
                        paddingLeft: B.badge.padLeft,
                        paddingRight: B.badge.padRight,
                        borderRadius: B.badge.height / 2,
                        backgroundColor: badgeTone.bg,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: B.badge.gap,
                      }}
                    >
                      <View
                        style={{
                          width: B.badge.disc,
                          height: B.badge.disc,
                          borderRadius: B.badge.disc / 2,
                          backgroundColor: look.badgeDisc,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <CapIcon
                          name={BADGE_LOOK[badge].icon}
                          color={badgeTone.icon}
                          soft={1}
                          size={B.badge.icon}
                        />
                      </View>
                      <T v="badgeChip" ink>
                        {tr.profile.badges[badge]}
                      </T>
                    </View>
                  );
                })}
              </Glass>
            </View>
          ) : null}
        </View>
      </ScrollBody>
      <BarBand from={OWN_PROFILE.band[0]} to={OWN_PROFILE.band[1]} />
      <FlyingFace
        flight={faceFlight}
        side={OWN.photo}
        sideTo={OWN.face}
        ring={P.ring}
        ringTo={OWN.ring}
        ringColor={P.ringColor}
      >
        <ProfileFace side={OWN.photo - 2 * P.ring} name={name} photoUrl={profile.photoUrl} />
      </FlyingFace>
      <FlyingName
        flight={nameFlight}
        scaleTo={OWN.nameScale}
        left={nameLeft}
        right={nameRight}
        maxWidth={nameMax}
        face={{ flight: faceFlight, side: OWN.photo, sideTo: OWN.face }}
        startLeft={aside ? FAV.side : undefined}
      >
        <T v="profileName" lines={1} fit accessibilityRole="header">
          {fullName}
        </T>
      </FlyingName>
      {/* The back button and the menu never move (the owner's call, 2 Kasım). */}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          left: B.bar.side,
          right: B.bar.side,
          top: insets.top + SPACING[2],
          flexDirection: 'row',
          justifyContent: 'space-between',
        }}
      >
        <CoverRound from={OWN_PROFILE.band[0]} to={OWN_PROFILE.band[1]} side={KIT.size.topBtn}>
          <Round
            glass="cover"
            icon="back"
            side={KIT.size.topBtn}
            iconSize={B.bar.back}
            label={tr.common.back}
            testID="profile-back"
            onPress={() => router.back()}
          />
        </CoverRound>
        {menu ? (
          <View ref={moreRef} collapsable={false}>
            <CoverRound from={OWN_PROFILE.band[0]} to={OWN_PROFILE.band[1]} side={KIT.size.topBtn}>
              <Round
                glass="cover"
                icon="moreV"
                side={KIT.size.topBtn}
                iconSize={B.bar.more}
                label={tr.profile.more}
                testID="profile-more"
                onPress={() => openMenu(moreRef.current, menu)}
              />
            </CoverRound>
          </View>
        ) : null}
      </View>
      {children}
    </View>
  );
}

// A friend's buttons: "Mesaj" (when there is a conversation) and "Arkadaşsınız", side by side, as
// wide as each other.
export function FriendActs({ friend }: { friend: Friend }) {
  const threadId = friend.threadId;
  return (
    <View style={{ flexDirection: 'row', gap: O2.actsGap }}>
      {threadId ? (
        <View style={{ flex: 1 }}>
          <Btn
            block
            icon="chat"
            label={tr.friends.messageShort}
            onPress={() =>
              openDm({ threadId, publicId: friend.publicId, name: friend.displayName })
            }
          />
        </View>
      ) : null}
      <StatusPill label={tr.profile.friendsStatus} />
    </View>
  );
}

// A quiet state in the buttons' place, ticked: "Arkadaşsınız", "İstek gönderildi".
export function StatusPill({ label, testID }: { label: string; testID?: string }) {
  const { scheme } = useTheme();
  const tone = O2[scheme];
  return (
    <View
      accessible
      accessibilityLabel={label}
      testID={testID}
      style={{
        flex: 1,
        height: KIT.size.btn,
        borderRadius: KIT.size.btn / 2,
        backgroundColor: tone.friendFill,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: SPACING[2],
        paddingHorizontal: SPACING[3],
      }}
    >
      <CapIcon name="checkCircle" color={tone.friendInk} size={ICON.md} />
      <T v="btn" color={tone.friendInk}>
        {label}
      </T>
    </View>
  );
}

// T's largest text size against the system's (aura/kit → MAX_FONT_SCALE).
const MAX_TEXT_SCALE = 1.3;
