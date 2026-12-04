import { sessionDurationMinutes } from '@shared/analytics.ts';
import { seatsAnonymouslyAt } from '@shared/seatRule.ts';
import type { Concept, Intent } from '@shared/rooms.ts';
import type { VenuePost } from '@shared/venueFeed.ts';
import { tableState } from '@shared/tableCard.ts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { type FlatList, type ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Screen } from '@/components/Screen';
import { EmptyState } from '@/components/EmptyState';
import { Toast, type ToastMessage } from '@/components/Toast';
import { useVenueSpots } from '@/features/checkin/spots';
import { useActiveTable } from '@/features/checkin/useActiveTable';
import { useOwnPhoto } from '@/features/profile/useOwnPhoto';
import { CreateTableSheet } from '@/features/rooms/CreateTableSheet';
import { Lobby, LobbyHead } from '@/features/rooms/Lobby';
import { OpenLobbySheet } from '@/features/rooms/OpenLobbySheet';
import { useCurrentRoom, useRoom, useVenueTables } from '@/features/rooms/queries';
import { TableCard } from '@/features/rooms/TableCard';
import { VenueHead, VenueNameRow } from '@/features/venue/VenueHead';
import { VenueChatCard } from '@/features/venueChat/VenueChatCard';
import { FeedPill } from '@/features/venueFeed/FeedPill';
import { useScrollOffset } from '@/motion/ScrollScreen';
import { FeedView } from '@/features/venueFeed/FeedView';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { trackOnce } from '@/lib/analytics';
import { callLeave } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { confirm } from '@/lib/overlayStore';
import { useNow } from '@/lib/useNow';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { PinLayer, StripReveal } from '@/motion';
import { AURA } from '@/theme/aura';
import { gradientStyle } from '@/theme/gradient';
import { KIT } from '@/theme/auraKit';
import { VENUE } from '@/theme/venue';
import { VENUE_FEED_LOOK } from '@/theme/venueFeed';
import { Btn, T, useKit } from '@/aura/kit';
import { ScrollShow } from '@/motion/ScrollShow';
import { TabPager, usePagerControl } from '@/motion/TabPager';
import { usePagerScreen } from '@/lib/usePagerScreen';
import { PageScroll } from '@/components/PageScroll';
import { ViewSwitch } from '@/features/venue/ViewSwitch';

type LobbySheet = { intent: Intent | null; gameTag: Concept | null };

// "Masalar" is Mekan as it was (the table's card, the venue chat, the lobby); "Akış" the venue's
// posts (docs/SPEC_V4.md §4.Y).
type VenueView = 'tables' | 'feed';

function endSession(checkInId: string, startedAt: string) {
  trackOnce(`session_ended:${checkInId}`, 'session_ended', {
    duration_min: sessionDurationMinutes(startedAt, Date.now()),
  });
}

// Mekan, the home screen (yeni arayüz tuvali: MekanMasaYok … MasaBuradayim; docs/SPEC_V4.md §4.E):
// the person's card ("Henüz masan yok" with "Masa kur" and "Açık masalar", or its table), the venue
// chat and the lobby; a join request's notice over the tab bar. Without a check-in it sends the
// person to Keşfet. The card's picture opens the table.
const FEED_LATER_MS = 700;

export default function VenueScreen() {
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const checkIn = useActiveTable();
  const currentRoom = useCurrentRoom(checkIn.data);
  const spots = useVenueSpots(checkIn.data?.venue_id);
  const tables = useVenueTables(checkIn.data?.venue_id);
  const photo = useOwnPhoto();
  const venueHasSpots = (spots.data ?? []).length > 0;
  const now = useNow(30_000);
  const [lobbySheet, setLobbySheet] = useState<LobbySheet | null>(null);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<ToastMessage | null>(null);
  // Each view's own scroll (TabPager): moved to its top from the view itself.
  const tablesScroll = useRef<ScrollView>(null);
  const pager = usePagerControl(0);
  const feedScroll = useRef<FlatList<VenuePost>>(null);
  // The page's offset: the feed holds new posts back while the reader is down it.
  const scrollY = useScrollOffset();
  const [view, setView] = useState<VenueView>('tables');
  usePagerScreen(pager, view === 'feed' ? 1 : 0, () => setView('tables'));
  // The feed is built the first time it is opened and both views stay built after it: a switch
  // only shows one and hides the other (the owner's report, 25 Kasım: each switch built its view
  // again, about a second).
  const [feedSeen, setFeedSeen] = useState(false);
  // The feed's page is built a moment after Mekan opens, so it is there to swipe to (the pages
  // stand side by side) without holding up Mekan's own first frame.
  useEffect(() => {
    const timer = setTimeout(() => setFeedSeen(true), FEED_LATER_MS);
    return () => clearTimeout(timer);
  }, []);
  // Where the switch's top stands in the content: past it the pinned stack comes in.
  const [blockAt, setBlockAt] = useState(0);
  const [blockH, setBlockH] = useState(0);
  const [feedBlockAt, setFeedBlockAt] = useState(0);
  const [feedBlockH, setFeedBlockH] = useState(0);
  // The page's two cards' heights: where their strips come in (StripReveal).
  const [tableH, setTableH] = useState(0);
  const [chatH, setChatH] = useState(0);
  const reduceMotion = useReduceMotion();

  const leave = useMutation({
    meta: FEEL_ERROR,
    mutationFn: callLeave,
    onSuccess: () => {
      if (checkIn.data) endSession(checkIn.data.id, checkIn.data.created_at);
      return queryClient.invalidateQueries();
    },
  });

  // "Mekandan ayrıl" asks first (iskelet.md → 3.5): a centred dialog (lib/overlayStore → confirm);
  // the pano's (MekanAyril) danger button; a table of the person's leaves with it. A failed try
  // stays open with its error.
  const openLeave = () => {
    const tableName = currentRoom.data?.name;
    confirm({
      title: tr.venue.leaveConfirmTitle,
      note: tableName ? tr.venue.leaveConfirmBodyTable(tableName) : tr.venue.leaveConfirmBody,
      icon: 'logout',
      tone: 'danger',
      confirmLabel: tr.venue.leaveConfirm,
      confirmIcon: 'logout',
      cancelLabel: tr.common.cancel,
      testID: 'venue-leave-confirm',
      onConfirm: async () => {
        await leave.mutateAsync();
      },
    });
  };

  const expiresAt = checkIn.data ? Date.parse(checkIn.data.expires_at) : null;
  const expired = expiresAt !== null && expiresAt <= now;

  const checkInId = checkIn.data?.id;
  const startedAt = checkIn.data?.created_at;
  useEffect(() => {
    if (!expired) return;
    if (checkInId && startedAt) endSession(checkInId, startedAt);
    void queryClient.invalidateQueries({ queryKey: ['activeTable'] });
  }, [expired, queryClient, checkInId, startedAt]);

  const room = currentRoom.data ?? null;
  // The scenes the venue's tables show; Masa kur fades them (K-45).
  const usedIcons = useMemo(
    () =>
      new Set(
        [...(tables.data?.open ?? []), ...(tables.data?.running ?? [])].flatMap((t) =>
          t.icon ? [t.icon] : [],
        ),
      ),
    [tables.data],
  );

  if (checkIn.isPending) {
    return (
      <Screen edges={['top']}>
        <View className="flex-1">
          <EmptyState kind="loading" body={tr.common.loading} />
        </View>
      </Screen>
    );
  }

  // Not read (no network): the check-in may well be there; Keşfet would say it is gone (audit
  // UI-10).
  if (checkIn.isError && !checkIn.data) {
    return (
      <Screen edges={['top']}>
        <EmptyState
          page
          kind="error"
          body={errorMessage(checkIn.error)}
          error={checkIn.error}
          action={{ label: tr.common.retry, onPress: () => void checkIn.refetch() }}
        />
      </Screen>
    );
  }

  if (!checkIn.data || expired || expiresAt === null) {
    return <Redirect href="/explore" />;
  }

  const state = tableState(room, !!room && room.owner_session_id === checkIn.data.id);
  const minutesLeft = Math.max(0, Math.ceil((expiresAt - now) / 60_000));
  // How the person sits at a table: what the server will do (audit VEN-1). Until the server seats
  // everyone as the check-in chose (AN-01/02/03), a man and "Belirtmek istemiyorum" with the profile.
  const anonymous = seatsAnonymouslyAt(
    checkIn.data.identity.mode,
    photo.gender,
    photo.anonymousTables,
  );
  // A profiled person without a visible photo can neither set up a table nor ask (photo_required).
  const needsPhoto = !anonymous && photo.known && !photo.has;

  // How much of the check-in's time has passed (the menu's filling bar).
  const startedMs = Date.parse(checkIn.data.created_at);
  const stayShare = expiresAt > startedMs ? (now - startedMs) / (expiresAt - startedMs) : 1;
  // The pinned stack under the bar (the owner's design, 24 Kasım): the switch and the two strips.
  const gaps = VENUE.gaps;
  const fold = AURA.venueCollapse;
  const P = VENUE.pinned;
  const switchHeight = VENUE.viewSwitchLine.height;
  const pinnedHeight = P.padTop + switchHeight + 2 * (P.gap + fold.tableStrip) + P.padBottom;

  // The spot at the top right; while there is no table a press changes it (the server refuses it
  // at a table).
  const spotName = venueHasSpots ? (checkIn.data.spot?.name ?? tr.venue.chooseSpot) : null;
  // The window less the pinned strips (the table's under the bar, the chat's under it) and the
  // room under the page's last row (Screen's own).
  const lobbyRoom = Math.max(
    0,
    // The scroll's top is the bar's foot (under the status bar), not the old 104 pin: with that
    // the page ended before the cards had folded and always sprang back open (24 Kasım).
    windowHeight - (insets.top + pinnedHeight + gaps.lobby) - insets.bottom,
  );
  // Only a lobby with tables makes room to scroll the cards away; an empty one is no list (the
  // owner's report, 27 Kasım: the page scrolled into blank room with no table open).
  const lobbyListed =
    [...(tables.data?.open ?? []), ...(tables.data?.running ?? [])].filter(
      (t) => t.roomId !== room?.id,
    ).length > 0;
  // Each view starts from its top.
  const show = (next: VenueView) => {
    if (next === 'feed') setFeedSeen(true);
    setView(next);
  };
  // "Masalar  Akış": in the page and in the pinned stack alike.
  const feedVenueId = checkIn.data.venue_id;
  const switchFor = (pinned: boolean) => {
    const views = (
      <ViewSwitch
        value={view}
        onChange={show}
        accessibilityLabel={tr.venueFeed.viewLabel}
        line
        position={pager.position}
        onReselect={() => pager.toTop(view === 'feed' ? 1 : 0)}
        options={[
          {
            value: 'tables',
            label: tr.venueFeed.tabTables,
            testID: pinned ? 'venue-pinned-tables' : 'venue-view-tables',
          },
          {
            value: 'feed',
            label: tr.venueFeed.tabFeed,
            testID: pinned ? 'venue-pinned-feed' : 'venue-view-feed',
          },
        ]}
      />
    );
    if (!pinned) return views;
    // One tree in both views: a switch built again when the view changed lost its line's place
    // and the line blinked once (the owner's report, 2 Aralık). Akış (yazma alanı, 2 Aralık): once
    // the field has gone under the pinned switch, "Yaz" at its right opens the page to write.
    return (
      <View>
        {views}
        {view !== 'feed' ? null : (
          // Over the switch's right end, its line running under it.
          <View
            pointerEvents="box-none"
            style={{ position: 'absolute', right: 0, top: 0, bottom: 0, justifyContent: 'center' }}
          >
            <ScrollShow from={writeFrom} span={VENUE_FEED_LOOK.writeBtn.span}>
              <Btn
                sm
                icon="compose"
                fill={KIT.primary}
                tint={KIT.onPrimary}
                testID="venue-feed-write"
                label={tr.venueFeed.writeShort}
                accessibilityLabel={tr.venueFeed.fieldLabel}
                onPress={() =>
                  router.push({
                    pathname: '/venue-feed/compose',
                    params: { venueId: feedVenueId },
                  })
                }
              />
            </ScrollShow>
          </View>
        )}
      </View>
    );
  };
  // The switch is pinned under the bar from the top, over the venue's name (the owner's call,
  // 25 Kasım: where Mesajlar has its own); the cards take over once the table card reaches it.
  const pinAt = blockH > 0 ? blockAt + blockH : 0;
  const pinFrom = Math.max(1, pinAt - VENUE.pinned.padTop - switchHeight);
  const stackOn = pinAt > 0;
  // Where Akış's field starts to go under the pinned switch: "Yaz" comes in as it goes (the
  // owner's report, 2 Aralık: it came only once the field was long gone).
  // Akış's own head (its page scrolls by itself).
  const feedPinAt = feedBlockH > 0 ? feedBlockAt + feedBlockH : pinAt;
  const feedPinFrom = Math.max(1, feedPinAt - VENUE.pinned.padTop - switchHeight);
  const writeFrom = feedPinFrom + VENUE_FEED_LOOK.field.top;
  // The page follows the finger with no stop on the way (the owner's report, 27 Kasım: the first
  // fling stopped where the switch pins); the cards' strips come in once both are under the stack
  // (StripReveal).
  const strip = AURA.venueCollapse.tableStrip;
  // When the chat card's foot meets the second strip's: the lobby's heading then stands where the
  // stack draws its own (gaps.lobby under the strips).
  const stripsHeight = 2 * (VENUE.pinned.gap + strip);
  const stripsFrom =
    tableH > 0 && chatH > 0
      ? pinFrom + gaps.card + tableH + gaps.chat + chatH - stripsHeight
      : Number.MAX_SAFE_INTEGER;
  // A view's head in its own page: the switch's room (pinned over both under the bar), the venue's
  // name ("Mekandasın" with it: large in Masalar, one small line in Akış) and the leave's error.
  const venueName = checkIn.data.venue?.name ?? '';
  const head = (page: VenueView) => (
    <View
      onLayout={(e) => {
        const at = e.nativeEvent.layout.y;
        const h = e.nativeEvent.layout.height;
        if (page === 'tables') {
          setBlockAt(at);
          setBlockH(h);
        } else {
          setFeedBlockAt(at);
          setFeedBlockH(h);
        }
      }}
    >
      {stackOn ? <View style={{ height: switchHeight }} /> : switchFor(false)}
      <View
        style={{
          marginTop: page === 'feed' ? VENUE_FEED_LOOK.switchTopCompact : VENUE_FEED_LOOK.switchTop,
        }}
      >
        <VenueNameRow
          compact={page === 'feed'}
          name={venueName}
          spot={spotName}
          onSpot={state === 'none' ? () => router.push('/spot') : undefined}
        />
      </View>
      {leave.isError ? (
        <T v="fine" color={KIT.danger}>
          {errorMessage(leave.error)}
        </T>
      ) : null}
    </View>
  );
  return (
    <View style={{ flex: 1 }}>
      <Screen
        edges={['top']}
        paged
        scrollY={scrollY}
        pinned={
          pinAt > 0 ? (
            <PinnedStack
              from={stripsFrom}
              // The feed keeps the same switch (its slide stays one motion, the owner's report,
              // 25 Kasım); only the cards are off.
              cardsOff={view !== 'tables'}
              lobby={<LobbyHead venueId={checkIn.data.venue_id} roomId={room?.id ?? null} />}
              head={switchFor(true)}
              cards={[
                <TableCard
                  key="table"
                  checkIn={checkIn.data}
                  room={room}
                  state={state}
                  onCreate={() => setCreating(true)}
                  onOpenLobby={() => setLobbySheet({ intent: null, gameTag: null })}
                />,
                <VenueChatCard
                  key="chat"
                  venueId={checkIn.data.venue_id}
                  sessionId={checkIn.data.id}
                  identity={checkIn.data.identity.mode}
                  at={0}
                />,
              ]}
            />
          ) : undefined
        }
        side={VENUE.side}
        barSide={VENUE.side}
        padTop={VENUE.pinned.padTop}
        top={
          <VenueHead
            venueName={checkIn.data.venue?.name ?? ''}
            identity={checkIn.data.identity}
            atTable={!!room}
            minutesLeft={minutesLeft}
            stayShare={stayShare}
            onLeave={openLeave}
            leaving={leave.isPending}
            // The check-in's identity is for the table and the venue chat; the feed has none.
            feed={view === 'feed'}
            nameBy={pinAt > 0 ? (view === 'feed' ? feedPinFrom : pinFrom) : undefined}
          />
        }
      >
        {/* The table's changes reach the card while it is on screen (Realtime and the check). */}
        {room ? <RoomWatch roomId={room.id} /> : null}
        {/* Masalar and Akış side by side, each with its own scroll (the owner's call, 2 Aralık,
              X's way); the order of Mekan's board (docs/design/aura → Mekan) in Masalar: the
              venue's name, the person's scene, the venue chat, the lobby. */}
        <TabPager
          index={view === 'feed' ? 1 : 0}
          onChange={(i) => show(i === 1 ? 'feed' : 'tables')}
          look={VENUE.pager}
          control={pager}
        >
          <PageScroll page={0} scrollRef={tablesScroll}>
            {head('tables')}
            <PinLayer>
              <View style={{ marginTop: gaps.card }}>
                <View
                  onLayout={(e) => {
                    const h = e.nativeEvent.layout.height;
                    if (h > 0) setTableH(h);
                  }}
                >
                  <TableCard
                    checkIn={checkIn.data}
                    room={room}
                    state={state}
                    onCreate={() => setCreating(true)}
                    onOpenLobby={() => setLobbySheet({ intent: null, gameTag: null })}
                  />
                </View>
              </View>
            </PinLayer>
            <PinLayer>
              <View style={{ marginTop: gaps.chat }}>
                <View
                  onLayout={(e) => {
                    const h = e.nativeEvent.layout.height;
                    if (h > 0) setChatH(h);
                  }}
                >
                  <VenueChatCard
                    venueId={checkIn.data.venue_id}
                    sessionId={checkIn.data.id}
                    identity={checkIn.data.identity.mode}
                    at={0}
                  />
                </View>
              </View>
            </PinLayer>
            {/* At least as tall as what is left under the two strips: with few open tables the page ran
          out of scroll before the table card had folded, and stopped half folded with its buttons
          cut at its foot (docs/denetim/pano-fark-2026-11.md → PF-78). */}
            <View style={{ marginTop: gaps.lobby, minHeight: lobbyListed ? lobbyRoom : undefined }}>
              <Lobby
                venueId={checkIn.data.venue_id}
                sessionId={checkIn.data.id}
                since={checkIn.data.created_at}
                mySpotId={checkIn.data.spot_id}
                venueHasSpots={venueHasSpots}
                state={state}
                roomId={room?.id ?? null}
                myPhones={room?.phones ?? 1}
                needsPhoto={needsPhoto}
                onNotice={setNotice}
              />
              {lobbySheet && room && state === 'private' ? (
                <OpenLobbySheet
                  onClose={() => setLobbySheet(null)}
                  // Opened from further down the screen, the card's new "Lobide açık" is scrolled away.
                  onOpened={() => tablesScroll.current?.scrollTo({ y: 0, animated: !reduceMotion })}
                  roomId={room.id}
                  venueId={checkIn.data.venue_id}
                  intent={lobbySheet.intent}
                  gameTag={lobbySheet.gameTag}
                />
              ) : null}
              {creating && state === 'none' ? (
                <CreateTableSheet
                  onClose={() => setCreating(false)}
                  venueId={checkIn.data.venue_id}
                  venueName={checkIn.data.venue?.name ?? ''}
                  usedIcons={usedIcons}
                  anonymous={anonymous}
                />
              ) : null}
            </View>
          </PageScroll>
          {feedSeen ? (
            <FeedView
              page={1}
              head={head('feed')}
              pinnedTop={VENUE.pinned.padTop + switchHeight}
              listRef={feedScroll}
              venueId={checkIn.data.venue_id}
              scrollY={scrollY}
              onToTop={() => feedScroll.current?.scrollToOffset({ offset: 0, animated: true })}
            />
          ) : (
            <PageScroll page={1}>{head('feed')}</PageScroll>
          )}
        </TabPager>
      </Screen>
      {view === 'feed' ? <FeedPill top={insets.top + VENUE.pinned.padTop + switchHeight} /> : null}
      {/* The request's notice 16 over the tab bar (MasaIstekBekliyor `.snk`). */}
      <Toast
        message={notice}
        bottom={insets.bottom + AURA.tabBar.bottom + AURA.tabBar.height + VENUE.notice.above}
        testID="lobby-notice"
      />
    </View>
  );
}

// The pinned stack (the owner's design, 24 Kasım; no folding since 27 Kasım): the switch sticks
// under the bar from the top; once the page's two cards have scrolled under it, their strips slide
// in beneath it (StripReveal), on the page's ground, a short fade to the page under them.
function PinnedStack({
  from,
  cardsOff,
  head,
  cards,
  lobby,
}: {
  from: number;
  cardsOff: boolean;
  head: ReactNode;
  cards: readonly [ReactNode, ReactNode];
  // The lobby's heading (and its empty state), pinned under the strips.
  lobby: ReactNode;
}) {
  const { scheme } = useKit();
  const P = VENUE.pinned;
  const ground = AURA[scheme].ground;
  return (
    <View pointerEvents="box-none">
      <View
        style={{ backgroundColor: ground, paddingHorizontal: VENUE.side, paddingTop: P.padTop }}
      >
        {head}
      </View>
      {cardsOff ? null : (
        <StripReveal from={from}>
          <View
            pointerEvents="box-none"
            style={{
              backgroundColor: ground,
              paddingHorizontal: VENUE.side,
              paddingTop: P.gap,
              gap: P.gap,
            }}
          >
            {cards[0]}
            {cards[1]}
            {/* Words only: touches go through it to the page, which scrolls under it. */}
            <View
              pointerEvents="none"
              style={{ marginTop: VENUE.gaps.lobby - P.gap, paddingBottom: P.padBottom }}
            >
              {lobby}
            </View>
          </View>
          <View
            pointerEvents="none"
            style={[
              { height: P.fadeUnder },
              gradientStyle(`linear-gradient(180deg, ${ground}, ${ground}00)`),
            ]}
          />
        </StripReveal>
      )}
    </View>
  );
}

// Keeps the table live while Mekan shows its card: its row's changes re-read the current table
// (useRoom).
function RoomWatch({ roomId }: { roomId: string }) {
  useRoom(roomId);
  return null;
}
