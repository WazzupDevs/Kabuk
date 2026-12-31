import { router } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuraBackground } from '@/aura/AuraBackground';
import { Btn, Glass, Round, Seg, T } from '@/aura/kit';
import { ButtonRow } from '@/components/ButtonRow';
import { EmptyState } from '@/components/EmptyState';
import { useLoaderHold } from '@/components/Loader';
import { PhotoPreview } from '@/components/PhotoPreview';
import { ScreenStatusBar } from '@/components/StatusScrim';
import { useTabBarSpace } from '@/components/TabBar';
import { TabPane, useBuiltTabs } from '@/components/TabPane';
import { useProfile } from '@/features/account/useProfile';
import { useFriends } from '@/features/friends/queries';
import { SetCard } from '@/features/gifts/SetCard';
import { FavoritePosters, hasFavorites, moodBridgeWidth } from '@/features/profile/Favorites';
import { IdentityTicket } from '@/features/profile/IdentityTicket';
import { OwnMarks } from '@/features/profile/OwnMarks';
import { OwnCapsulesCard } from '@/features/timeCapsule/OwnCapsulesCard';
import { OwnPosts } from '@/features/venueFeed/OwnPosts';
import { ProfileCoverArt } from '@/features/profile/ProfileCover';
import { ProfileFace } from '@/features/profile/ProfileFace';
import { useProfileView } from '@/features/profile/queries';
import { SiteKankiEntry } from '@/features/profile/SiteKankiSheet';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { useLabOff } from '@/lib/drawLab';
import { useNarrow } from '@/lib/useNarrow';
import {
  BarBand,
  CoverRound,
  type Flight,
  FlyingFace,
  FlyingName,
  RiseLayer,
  ScrollBody,
  ScrollScreen,
  Tap,
  useScrollOffset,
  useScrollPast,
} from '@/motion';
import { TOP_BAR_ROW } from '@/motion/TopBar';
import { AURA } from '@/theme/aura';
import { KIT, KIT_TYPE } from '@/theme/auraKit';
import { FAVORITES as FAV } from '@/theme/favorites';
import { gradientStyle } from '@/theme/gradient';
import { OWN_PROFILE } from '@/theme/ownProfile';
import { PROFILE_PAGE, TICKET } from '@/theme/profileCover';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACING } from '@/theme/tokens';

const P = PROFILE_PAGE;
const OWN = P.own;
type ProfileTab = 'capsule' | 'posts';
const PROFILE_TABS: readonly ProfileTab[] = ['capsule', 'posts'];
const B = OWN_PROFILE;

// The own profile in two parts (docs/design/iskelet.md → 5.7; docs/SPEC_V4.md §4.W). The upper part:
// the cover (the person's own or the riso scene), the photo in its white ring, the name with the
// age (never the birth date, rule 11), the quiet bio, and side by side "Profili düzenle" and
// "N arkadaş". Under it the capsule's panel, 34 round with a handle: the anonymous identity's
// ticket and today's Set balonu (the capsule and the nick show on the own profile only, rule 4).
// Scrolled up, the panel rides over the upper part, which moves at -0.35, fades over 120–300 and
// shrinks to 0.92 over the flight from 30 % down (tuval Benim; theme/ownProfile.ts); the photo and the name fly into the bar, linear and one to one, arriving as the
// panel reaches the bar (316): one photo and one name on the screen. Let go between, the page
// settles at the nearer end. The settings never move.
export default function ProfileScreen() {
  const y = useScrollOffset();
  return (
    <ScrollScreen y={y}>
      <ProfilePage y={y} />
    </ScrollScreen>
  );
}

function ProfilePage({ y }: { y: ReturnType<typeof useScrollOffset> }) {
  const { scheme } = useTheme();
  const look = B[scheme];
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const barSpace = useTabBarSpace();
  const narrow = useNarrow();
  const own = useProfile();
  const publicId = own.data?.public_id;
  const view = useProfileView(publicId, true);
  const friends = useFriends();
  const loading = useLoaderHold(view.isPending);
  const [preview, setPreview] = useState(false);
  const [tab, setTab] = useState<ProfileTab>('capsule');
  const built = useBuiltTabs(tab, PROFILE_TABS);
  const coverOff = useLabOff('kapak');
  const ticketOff = useLabOff('bilet');
  // The upper part's words and buttons: their foot, once laid out (not on a frame).
  const [wordsFoot, setWordsFoot] = useState(0);
  // The status bar's icons: light over the cover, the scheme's once the band is in.
  const onBar = useScrollPast((B.band[0] + B.band[1]) / 2);

  const hasName = !!own.data?.display_name;
  const friendList = friends.data ?? [];
  const data = view.isPending || loading ? undefined : view.data;
  const name = data?.displayName
    ? data.age
      ? tr.profile.nameWithAge(data.displayName, data.age)
      : data.displayName
    : tr.profile.noName;
  const photoUrl = data && !data.photoHidden ? data.photoUrl : null;
  // Yön D (§4.AH): with a favourite film or song the photo, the name and the bio move to the left
  // and the posters stand at the right; without, the page stays centred.
  const favorites = data?.favorites;
  const aside = hasFavorites(favorites);

  // The canvas (390 wide, PROFILE_PAGE) on this phone: heights moved by its status bar, widths from
  // the centre by its width; the bar's row where the kit puts it.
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
  // In the bar the name keeps clear of the small photo and of the settings button.
  const nameLeft = faceFlight.to.x + OWN.face / 2 + SPACING[2];
  const nameRight = width - B.panelSide - KIT.size.topBtn - SPACING[2];
  const wordsSide = aside ? FAV.side : B.panelSide;
  // Beside the mood bridge the name keeps clear of the mood's name on its line.
  const bridgeW = moodBridgeWidth(favorites, width);
  const nameMax = Math.min(
    width - 2 * wordsSide,
    (nameRight - nameLeft) / OWN.nameScale,
    bridgeW === null ? Infinity : width - wordsSide - FAV.side - bridgeW - FAV.bridge.besidePhoto,
  );
  // The name's line as T draws it (at most 1.3 of the system's text size); the bio 6 under the
  // board's line (31 at 1.1), which sits inside T's taller one.
  const line = KIT_TYPE.profileName.lineHeight ?? 0;
  const nameHeight = line * Math.min(fontScale, MAX_TEXT_SCALE);
  const wordsTop = OWN.nameAt.y + dy + (nameHeight - (line - B.nameLine)) / 2 + B.bioTop;
  // The panel reaches the bar's foot at 316 (lower when the words need it).
  const panelTop = Math.max(barFoot + OWN.arrive, wordsFoot + SPACING[4]);
  const arrival = panelTop - barFoot;

  return (
    <View style={{ flex: 1, backgroundColor: AURA[scheme].ground }}>
      <AuraBackground />
      <ScreenStatusBar style={onBar && scheme === 'light' ? 'dark' : 'light'} />
      <ScrollBody
        y={y}
        snapToOffsets={[0, arrival]}
        snapToEnd={false}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <RiseLayer
          speed={OWN.rise}
          fade={OWN.riseFade}
          scaleTo={OWN.riseScale}
          shrink={[0, arrival]}
          origin={B.riseOrigin}
          height={panelTop}
        >
          {coverOff ? (
            <View style={{ height: coverHeight }} />
          ) : (
            <ProfileCoverArt
              url={data?.coverUrl ?? null}
              height={coverHeight}
              accessibilityLabel={tr.profile.cover}
            />
          )}
          {data ? (
            <>
              {/* The photo's place: the flying photo over the page draws it; this keeps its touch
                  (it opens large, the owner's call, 28 Ekim). */}
              <View
                style={{
                  position: 'absolute',
                  top: faceFlight.from.y - OWN.photo / 2,
                  left: faceFlight.from.x - OWN.photo / 2,
                }}
              >
                <Tap
                  testID="profile-photo"
                  accessibilityLabel={tr.profile.photoOpen}
                  disabled={!photoUrl}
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
                  gap: B.buttonsTop,
                }}
              >
                {data.bio ? (
                  <T v="body" center={!aside}>
                    {data.bio}
                  </T>
                ) : null}
                {/* The two clear buttons the same width, centred (owner, 21 Nov); the friends
                    button only its words and the count. */}
                <View style={{ alignSelf: 'stretch' }}>
                  <ButtonRow hug gap={B.buttonsGap}>
                    <View style={narrow ? undefined : { width: B.buttonWidth }}>
                      <Btn
                        block
                        variant="glassy"
                        icon="edit"
                        label={hasName ? tr.profile.edit : tr.profile.addName}
                        look={{
                          type: 'giftBtn',
                          padLeft: B.edit.padLeft,
                          padRight: B.edit.padRight,
                          gap: B.edit.gap,
                          icon: B.edit.icon,
                        }}
                        onPress={() => router.push('/profile/edit')}
                      />
                    </View>
                    <View style={narrow ? undefined : { width: B.buttonWidth }}>
                      <Btn
                        block
                        variant="glassy"
                        testID="profile-friends"
                        accessibilityLabel={tr.profile.friendsCount(friendList.length)}
                        label={tr.profile.friendsButton(friendList.length)}
                        look={{
                          type: 'giftBtn',
                          padLeft: B.friends.padLeftBare,
                          padRight: B.friends.padLeftBare,
                        }}
                        onPress={() => router.push('/profile/friends')}
                      />
                    </View>
                  </ButtonRow>
                </View>
              </View>
            </>
          ) : null}
        </RiseLayer>
        {/* tuval Benim: the panel on its pink and green lit ground, its shadow up. */}
        <View
          style={{
            flexGrow: 1,
            minHeight: height - barFoot,
            backgroundColor: AURA[scheme].ground,
            borderTopLeftRadius: OWN.panelRadius,
            borderTopRightRadius: OWN.panelRadius,
            boxShadow: look.panelShadow || undefined,
            paddingHorizontal: B.panelSide,
            paddingTop: B.panelTop,
            paddingBottom: barSpace ? insets.bottom + SCROLL_PAD : SPACING[8],
          }}
        >
          {look.panel ? (
            <View
              pointerEvents="none"
              style={[
                {
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  top: 0,
                  bottom: 0,
                  borderTopLeftRadius: OWN.panelRadius,
                  borderTopRightRadius: OWN.panelRadius,
                },
                gradientStyle(look.panel),
              ]}
            />
          ) : null}
          <View
            style={{
              alignSelf: 'center',
              width: KIT.size.grabW,
              height: KIT.size.grabH,
              borderRadius: B.grabRadius,
              marginBottom: B.grabBottom,
              backgroundColor: look.grab,
            }}
          />
          {view.isPending || loading ? (
            <View className="flex-1">
              <EmptyState kind="loading" body={tr.common.loading} />
            </View>
          ) : !data ? (
            <View style={{ marginTop: SPACING[8] }}>
              <EmptyState
                kind="error"
                body={errorMessage(view.error)}
                error={view.error}
                action={{
                  label: tr.common.retry,
                  onPress: () => void view.refetch(),
                  loading: view.isRefetching,
                }}
              />
            </View>
          ) : (
            <>
              {/* Kapsülün | Gönderiler (owner, 21 Kasım; §4.Y): the own feed posts on the own
                  profile only. */}
              <View style={{ marginTop: B.gap }}>
                <Seg
                  value={tab}
                  onChange={setTab}
                  narrow={narrow}
                  accessibilityLabel={tr.venueFeed.profileViewLabel}
                  options={[
                    {
                      value: 'capsule',
                      label: tr.venueFeed.capsuleTab,
                      testID: 'profile-tab-capsule',
                    },
                    { value: 'posts', label: tr.venueFeed.mineTab, testID: 'profile-tab-posts' },
                  ]}
                />
              </View>
              {/* Both tabs stay built once built (TabPane): a switch only shows one. */}
              <TabPane built={built.has('posts')} shown={tab === 'posts'}>
                <View style={{ marginTop: B.gap }}>
                  <OwnPosts name={data.displayName ?? null} photoUrl={photoUrl} />
                </View>
              </TabPane>
              <TabPane built={built.has('capsule')} shown={tab === 'capsule'}>
                {/* The list's head once the panel is under the bar: the ticket. */}
                {data.capsuleNick ? (
                  ticketOff ? (
                    <View style={{ minHeight: TICKET.height, marginTop: OWN_PROFILE.gap }} />
                  ) : (
                    <IdentityTicket
                      nick={data.capsuleNick}
                      look={data.capsuleLook ?? null}
                      refreshAt={data.nickRefreshAt ?? null}
                    />
                  )
                ) : null}
                <SiteKankiEntry />
                <OwnMarks gap={B.gap} />
                <OwnCapsulesCard gap={B.gap} />
                {data.photoHidden ? (
                  <Glass pad="pad" style={{ marginTop: B.gap }}>
                    <T v="fine" ink>
                      {tr.profile.photoHidden}
                    </T>
                  </Glass>
                ) : null}
                <SetCard />
              </TabPane>
            </>
          )}
        </View>
      </ScrollBody>

      <BarBand from={B.band[0]} to={B.band[1]} />
      {data ? (
        <>
          <PhotoPreview url={photoUrl} visible={preview} onClose={() => setPreview(false)} />
          <FlyingFace
            flight={faceFlight}
            side={OWN.photo}
            sideTo={OWN.face}
            ring={P.ring}
            ringTo={OWN.ring}
            ringColor={P.ringColor}
          >
            <ProfileFace side={OWN.photo - 2 * P.ring} name={name} photoUrl={photoUrl} />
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
              {name}
            </T>
          </FlyingName>
        </>
      ) : null}

      {/* The settings at the top right; they stay while the page scrolls (the owner's report,
          2 Kasım, B2). */}
      <View
        style={{
          position: 'absolute',
          top: insets.top + SPACING[2],
          right: B.panelSide,
        }}
      >
        <CoverRound from={B.band[0]} to={B.band[1]} side={KIT.size.topBtn}>
          <Round
            glass="cover"
            icon="settings"
            side={KIT.size.topBtn}
            iconSize={B.settingsIcon}
            label={tr.settings.title}
            testID="profile-settings"
            onPress={() => router.push('/settings')}
          />
        </CoverRound>
      </View>
    </View>
  );
}

// Under the tabs the last row ends 90 over the safe area (Screen's SCROLL_PAD).
const SCROLL_PAD = 90;
// T's largest text size against the system's (aura/kit → MAX_FONT_SCALE).
const MAX_TEXT_SCALE = 1.3;
