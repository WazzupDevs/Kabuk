import {
  EXPLORE_KINDS,
  type ExploreCity,
  type ExploreKind,
  type ExplorePlace,
  type ExploreEmpty,
  exploreCities,
  exploreEmpty,
  explorePlace,
  type ExploreUniversity,
  filterVenues,
  groupByUniversity,
  liveliestBucket,
  sortVenues,
} from '@shared/explore.ts';
import { hasActiveTable } from '@shared/navigation.ts';
import { upperTr } from '@shared/trText.ts';
import { router } from 'expo-router';
import { type ReactNode, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuraBackground } from '@/aura/AuraBackground';
import { EmptyScene } from '@/aura/EmptyScene';
import { CapIcon } from '@/aura/CapIcon';
import { Btn, Chip, Glass, Li, Live, Round, T, useKit } from '@/aura/kit';
import { useTabOpenings } from '@/aura/motion';
import type { TabOpenings } from '@/lib/tabOpenings';
import { Reveal } from '@/aura/Reveal';
import { VenueThumb } from '@/aura/VenueThumb';
import { EmptyState } from '@/components/EmptyState';
import { Wordmark } from '@/components/Wordmark';
import { SearchField } from '@/components/Field';
import { Sheet } from '@/components/Sheet';
import { useTabBarOverMap, useTabBarSpace } from '@/components/TabBar';
import { useActiveTable } from '@/features/checkin/useActiveTable';
import { DistrictCard } from '@/features/district/DistrictCard';
import { useDistrictState } from '@/features/district/queries';
import { ExploreMap } from '@/features/explore/ExploreMap';
import { useExplorePlace } from '@/features/explore/placeStore';
import { shortVenueName } from '@/features/explore/shortName';
import { VenuePill } from '@/features/explore/VenuePill';
import { TICKET_PICTURE } from '@/features/explore/VenueTicket';
import { ownTicketPicture } from '@/features/explore/venuePictures';
import { Bucket } from '@/features/explore/Bucket';
import { kindLabel } from '@/features/explore/kindLabel';
import { EventTag } from '@/features/explore/EventTag';
import { type CityVenue, useCityVenues } from '@/features/explore/useExploreVenues';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { track } from '@/lib/analytics';
import { dayLine, dayPart } from '@/lib/dayPart';
import { haptic } from '@/lib/haptics';
import { useNow } from '@/lib/useNow';
import { type VenueType, venueType } from '@/lib/venueType';
import { useNarrow } from '@/lib/useNarrow';
import { ScrollScreen, SlideFrom, StickyGroup, Tap } from '@/motion';
import { StickyGroupStatusBand } from '@/motion/StickyGroup';
import { ScrollViewport, useContentHeightFeed, useScrollOffset } from '@/motion/ScrollScreen';
import { VENUE } from '@/theme/venue';
import { ViewSwitch } from '@/features/venue/ViewSwitch';
import { type PagerControl, TabPager, usePagerControl } from '@/motion/TabPager';
import { usePagerScreen } from '@/lib/usePagerScreen';
import { PageScroll } from '@/components/PageScroll';
import { AURA, MOTION } from '@/theme/aura';
import { KIT, KIT_TYPE, VENUE_THUMB } from '@/theme/auraKit';
import { LogoPattern } from '@/motion/LogoPattern';
import { EXPLORE } from '@/theme/explore';
import { WORDMARK_BOX } from '@/theme/wordmark';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACING } from '@/theme/tokens';
import { openVenue } from '@/features/explore/openVenue';

type View_ = 'list' | 'map';
// The tabs under the title (the owner's call, 26 Kasım): the venues, or the district chat.
type Tab = 'venues' | 'district';
const SEMT_AFTER_MS = MOTION.stagger.max * MOTION.stagger.part + MOTION.dissolve.inMs;

type Here = { name: string; spot: string | null };

const L = EXPLORE.list;
// The search and its round are a form field's height (`.sr .field`, `.mp`: 48).
const FIELD = KIT.size.field;

// Keşfet (docs/design/iskelet.md → 5.1; docs/arsiv/SPEC_V2.md §4, SPEC_V4 §4.C; yeni arayüz tuvali
// Kesfet, KesfetAra, KesfetAraBos, KesfetBos, KesfetKaydir, KesfetHarita): always the list of a
// city's venues, chosen by hand, never by the phone's position (rule 6). The venue is picked here;
// check-in then verifies the position. The list: the line of the day over the question (a tab's
// large title, fading as it scrolls), the white search field with the round to the map at its
// right (it pins under the top, no title bar of its own) with a buddy looking over it, the kind
// chips, Semte Git (the one featured card), the city and district with the count (K-38; it opens
// the place sheet) and the order, then each venue as a row on the ground; venues with an event
// today first (K-21, K-42), the bucket in words (K-41); a row opens the venue page (K-43). The map:
// the whole screen, the search and the chips floating over it, no title. The scroll is the
// screen's (ScrollScreen): the tab bar folds with it, everything that follows it on the UI thread.
export default function ExploreScreen() {
  return <ExploreView />;
}

// What the visual gate opens the screen on (features/design/gorsel/kesfetFixture.tsx): something
// typed, the map, a venue chosen on it. The route itself starts on none of these.
export type ExploreStart = { query?: string; view?: View_; selected?: string };

export function ExploreView({ start }: { start?: ExploreStart }) {
  const { scheme } = useTheme();
  const table = useActiveTable();
  const now = useNow(30_000);
  const { venues, cities, listed } = useCityVenues();
  const openings = useTabOpenings();
  const [view, setView] = useState<View_>(start?.view ?? 'list');
  // Where the list's search stood under the map's when the map was opened: the map's head comes
  // from there (PF-08).
  const capsuleBox = useRef<View>(null);
  const [mapFrom, setMapFrom] = useState(0);
  const [query, setQuery] = useState(start?.query ?? '');
  // Something typed: the line, the question, the buddies and Semte Git give way (KesfetAra).
  const searching = query.length > 0;
  // Mekan or Semt.
  const [tab, setTab] = useState<Tab>('venues');
  const pager = usePagerControl(tab === 'district' ? 1 : 0);
  usePagerScreen(pager, tab === 'district' ? 1 : 0, () => setTab('venues'));
  const shownTab: Tab = tab;
  const [kind, setKind] = useState<ExploreKind>('all');
  // A kind chosen plays the list's arrival again (hareket.json → dissolve).
  const [kindRuns, setKindRuns] = useState(0);
  // "Ada göre" (5.1): the order by name over the events first (K-42).
  const [byName, setByName] = useState(false);
  const saved = useExplorePlace((s) => s.saved);
  const loadPlace = useExplorePlace((s) => s.load);
  useEffect(loadPlace, [loadPlace]);
  // The map's floating head: its opening camera keeps the venues below it.
  const [mapHead, setMapHead] = useState(0);
  // The floating tab bar covers the bottom of the map and the list.
  const barSpace = useTabBarSpace();
  const insets = useSafeAreaInsets();
  const y = useScrollOffset();

  // A failed refresh keeps what was read (audit M8-02, Mesajlar's way): the list, the search, the
  // chips and the head stay; the error only stands in for nothing read at all.
  const ready = !!venues.data && !!cities.data;
  const failed = !ready && (venues.isError || cities.isError);
  const showMap = ready && view === 'map';
  // The map's GL surface cannot be blurred: over it the tab bar is opaque.
  useTabBarOverMap(showMap);

  useEffect(() => {
    track('explore_viewed', { view });
  }, [view]);

  const place = useMemo(() => explorePlace(saved, listed), [saved, listed]);
  // The field shows each letter at once; the list follows it a moment later, so a letter does not
  // wait for some fifty rows to be drawn again (docs/perf/akicilik-denetimi.md → A-28).
  const asked = useDeferredValue(query);
  // A venue checked in to without a position (Skall Üniversitesi) stands first, whatever the place
  // and kind chosen; only the search narrows it.
  const shown = useMemo(() => {
    const rest = sortVenues(
      filterVenues(
        listed.filter((v) => !v.openCheckin),
        { place, kind, query: asked },
      ),
      now,
    );
    const open = filterVenues(
      listed.filter((v) => v.openCheckin),
      { place: null, kind: 'all', query: asked },
    );
    return { venues: [...open, ...rest.venues], sort: rest.sort };
  }, [listed, place, kind, asked, now]);
  // Without an event today both orders are the name's: the button stays, its touch off.
  const canSort = shown.sort === 'eventsFirst';
  const nameOrder = byName || !canSort;
  const ordered = useMemo(
    () =>
      byName
        ? [
            ...shown.venues.filter((v) => v.openCheckin),
            ...shown.venues
              .filter((v) => !v.openCheckin)
              .sort((a, b) => a.name.localeCompare(b.name, 'tr')),
          ]
        : shown.venues,
    [shown.venues, byName],
  );
  // Why nothing shows, for the list's empty state and the map (kabul raporu §9.1).
  const empty = exploreEmpty(listed.length, { kind, query: asked });
  const here = hasActiveTable(table.data, now) ? table.data : null;
  const hereCard: Here | null = here
    ? { name: here.venue?.name ?? '', spot: here.spot?.name ?? null }
    : null;

  // To the map, from where the list's search stands on the screen at that moment.
  const showView = (mode: View_) => {
    const box = capsuleBox.current;
    if (mode !== 'map' || !box) {
      setView(mode);
      return;
    }
    box.measureInWindow((_x, top) => {
      setMapFrom(Math.max(0, top - (insets.top + KIT.size.stickyTop)));
      setView(mode);
    });
  };
  const searchOn = (map: boolean) => (
    <SearchRow
      value={query}
      onChangeText={setQuery}
      map={map}
      onChange={(mode) => {
        haptic('selection');
        showView(mode);
      }}
    />
  );
  const chipsOn = (map: boolean) => (
    <KindChips
      kind={kind}
      map={map}
      onChoose={(k) => {
        setKind(k);
        setKindRuns((n) => n + 1);
      }}
    />
  );
  const search = (
    <View ref={capsuleBox} collapsable={false}>
      {searchOn(false)}
    </View>
  );
  const chips = chipsOn(false);
  const mapSearch = searchOn(true);
  const mapChips = chipsOn(true);

  return (
    <ScrollScreen y={showMap ? null : y}>
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: AURA[scheme].ground }}>
        {/* The colour clouds (docs/design/aura → Keşfet); the map covers them when it is open. */}
        <AuraBackground />
        {showMap ? (
          <>
            {/* 5.1: the map on the whole screen, under the status bar too. */}
            {mapHead > 0 ? (
              <View style={StyleSheet.absoluteFill}>
                <ExploreMap
                  venues={shown.venues}
                  empty={emptyCopy(empty, kind)}
                  headerHeight={mapHead}
                  tabBarHeight={barSpace}
                  initialSelected={start?.selected}
                />
              </View>
            ) : null}
            {/* The search and the chips float over it (KesfetHarita `.top`); no large title. */}
            <View
              testID="explore-head"
              pointerEvents="box-none"
              onLayout={(e) => setMapHead(e.nativeEvent.layout.height)}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                paddingTop: insets.top + KIT.size.stickyTop,
                paddingHorizontal: EXPLORE.map.side,
              }}
            >
              <SlideFrom dy={mapFrom}>
                <View style={{ gap: EXPLORE.map.headGap }}>
                  {mapSearch}
                  {mapChips}
                </View>
              </SlideFrom>
            </View>
          </>
        ) : (
          <>
            <ExploreTop tab={tab} onTab={setTab} pager={pager} />
            <ScrollViewport>
              <ListBody
                pager={pager}
                y={y}
                ready={ready}
                failed={failed}
                now={now}
                openings={openings}
                search={search}
                chips={chips}
                here={hereCard}
                tab={shownTab}
                onTab={setTab}
                district={<DistrictCard />}
                searching={searching}
                bottomSpace={barSpace}
                onRefresh={() => Promise.all([venues.refetch(), cities.refetch()])}
              >
                {failed ? (
                  <EmptyState
                    kind="error"
                    body={errorMessage(venues.error ?? cities.error)}
                    error={venues.error ?? cities.error}
                    action={{
                      label: tr.checkin.retry,
                      onPress: () => {
                        void venues.refetch();
                        void cities.refetch();
                      },
                      loading: venues.isRefetching || cities.isRefetching,
                    }}
                  />
                ) : !ready ? (
                  // YukleniyorListe (OrtakKurallar C3): the meeting capsules alone.
                  <EmptyState kind="loading" body={tr.common.loading} />
                ) : (
                  <VenueList
                    venues={ordered}
                    listed={listed}
                    empty={empty}
                    kind={kind}
                    place={place}
                    searching={searching}
                    replay={kindRuns}
                    openings={openings}
                    nameOrder={nameOrder}
                    canSort={canSort}
                    onSort={() => {
                      haptic('selection');
                      setByName((on) => !on);
                    }}
                  />
                )}
              </ListBody>
            </ScrollViewport>
          </>
        )}
        {showMap ? null : <StickyGroupStatusBand />}
      </SafeAreaView>
    </ScrollScreen>
  );
}

// The list's scroll: the head (the line of the day and the question, fading as a tab's large
// title; with a check-in "Şu an buradasın" in its place), the search pinned under the top, the
// chips, then the body. Pulled down at its top it fetches the list again (v46's `.ptr-ind`); its
// offset is the screen's.
function ListBody({
  pager,
  y,
  ready,
  failed,
  now,
  openings,
  search,
  chips,
  here,
  tab,
  onTab,
  district,
  searching,
  bottomSpace,
  onRefresh,
  children,
}: {
  pager: PagerControl;
  y: ReturnType<typeof useScrollOffset>;
  ready: boolean;
  failed: boolean;
  now: number;
  openings: TabOpenings | null;
  search: ReactNode;
  chips: ReactNode;
  here: Here | null;
  tab: Tab;
  onTab: (tab: Tab) => void;
  // The Semt tab's body (Semte Git); `children` is the Mekan tab's.
  district: ReactNode;
  searching: boolean;
  bottomSpace: number;
  onRefresh: () => Promise<unknown>;
  children: ReactNode;
}) {
  const onContentSizeChange = useContentHeightFeed();
  // The Semt page out of sight is built once the screen's arrival has played (its last part's
  // delay and its fade): built with it, its card's pattern and the rest made Keşfet's first frame
  // some 100 ms longer (5 Aralık). Chosen, it is built at once.
  const [semtBuilt, setSemtBuilt] = useState(tab === 'district');
  if (tab === 'district' && !semtBuilt) setSemtBuilt(true);
  useEffect(() => {
    if (semtBuilt) return undefined;
    const id = setTimeout(() => setSemtBuilt(true), SEMT_AFTER_MS);
    return () => clearTimeout(id);
  }, [semtBuilt]);
  // Kesfet `.content`: 20 from the sides; at least 124 under the list (U13; the bar's room is 92
  // without a safe area).
  const content = {
    flexGrow: 1,
    paddingHorizontal: L.side,
    paddingTop: 0,
    paddingBottom: SPACING[8] + bottomSpace,
  };
  // Mekan and Semt side by side, each with its own scroll (the owner's call, 2 Aralık); while
  // searching, Mekan only. Pulled down at its top a page fetches the list again.
  return (
    <TabPager
      index={tab === 'district' ? 1 : 0}
      onChange={(i) => onTab(i === 1 ? 'district' : 'venues')}
      look={VENUE.pager}
      control={pager}
    >
      <PageScroll
        page={0}
        onRefresh={onRefresh}
        style={content}
        onContentSizeChange={onContentSizeChange}
        // The question, the search and the chips stay while the list is pulled (PF-40).
        head={
          <>
            {searching ? null : (
              <View testID="explore-head">
                <Reveal index={0} openings={openings}>
                  {here ? (
                    // Checked in: the question is answered; the way back to Mekan comes first.
                    <HereNow here={here} />
                  ) : (
                    // The question alone, larger; the riso buddies over the search went (the
                    // owner's call, 2 Aralık).
                    <Question now={now} />
                  )}
                </Reveal>
              </View>
            )}
            {ready ? (
              // Over what scrolls under it once pinned: the search and the chips pin together.
              <View
                style={{
                  zIndex: 1,
                  marginTop: searching ? L.searchTop : here ? L.hereBelow : L.fieldTop,
                }}
              >
                <StickyGroup side={L.side}>
                  <Reveal index={1} openings={openings}>
                    {search}
                  </Reveal>
                  <View style={{ marginTop: L.chipsTop }}>
                    <Reveal index={2} openings={openings}>
                      {chips}
                    </Reveal>
                  </View>
                </StickyGroup>
              </View>
            ) : null}
          </>
        }
      >
        {/* The place line 20 under the chips; the body's own spacing in VenueList (Kesfet). */}
        <View style={{ marginTop: searching ? 0 : L.districtTop }}>{children}</View>
      </PageScroll>
      {searching || !semtBuilt ? null : (
        <PageScroll page={1} onRefresh={onRefresh} style={content}>
          <DistrictHead />
          {/* Semte Git 16 under the Semt tab's heading. */}
          <View style={{ marginTop: L.hereBelow }}>{district}</View>
        </PageScroll>
      )}
    </TabPager>
  );
}

// The Mekan | Semt tabs (the owner's call, 26 Kasım), as title words since 2 Aralık (Mekan · Masalar
// / Akış anahtarı, C): the live dot before Semt.
function ExploreTabs({
  tab,
  onTab,
  pager,
}: {
  tab: Tab;
  onTab: (tab: Tab) => void;
  pager: PagerControl;
}) {
  return (
    <ViewSwitch<Tab>
      value={tab}
      onChange={onTab}
      position={pager.position}
      onReselect={() => pager.toTop(tab === 'district' ? 1 : 0)}
      accessibilityLabel={tr.explore.tabs}
      line
      options={[
        { value: 'venues', label: tr.explore.tabVenues, testID: 'explore-tab-venues' },
        {
          value: 'district',
          label: tr.explore.tabDistrict,
          testID: 'explore-tab-district',
          // The district chat is live: the word shines (canlılık noktası M, 2 Aralık).
          live: true,
        },
      ]}
    />
  );
}

// The page's title and the Mekan | Semt tabs, standing at the top while the page scrolls under them
// (the owner's call, 2 Aralık; as Mesajlar's and Aktiviteler's). In a row as tall as Mesajlar's
// (its rounds, 40), the words in its middle: the title and the tabs stand where Mesajlar's do.
function ExploreTop({
  tab,
  onTab,
  pager,
}: {
  tab: Tab;
  onTab: (tab: Tab) => void;
  pager: PagerControl;
}) {
  return (
    <View style={{ paddingHorizontal: L.side, paddingTop: L.top, paddingBottom: L.headTop }}>
      <View style={{ minHeight: KIT.size.round, justifyContent: 'center' }}>
        <T v="display" accessibilityRole="header">
          {tr.tabs.explore}
        </T>
      </View>
      <View style={{ marginTop: L.tabsTop }}>
        <ExploreTabs tab={tab} onTab={onTab} pager={pager} />
      </View>
    </View>
  );
}

// The line of the day from the phone's clock ("CUMARTESİ AKŞAMI", `.eyebrow`) 4 over the question
// (`.kh`), its last words in green; the Mekan tab's heading under the page's title (24, the owner's
// call, 26 Kasım: two 30s under each other read as two titles).
function Question({ now }: { now: number }) {
  const { c } = useKit();
  const { colors } = useTheme();
  const line = dayLine(new Date(now));
  return (
    <View style={{ gap: L.titleTop }}>
      <T v="kesfetEyebrow" color={c.muted}>
        {upperTr(tr.explore.dayLine(line.weekday, line.part))}
      </T>
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[KIT_TYPE.kesfetTitle, { color: c.ink }]}
      >
        {tr.explore.question[dayPart(now)]}
        <Text style={{ color: colors.accent }}>{tr.explore.questionEnd}</Text>
      </Text>
    </View>
  );
}

// The Semt tab's heading: the district's name (else "Semt sohbeti") over "Evde misin? Semtin
// sohbette.", its last words green, as the Mekan tab's question.
function DistrictHead() {
  const { c } = useKit();
  const { colors } = useTheme();
  const data = useDistrictState().data;
  const name = data?.session?.district.name ?? data?.district?.name ?? null;
  return (
    <View style={{ gap: L.titleTop }}>
      <T v="kesfetEyebrow" color={c.muted}>
        {upperTr(name ?? tr.district.card.sceneEyebrow)}
      </T>
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[KIT_TYPE.kesfetTitle, { color: c.ink }]}
      >
        {tr.district.card.headTitle}
        <Text style={{ color: colors.accent }}>{tr.district.card.headTitleEnd}</Text>
      </Text>
    </View>
  );
}
// As the kit's text (aura/kit → T).
const MAX_FONT_SCALE = 1.3;

// The kind chips on one line (`.ch`), each growing to share it; past the screen's width (320 dp,
// the largest text) they scroll sideways to its edge.
function KindChips({
  kind,
  map,
  onChoose,
}: {
  kind: ExploreKind;
  map: boolean;
  onChoose: (k: ExploreKind) => void;
}) {
  const narrow = useNarrow();
  const side = map ? EXPLORE.map.side : L.side;
  const chips = EXPLORE_KINDS.map((k) => (
    <KindChip
      key={k}
      testID={`explore-kind-${k}`}
      label={tr.explore.kinds[k]}
      narrow={narrow}
      map={map}
      on={kind === k}
      onPress={() => {
        if (k !== kind) onChoose(k);
      }}
    />
  ));
  const row = { flexDirection: 'row', alignSelf: 'stretch', gap: EXPLORE.chip.gap } as const;
  // The chips share the line (`.ch`: a plain row, each `flex: 1 1 auto`). Only where they do not fit
  // (320 dp, the largest text) the row scrolls sideways to the screen's edge, at least as wide as
  // the screen.
  if (!narrow) {
    return (
      <View accessibilityRole="radiogroup" accessibilityLabel={tr.explore.kindsLabel} style={row}>
        {chips}
      </View>
    );
  }
  return (
    <ScrollView
      horizontal
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      accessibilityRole="radiogroup"
      accessibilityLabel={tr.explore.kindsLabel}
      style={{ marginHorizontal: -side, overflow: 'visible' }}
      contentContainerStyle={{ ...row, flexGrow: 1, paddingHorizontal: side }}
    >
      {chips}
    </ScrollView>
  );
}

// A kind chip (`.ch .chip`): 14 in, its words 14/600; the chosen one in the ink with white words,
// the others on the board's glass on the list and white on the map. 46 high when narrow (Aura v75
// KesfetHaritaDar).
function KindChip({
  label,
  on,
  narrow,
  map,
  testID,
  onPress,
}: {
  label: string;
  on: boolean;
  narrow: boolean;
  map: boolean;
  testID: string;
  onPress: () => void;
}) {
  const { c, scheme } = useKit();
  // Kesfet `.chip`: 40 high.
  const h = narrow ? KIT.size.chipNarrow : KIT.size.chipLg;
  const shape = {
    height: h,
    borderRadius: h / 2,
    paddingHorizontal: EXPLORE.chip.padX,
    alignItems: 'center',
    justifyContent: 'center',
  } as const;
  const words = (
    <T v="kesfetChip" lines={1} color={on ? c.onChipOn : c.ink}>
      {label}
    </T>
  );
  return (
    <View style={{ flexGrow: 1, flexBasis: 'auto' }}>
      <Tap testID={testID} accessibilityState={{ selected: on }} onPress={onPress}>
        {on ? (
          <View style={[shape, { backgroundColor: c.chipOn }]}>{words}</View>
        ) : (
          <Glass face={map ? EXPLORE[scheme].solid : undefined} radius={h / 2} style={shape}>
            {words}
          </Glass>
        )}
      </Tap>
    </View>
  );
}

// The words for an empty result (kabul raporu §9.1): search, kind, district; no data at all says
// there is none.
function emptyCopy(empty: ExploreEmpty, kind: ExploreKind): { title: string; hint: string | null } {
  switch (empty) {
    case 'none':
      return { title: tr.explore.emptyTitle, hint: tr.explore.empty };
    case 'search':
      return { title: tr.explore.noMatch, hint: tr.explore.noMatchHint };
    case 'kind':
      return kind === 'all'
        ? { title: tr.explore.noPlace, hint: tr.explore.noPlaceHint }
        : { title: tr.explore.noKind[kind], hint: tr.explore.noKindHint };
    case 'place':
      return { title: tr.explore.noPlace, hint: tr.explore.noPlaceHint };
  }
}

// "Şu an buradasın" (v46 `.vhere`): the own check-in and the way back to Mekan. The phone's own
// data; nobody else sees it.
function HereNow({ here }: { here: Here }) {
  // A thin row: the live dot, the venue and the spot on the whole width, "Mekana dön" as the round
  // arrow at the right, in the words' middle (the owner's report, 2 Kasım, 1.1, 1.2: the written
  // button squeezed a long name into four lines). Without a spot no line under the name (1.3).
  // No card: no edge and no fill, on the page's ground at its sides (the owner's call, 2 Aralık).
  return (
    <View
      testID="explore-here"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: KIT.size.liPadY,
        gap: KIT.size.liGap,
      }}
    >
      <View style={{ flex: 1, minWidth: 0, gap: SPACING[0.5] }}>
        <Live label={tr.explore.here} />
        <T v="h3">{here.name}</T>
        {here.spot ? <T v="fine">{tr.explore.hereAt(here.spot)}</T> : null}
      </View>
      <View style={{ alignSelf: 'center' }}>
        <Round
          primary
          big
          icon="forward"
          label={tr.explore.backToVenue}
          testID="explore-back-to-venue"
          onPress={() => router.navigate('/venue')}
        />
      </View>
    </View>
  );
}

// The list's body: the city and district with the count and the order, each venue as a row on the
// ground (Semte Git has its own tab, 26 Kasım). The rows arrive 60 ms apart after the head's
// parts.
function VenueList({
  venues,
  listed,
  empty,
  kind,
  place,
  searching,
  replay,
  openings,
  nameOrder,
  canSort,
  onSort,
}: {
  venues: readonly CityVenue[];
  listed: readonly CityVenue[];
  empty: ExploreEmpty;
  kind: ExploreKind;
  place: ExplorePlace | null;
  searching: boolean;
  replay: number;
  openings: TabOpenings | null;
  nameOrder: boolean;
  canSort: boolean;
  onSort: () => void;
}) {
  const [placeSheet, setPlaceSheet] = useState(false);
  const [sheetKey, setSheetKey] = useState(0);
  const cityList = useMemo(() => exploreCities(listed), [listed]);
  // The university whose campuses are open in the sheet (docs/SPEC_V4.md §4.Q).
  const [uni, setUni] = useState<ExploreUniversity | null>(null);
  const [uniKey, setUniKey] = useState(0);
  const copy = emptyCopy(empty, kind);
  const { c } = useKit();
  const { colors } = useTheme();
  const p = EXPLORE.place;
  const s = EXPLORE.sort;
  const choosable = cityList.length > 1;
  return (
    <>
      {/* The city and district on its glass pill and how many venues (K-38), the order at the
          right (Kesfet `.lh`); 20 under the chips. */}
      <Reveal index={SECTION_AT} replay={replay} openings={openings}>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            // The place, the count and the order on one line, the order at its right end (the
            // owner's call, 26 Kasım); only where they cannot fit (320 dp, the largest text) the
            // order goes under the place (the owner's report, 30 Ekim: they ran into each other).
            columnGap: KIT.size.rowGap,
            rowGap: SPACING[2],
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              columnGap: p.countGap,
              rowGap: SPACING[1],
            }}
          >
            {/* The place sheet opens from here when there is a city to choose (K-38); every city
                is the default (5 Kasım). */}
            <Tap
              testID="explore-place"
              accessibilityRole={choosable ? 'button' : 'header'}
              accessibilityLabel={
                place
                  ? tr.explore.placeLabel(place.city, place.district)
                  : tr.explore.allCitiesLabel
              }
              disabled={!choosable}
              sink={choosable}
              onPress={() => {
                setSheetKey((k) => k + 1);
                setPlaceSheet(true);
              }}
              hitSlop={KIT.size.chipsGap}
            >
              {/* Plain words on the ground, no pill (the owner's call, 26 Kasım). */}
              <View
                style={{
                  minHeight: KIT.size.btnSm,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: p.gap,
                }}
              >
                <CapIcon name="pin" color={colors.accent} size={p.icon} />
                {/* One line, broken the simple way: Android's default ("highQuality") measured the
                    words a hair narrower than it drew them on the owner's phone, put "şehirler" on
                    an unseen second line and left its room empty before the arrow (26 Kasım). */}
                <Text
                  numberOfLines={1}
                  textBreakStrategy="simple"
                  maxFontSizeMultiplier={MAX_FONT_SCALE}
                  style={[KIT_TYPE.kesfetPlace, { color: c.ink }]}
                >
                  {place ? tr.explore.place(place.city, place.district) : tr.explore.allCities}
                </Text>
                {choosable ? (
                  <View style={{ marginLeft: p.chevronIn }}>
                    <CapIcon name="down" color={c.muted} size={p.chevron} />
                  </View>
                ) : null}
              </View>
            </Tap>
            {/* KesfetBos, KesfetAraBos: nothing to count, no count. */}
            {venues.length > 0 ? (
              <T v="kesfetCount" color={c.muted} testID="explore-count">
                {tr.explore.count(venues.length)}
              </T>
            ) : null}
          </View>
          {/* `.srt`: the order as plain words, its arrow after them. */}
          <Tap
            testID="explore-sort"
            accessibilityLabel={tr.explore.sortLabel(nameOrder)}
            disabled={!canSort}
            onPress={onSort}
            hitSlop={(KIT.size.round - s.height) / 2}
            style={{
              height: s.height,
              paddingLeft: s.padLeft,
              paddingRight: s.padRight,
              flexDirection: 'row',
              alignItems: 'center',
              gap: s.gap,
            }}
          >
            <T v="kesfetSort" lines={1} color={c.muted}>
              {nameOrder ? tr.explore.sortByName : tr.explore.sortEventsFirst}
            </T>
            <CapIcon name="down" color={c.muted} size={s.chevron} />
          </Tap>
        </View>
      </Reveal>
      <View style={{ marginTop: L.rowsTop, marginHorizontal: -L.side }}>
        {venues.length === 0 ? (
          // KesfetBos, KesfetAraBos: nothing at all, or a filter or a search that finds nothing,
          // said by its cause under the riso.
          <Reveal index={ROWS_AT} step={ROW_STEP} replay={replay} openings={openings}>
            <ListEmpty
              testID={listed.length === 0 ? 'explore-empty' : 'explore-no-match'}
              search={empty === 'search'}
              title={copy.title}
              body={copy.hint}
            />
          </Reveal>
        ) : (
          // A university with several campuses is one row opening its campuses (docs/SPEC_V4.md
          // §4.Q); every other venue, a single campus included, is its own row.
          groupByUniversity(venues, listed).map((row, i) => (
            <Reveal
              key={row.type === 'venue' ? row.venue.id : `u-${row.university.id}`}
              index={ROWS_AT + i}
              step={ROW_STEP}
              replay={replay}
              openings={openings}
            >
              {row.type === 'venue' ? (
                <VenueRow venue={row.venue} onPress={() => openVenue(row.venue.id)} />
              ) : (
                <UniversityRow
                  university={row.university}
                  campuses={row.campuses}
                  onPress={() => {
                    haptic('selection');
                    setUniKey((k) => k + 1);
                    setUni(row.university);
                  }}
                />
              )}
            </Reveal>
          ))
        )}
      </View>
      <CampusSheet
        // The two sheets are siblings: their counters both start at 0, so each key names its sheet.
        key={`campus-${uniKey}`}
        university={uni}
        campuses={uni ? venues.filter((v) => v.university?.id === uni.id) : []}
        onClose={() => setUni(null)}
      />
      <PlaceSheet
        key={`place-${sheetKey}`}
        visible={placeSheet}
        onClose={() => setPlaceSheet(false)}
        cities={cityList}
        place={place}
      />
    </>
  );
}

// The board's riso buddies over the search (`.kk`).

// KesfetBos, KesfetAraBos `.emp`: the drawn scene (BosHepsi: the map, the magnifier), its title 12 under it and the sentence 4 under that,
// centred, 10 under the place line, 24 from the sides.
function ListEmpty({
  testID,
  search,
  title,
  body,
}: {
  testID: string;
  search: boolean;
  title: string;
  body: string | null;
}) {
  const { c } = useKit();
  const e = EXPLORE.empty;
  const picture = search ? e.search : e.list;
  // KesfetAraBos `.emp{flex:1 0 auto; justify-content:center; padding:0 24px 150px}`: the search that
  // finds nothing stands in the middle of what is left under the place line, above the bottom's
  // 150; the empty list (KesfetBos) stays at the top.
  const box = useRef<View>(null);
  const { height: screen } = useWindowDimensions();
  const [room, setRoom] = useState(0);
  return (
    <View
      ref={box}
      testID={testID}
      collapsable={false}
      onLayout={() => {
        if (!search) return;
        box.current?.measureInWindow((_x, top) => setRoom(Math.max(0, screen - top - e.bottom)));
      }}
      style={{
        alignItems: 'center',
        paddingTop: search ? 0 : e.top,
        paddingHorizontal: e.side,
        minHeight: search ? room : undefined,
        justifyContent: search ? 'center' : undefined,
      }}
    >
      <EmptyScene scene={search ? 'search' : 'map'} width={picture.width} height={picture.height} />
      <View style={{ marginTop: e.titleTop }}>
        <T v="kesfetEmptyTitle" center accessibilityRole="header">
          {title}
        </T>
      </View>
      {body ? (
        <View style={{ marginTop: e.noteTop, maxWidth: e.noteWidth }}>
          <T v="kesfetSub" center color={c.muted}>
            {body}
          </T>
        </View>
      ) : null}
    </View>
  );
}

// How lively a venue is, at the row's right (`.stt`): the bucket in words (K-41, never a count),
// in the accent with its dot when there are tables, muted when quiet.
function Liveliness({ bucket }: { bucket: CityVenue['bucket'] }) {
  const { scheme } = useKit();
  const r = EXPLORE.row;
  const on = bucket !== 'calm';
  const ink = r.pill.tone[bucket][scheme].ink;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: r.statusGap, flexShrink: 0 }}>
      {on ? (
        <View
          style={{
            width: r.dot,
            height: r.dot,
            borderRadius: r.dot / 2,
            backgroundColor: ink,
          }}
        />
      ) : null}
      <T v="kesfetStatus" color={ink}>
        {tr.explore.legend[bucket]}
      </T>
    </View>
  );
}

// Skall Üniversitesi's label: the logo, scaled down whole (Wordmark draws no smaller than its
// own least height), on a thin pill.
function SkallLabel() {
  const { c } = useKit();
  const B = EXPLORE.special.badge;
  const k = B.logo / WORDMARK_DRAWN;
  const w = (WORDMARK_DRAWN * WORDMARK_BOX.w) / WORDMARK_BOX.h;
  return (
    <View
      style={{
        height: B.height,
        paddingHorizontal: B.padX,
        borderRadius: B.height / 2,
        backgroundColor: c.placeholder,
        justifyContent: 'center',
      }}
    >
      <View style={{ width: w * k, height: B.logo }}>
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            transformOrigin: [0, 0, 0],
            transform: [{ scale: k }],
          }}
        >
          <Wordmark height={WORDMARK_DRAWN} />
        </View>
      </View>
    </View>
  );
}
// Skall Üniversitesi's picture: its logo pattern in the scheme's colours.
function SkallPattern() {
  const { scheme } = useKit();
  const p = EXPLORE.special.pattern;
  return <LogoPattern look={{ ...p, ground: p.ground[scheme], ink: p.ink[scheme] }} />;
}
// The height Wordmark draws the label's logo at before it is scaled down.
const WORDMARK_DRAWN = 20;

// A venue's row as a pill (the owner's pick, 2 Aralık, K · Hap; the ticket before, 20 Kasım):
// the venue's picture in a round, the name over the type and district and how lively, the pill
// filled from the left as far as it is lively (VenuePill). The pills lie on the ground
// `ticketGap` apart, the page's side from the edges.
function PlaceRow({
  testID,
  accessibilityLabel,
  onPress,
  kind,
  name,
  sub,
  bucket,
  special,
}: {
  testID: string;
  accessibilityLabel: string;
  onPress: () => void;
  kind: VenueType;
  name: string;
  sub: string;
  bucket: CityVenue['bucket'];
  // Skall Üniversitesi (entered from anywhere): the same ticket with its holographic sheen, the
  // skall logo by its name and "Her yerden girilir" for its line (the owner's pick, 2 Aralık, E).
  special?: boolean;
}) {
  const { c } = useKit();
  const r = EXPLORE.row;
  const B = EXPLORE.special.badge;
  return (
    <Tap
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={{ marginHorizontal: r.padX, marginVertical: r.ticketGap / 2 }}
    >
      <VenuePill
        bucket={bucket}
        art={special ? <SkallPattern /> : undefined}
        picture={ownTicketPicture(name) ?? TICKET_PICTURE[kind]}
      >
        {/* Every pill alike: the name on one line (shortVenueName, shrinking as a last resort),
            under it the type and district and how lively, the latter going under when they do not
            fit side by side. */}
        <View style={{ flex: 1, minWidth: 0, gap: r.lineGap }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: B.gap }}>
            <View style={{ flexShrink: 1, minWidth: 0 }}>
              <T v="kesfetName" lines={1} fit>
                {shortVenueName(name)}
              </T>
            </View>
            {special ? <SkallLabel /> : null}
          </View>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              columnGap: r.pillSubGap,
              rowGap: r.lineGap,
            }}
          >
            <T v="kesfetSub" color={c.muted}>
              {sub}
            </T>
            <Liveliness bucket={bucket} />
          </View>
        </View>
      </VenuePill>
    </Tap>
  );
}

function VenueRow({ venue: v, onPress }: { venue: CityVenue; onPress: () => void }) {
  const type = venueType(v);
  return (
    <PlaceRow
      testID={`explore-venue-${v.name}`}
      accessibilityLabel={`${v.name}, ${kindLabel(v.kind)}, ${tr.explore.buckets[v.bucket]}`}
      onPress={onPress}
      kind={type}
      name={v.name}
      sub={
        v.openCheckin ? tr.explore.openAnywhere : tr.explore.venueSub(kindLabel(v.kind), v.district)
      }
      bucket={v.bucket}
      special={v.openCheckin}
    />
  );
}

// A university with several campuses (docs/SPEC_V4.md §4.Q): the kampüs picture, its name, how
// many campuses are shown and their districts, the liveliest campus's bucket. Not a place: it opens
// the campus sheet; nothing here asks for the position.
function UniversityRow({
  university,
  campuses,
  onPress,
}: {
  university: ExploreUniversity;
  campuses: readonly CityVenue[];
  onPress: () => void;
}) {
  const bucket = liveliestBucket(campuses.map((v) => v.bucket));
  const districts = [...new Set(campuses.map((v) => v.district))].join(', ');
  return (
    <PlaceRow
      testID={`explore-university-${university.ref}`}
      accessibilityLabel={tr.explore.universityLabel(university.name, campuses.length)}
      onPress={onPress}
      kind="kampus"
      name={university.name}
      sub={tr.explore.universitySub(campuses.length, districts)}
      bucket={bucket}
    />
  );
}

// The hairline between two rows of the campus sheet, from the words to 16 short of the right edge.
function RowHair() {
  const { c } = useKit();
  return (
    <View
      style={{
        height: KIT.size.hair,
        marginLeft: KIT.size.liPadX + VENUE_THUMB_SIZE + KIT.size.liGap,
        marginRight: KIT.size.liPadX,
        backgroundColor: c.hair,
      }}
    />
  );
}

// "Yerleşke seç" (docs/SPEC_V4.md §4.Q): the university's shown campuses, each with its district,
// its bucket and its first event; a campus opens its own venue page, where check-in verifies the
// position against that campus's boundary only.
function CampusSheet({
  university,
  campuses,
  onClose,
}: {
  university: ExploreUniversity | null;
  campuses: readonly CityVenue[];
  onClose: () => void;
}) {
  return (
    <Sheet
      visible={university !== null}
      onClose={onClose}
      title={university?.name ?? ''}
      footer={<Btn block variant="glassy" label={tr.common.cancel} onPress={onClose} />}
    >
      <T v="note">{tr.explore.campusNote}</T>
      <View accessibilityRole="list" testID="explore-campus-sheet">
        {campuses.map((v, i) => (
          <View key={v.id}>
            {i > 0 ? <RowHair /> : null}
            <Li
              padY={SPACING[3]}
              testID={`explore-campus-${v.name}`}
              accessibilityLabel={`${v.name}, ${v.district}, ${tr.explore.buckets[v.bucket]}`}
              onPress={() => {
                onClose();
                openVenue(v.id);
              }}
            >
              <VenueThumb kind="kampus" size={VENUE_THUMB_SIZE} />
              <View style={{ flex: 1, gap: SPACING[0.5] }}>
                <T v="h3">{v.name}</T>
                <T v="fine">{v.district}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING[1] }}>
                  <Bucket bucket={v.bucket} />
                  {v.event ? <EventTag event={v.event} /> : null}
                </View>
              </View>
            </Li>
          </View>
        ))}
      </View>
    </Sheet>
  );
}

// "Şehir ve semt" (v44: [data-vloc-sheet]): a city, then one of its districts or all of them;
// "Göster" keeps the choice on this phone (K-38).
function PlaceSheet({
  visible,
  onClose,
  cities,
  place,
}: {
  visible: boolean;
  onClose: () => void;
  cities: readonly ExploreCity[];
  // null: every city.
  place: ExplorePlace | null;
}) {
  const choose = useExplorePlace((s) => s.choose);
  // Mounted afresh at each opening (its key), so the choice starts from the place shown.
  const [pick, setPick] = useState<ExplorePlace | null>(place);
  const districts = pick ? (cities.find((c) => c.city === pick.city)?.districts ?? []) : [];
  return (
    // Şehir ve semt (aura v51, kabul raporu §6.3): the aura sheet with the kit's chips, the
    // buttons fixed under it.
    <Sheet
      visible={visible}
      onClose={onClose}
      title={tr.explore.placeTitle}
      footer={
        <View style={{ gap: KIT.size.chipGap + 2 }}>
          <Btn
            block

            label={tr.explore.showPlace}
            testID="place-show"
            onPress={() => {
              choose(pick);
              onClose();
            }}
          />
          <Btn block variant="ghost" label={tr.common.cancel} onPress={onClose} />
        </View>
      }
    >
      <T v="note">{tr.explore.placeNote}</T>
      <View style={{ gap: KIT.size.chipsGap }}>
        <T v="sectionHead">{tr.explore.city}</T>
        <View accessibilityRole="radiogroup" accessibilityLabel={tr.explore.city} style={CHIPS}>
          <Chip
            testID="place-city-all"
            label={tr.explore.allCities}
            on={pick === null}
            onPress={() => setPick(null)}
          />
          {cities.map((c) => (
            <Chip
              key={c.city}
              testID={`place-city-${c.city}`}
              label={c.city}
              on={pick?.city === c.city}
              onPress={() => setPick({ city: c.city, district: null })}
            />
          ))}
        </View>
      </View>
      {/* Districts once a city is chosen. */}
      {pick ? (
        <View style={{ gap: KIT.size.chipsGap }}>
          <T v="sectionHead">{tr.explore.district}</T>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={tr.explore.district}
            style={CHIPS}
          >
            <Chip
              testID="place-district-all"
              label={tr.explore.allDistricts}
              on={pick.district === null}
              onPress={() => setPick({ city: pick.city, district: null })}
            />
            {districts.map((d) => (
              <Chip
                key={d}
                testID={`place-district-${d}`}
                label={d}
                on={pick.district === d}
                onPress={() => setPick({ city: pick.city, district: d })}
              />
            ))}
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

const CHIPS = { flexDirection: 'row', flexWrap: 'wrap', gap: KIT.size.chipsGap } as const;

// The place line comes after the head's three parts (the question, the search, the chips), 70 ms
// apart; the rows after it, 60 ms apart (hareket.json → stagger).
const SECTION_AT = 3;
const ROWS_AT = 5;
const ROW_STEP = 60;

// The campus sheet's rows' picture, the thumb's own (56).
const VENUE_THUMB_SIZE = VENUE_THUMB.size;

// The search (Kesfet, KesfetAra, KesfetHarita `.sr`): the white field with the search icon, "Mekan
// ara" and, once something is typed, the clear button; the round to the map (on the map: to the
// list) 8 at its right. Both a form field's 48.
function SearchRow({
  value,
  onChangeText,
  map,
  onChange,
}: {
  value: string;
  onChangeText: (text: string) => void;
  map: boolean;
  onChange: (v: View_) => void;
}) {
  const { scheme } = useKit();
  const f = EXPLORE.field;
  const to: View_ = map ? 'list' : 'map';
  return (
    <View
      accessibilityLabel={tr.explore.viewSwitch}
      style={{ flexDirection: 'row', alignItems: 'center', gap: f.rowGap }}
    >
      <View style={{ flex: 1 }}>
        <SearchField
          testID="explore-search"
          value={value}
          onChangeText={onChangeText}
          placeholder={tr.explore.search}
          face={EXPLORE[scheme].solid}
        />
      </View>
      <Round
        side={FIELD}
        icon={to}
        label={tr.explore.views[to]}
        testID={`explore-view-${to}`}
        onPress={() => onChange(to)}
      />
    </View>
  );
}
