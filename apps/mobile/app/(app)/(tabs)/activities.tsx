import { groupHistory, historyDay, historyResult, historySessions } from '@shared/activities.ts';
import { explorePlace, todayEvents } from '@shared/explore.ts';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import { Li, T, Tag, useKit } from '@/aura/kit';
import { KIT } from '@/theme/auraKit';
import { EmptyState } from '@/components/EmptyState';
import { useLoaderHold } from '@/components/Loader';
import { Screen } from '@/components/Screen';
import { EventCard } from '@/features/activities/EventCard';
import { Thumb } from '@/features/activities/HistoryParts';
import { SetPromoCard } from '@/features/activities/SetPromoCard';
import { useGameResults } from '@/features/activities/useGameResults';
import { GiftCard } from '@/features/gifts/GiftCard';
import { EmptyCard } from '@/features/explore/EmptyCard';
import { useExplorePlace } from '@/features/explore/placeStore';
import { useCityVenues } from '@/features/explore/useExploreVenues';
import { usePlayHistory } from '@/features/friends/queries';
import { errorMessage } from '@/i18n/errors';
import { type HistoryConcept, historyConcept, tr } from '@/i18n/tr';
import { useOpenRows } from '@/lib/afterTransition';
import { firstGroups } from '@/lib/rowSteps';
import { useNow } from '@/lib/useNow';
import { Rise } from '@/motion';
import { ACTIVITIES as A } from '@/theme/activities';
import { FLAT } from '@/theme/flatLists';
import { SPACING } from '@/theme/tokens';
import { openVenue } from '@/features/explore/openVenue';
import { ViewSwitch } from '@/features/venue/ViewSwitch';
import { TabPager, usePagerControl } from '@/motion/TabPager';
import { usePagerScreen } from '@/lib/usePagerScreen';
import { PageScroll } from '@/components/PageScroll';
import { useQueryClient } from '@tanstack/react-query';
import { VENUE } from '@/theme/venue';

// A game's result on its row: won green, lost amber, done the plain glass (the kit's Tag).
const RESULT_TONE = { won: 'green', lost: 'amber', done: 'glassy' } as const;

type Tab = 'events' | 'history';
const TABS: readonly Tab[] = ['events', 'history'];

// Aktiviteler (docs/SPEC_V4.md §4.C, K-15; v44: .acts): "Aktiviteler" lists today's events at the
// venues of Keşfet's city (K-38; the district is Keşfet's alone), earliest first, each opening the
// venue's page (K-43); no campaigns and no "ilgileniyorum". "Geçmiş" is the caller's play history
// under day headings, each record with its game's result; a record opens what Bildirimler offers
// for it ("Arkadaş ekle" or "İstek gönder", "Mesaj" once friends, "Diğer"). Nothing is sorted by
// location (rule 6). docs/design/iskelet.md → 5.3: a tab's large title (the place as its eyebrow)
// scrolling and fading with the content, the gift card, then Etkinlikler and Geçmiş as the sticky
// field pinning under the top (3.2); the gift card fades out and shrinks over the last 80 px before
// they pin. The scroll is the screen's (Screen → ScrollScreen), on the UI thread.
export default function ActivitiesScreen() {
  const [tab, setTab] = useState<Tab>('events');
  const pager = usePagerControl(TABS.indexOf(tab));
  usePagerScreen(pager, TABS.indexOf(tab), () => setTab('events'));
  const queryClient = useQueryClient();
  const refresh = () => queryClient.refetchQueries({ type: 'active' });
  const now = useNow(60_000);
  const city = useCity();
  return (
    <Screen
      edges={['top']}
      paged
      side={A.side}
      barSide={A.side}
      barTop={A.top}
      padTop={0}
      top={
        // The title and the tabs stay at the top (the owner's call, 2 Aralık). The place's line
        // over the title went (the owner's call, 6 Aralık: it moved the title and the tabs down).
        <View>
          <View style={{ marginBottom: A.tabsTop }}>
            {/* The title in the rounds' 40 row, as Mesajlar's, Keşfet's and Mekan's: the title and
                the tabs' line stand at one height on every tab (the owner's ask, 6 Aralık). */}
            <View style={{ minHeight: KIT.size.round, justifyContent: 'center' }}>
              <T v="display" accessibilityRole="header">
                {tr.tabs.activities}
              </T>
            </View>
          </View>
          <ViewSwitch<Tab>
            value={tab}
            onChange={setTab}
            accessibilityLabel={tr.activities.tabs}
            line
            position={pager.position}
            onReselect={() => pager.toTop(TABS.indexOf(tab))}
            options={[
              { value: 'events', label: tr.activities.events, testID: 'activities-tab-events' },
              {
                value: 'history',
                label: tr.activities.history,
                testID: 'activities-tab-history',
              },
            ]}
          />
        </View>
      }
    >
      {/* The two tabs side by side, each with its own scroll (the owner's call, 2 Aralık). */}
      <TabPager
        index={TABS.indexOf(tab)}
        onChange={(i) => setTab(TABS[i] ?? tab)}
        look={VENUE.pager}
        control={pager}
      >
        <PageScroll page={0} onRefresh={refresh}>
          {/* Hediye paketleri (§4.U): the gift card under the tabs, the first card of Etkinlikler
                and as tall as an event's card (the owner's ask, 20 Kasım); its packs stand out over
                its top (the room for them is the card's own). */}
          <View style={{ marginTop: A.listTop }}>
            <GiftCard />
          </View>
          {/* A set's card under it (the owner's ask, 6 Aralık): the Yılbaşı set's living scene. */}
          <View style={{ marginTop: SPACING[3] }}>
            <SetPromoCard />
          </View>
          <Events now={now} city={city} />
        </PageScroll>
        <PageScroll page={1} onRefresh={refresh}>
          <History now={now} />
        </PageScroll>
      </TabPager>
    </Screen>
  );
}

// Keşfet's city (K-38): the venues and the place chosen there.
function useCity() {
  const { venues, cities, listed } = useCityVenues();
  const saved = useExplorePlace((s) => s.saved);
  const loadPlace = useExplorePlace((s) => s.load);
  useEffect(loadPlace, [loadPlace]);
  const place = useMemo(() => explorePlace(saved, listed), [saved, listed]);
  return { venues, cities, listed, place };
}

function Events({ now, city }: { now: number; city: ReturnType<typeof useCity> }) {
  const { venues, cities, listed, place } = city;
  const events = useMemo(
    () =>
      // Every city unless one is chosen in Keşfet (5 Kasım).
      todayEvents(place ? listed.filter((v) => v.city === place.city) : listed, now),
    [listed, place, now],
  );
  const pending = venues.isPending || cities.isPending;
  const loading = useLoaderHold(pending);

  // A failed refresh keeps the list (audit M8-02): the error only stands in for nothing read.
  if ((venues.isError && !venues.data) || (cities.isError && !cities.data)) {
    return (
      <View style={{ marginTop: A.listTop }}>
        <EmptyState
          kind="error"
          inPage
          body={tr.activities.eventsError}
          error={venues.error ?? cities.error}
          action={{
            label: tr.common.retry,
            onPress: () => {
              void venues.refetch();
              void cities.refetch();
            },
            loading: venues.isRefetching || cities.isRefetching,
          }}
        />
      </View>
    );
  }
  if (pending || loading) {
    return (
      // YukleniyorListe (Ortak kurallar C3): the mark in the middle of what is left.
      <View className="flex-1">
        <EmptyState kind="loading" inPage body={tr.common.loading} />
      </View>
    );
  }
  if (events.length === 0) {
    // AktivitelerBos: the riso and its two lines, no card.
    return (
      <View
        // In the middle of the room under the tabs, as every empty state (19 Kasım).
        style={{ flexGrow: 1, justifyContent: 'center', minHeight: A.emptyMin }}
        testID="activities-no-events"
      >
        <EmptyState
          kind="empty"
          riso="events"
          compact
          title={tr.activities.noEvents}
          body={tr.activities.noEventsHint}
        />
      </View>
    );
  }
  return (
    <View style={{ marginTop: A.listTop, gap: SPACING[3] }}>
      {events.map(({ venue, event }, i) => (
        <Rise key={`${venue.id}-${event.startsAt}-${event.title}`} index={i}>
          <EventCard
            venue={venue}
            event={event}
            now={now}
            onPress={() => openVenue(venue.id, 'navigate')}
          />
        </Rise>
      ))}
    </View>
  );
}

function History({ now }: { now: number }) {
  const history = usePlayHistory();
  // A long history opens with its first days, the rest right after in steps (useOpenRows).
  const shown = useOpenRows(history.data?.length ?? 0, true);
  const results = useGameResults();
  const loading = useLoaderHold(history.isPending);
  const today = new Date(now);

  // A failed refresh keeps the history (audit PRO-2).
  if (history.isError && !history.data) {
    return (
      <View style={{ marginTop: A.listTop }}>
        <EmptyState
          kind="error"
          inPage
          body={errorMessage(history.error)}
          error={history.error}
          action={{
            label: tr.common.retry,
            onPress: () => void history.refetch(),
            loading: history.isRefetching,
          }}
        />
      </View>
    );
  }
  if (history.isPending || loading) {
    return (
      // YukleniyorListe (Ortak kurallar C3): the mark in the middle of what is left.
      <View className="flex-1">
        <EmptyState kind="loading" inPage body={tr.common.loading} />
      </View>
    );
  }
  if (history.data.length === 0) {
    return (
      <View style={{ marginTop: A.listTop }}>
        <EmptyCard
          testID="activities-no-history"
          title={tr.activities.noHistory}
          body={tr.friends.noHistory}
          scene="games"
        />
      </View>
    );
  }

  // One row a game (the owner's report, 30 Ekim): the records of one table and game in a day
  // make one session, its people opened by a press (@shared/activities.ts → historySessions).
  const groups = groupHistory(history.data, today).map((group) => ({
    day: group.day,
    sessions: historySessions(group.rows),
  }));
  return (
    <View>
      {firstGroups(groups, shown, (g) => g.sessions.length).map((group) => (
        // Gecmis: a day's name with its number of games beside it (16/600 and 13/500 on one
        // baseline, 8 apart), its games as flat rows 6 under it, no card; a hairline between a day's rows from
        // where the words start (the owner's call, 6 Aralık).
        <View key={group.day} style={{ marginTop: A.listTop + FLAT.day.headTop }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', columnGap: FLAT.day.gap }}>
            <T v="h3" ink accessibilityRole="header">
              {tr.activities.days[group.day]}
            </T>
            <T v="fine" tabular>
              {tr.activities.gameCount(group.sessions.length)}
            </T>
          </View>
          <View style={{ marginTop: A.listTop + FLAT.day.listTop }}>
            {group.sessions.map((x, i) => {
              const h = x.first;
              const result = historyResult(h, results.data ?? []);
              return (
                <Rise key={x.key} index={i}>
                  {i > 0 ? <RowHair /> : null}
                  <HistoryRow
                    concept={historyConcept(h.concept)}
                    alias={h.other_alias}
                    people={x.people.length}
                    when={tr.activities.when(h.played_at, historyDay(h.played_at, today))}
                    result={result ? tr.activities.results[result] : null}
                    variant={result ?? undefined}
                    // The game's page: who sat there and what can be done (the owner's call, 6
                    // Aralık: a page, not a sheet).
                    onPress={() =>
                      router.push({ pathname: '/history/[key]', params: { key: x.key } })
                    }
                  />
                </Rise>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

// The hairline between a day's rows: from the words (after the icon and its gap) to the row's end.
function RowHair() {
  const { c } = useKit();
  return (
    <View
      style={{
        height: KIT.size.hair,
        marginLeft: FLAT.thumb.side + FLAT.row.gap,
        backgroundColor: c.hair,
      }}
    />
  );
}

// A game (`.rw` in Gecmis): its picture 52, its name and the time on one line, who sat there (or
// with whom) under it; the result beside that line's end. The time in digits of one width.
function HistoryRow({
  concept,
  alias,
  people,
  when,
  result,
  variant,
  onPress,
}: {
  concept: HistoryConcept;
  alias: string;
  people: number;
  when: string;
  result: string | null;
  variant: 'won' | 'lost' | 'done' | undefined;
  onPress: () => void;
}) {
  const game = tr.activities.game(concept);
  const with_ = people > 1 ? tr.activities.withPeople(people) : tr.activities.withTable(alias);
  return (
    <Li
      testID={`history-row-${alias}`}
      accessibilityLabel={tr.activities.rowLabel(game, with_, when, result)}
      onPress={onPress}
      padY={FLAT.row.padY}
      padX={0}
      gap={FLAT.row.gap}
      minHeight={FLAT.row.minHeight}
    >
      <Thumb concept={concept} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING[2] }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T v="h3">{game}</T>
          </View>
          <T v="fine" tabular>
            {when}
          </T>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING[2] }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T v="body">{with_}</T>
          </View>
          {result && variant ? <Tag tone={RESULT_TONE[variant]} label={result} /> : null}
        </View>
      </View>
    </Li>
  );
}
