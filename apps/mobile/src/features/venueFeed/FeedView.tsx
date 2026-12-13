import type { VenuePost } from '@shared/venueFeed.ts';
import { router } from 'expo-router';
import { type ReactElement, type RefObject, useEffect, useRef } from 'react';
import type { FlashListRef } from '@shopify/flash-list';
import { View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import { Btn } from '@/aura/kit';
import { Banner } from '@/components/Banner';
import { EmptyState } from '@/components/EmptyState';
import { Loader, useLoaderHold } from '@/components/Loader';
import { PageList } from '@/components/PageList';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { useNow } from '@/lib/useNow';
import { VENUE_FEED_LOOK } from '@/theme/venueFeed';

import { useFeedHeld } from './FeedPill';
import { PostRow } from './PostRow';
import { useVenueFeed, useVenueFeedLive } from './queries';
import { closeReactBar, ReactBarHost } from './ReactBar';
import { usePostActions } from './usePostActions';
import { WriteField } from './WriteField';

// Down this far the reader is no longer at the feed's top: new posts wait behind the pill.
const AT_TOP = 8;

// "Akış" on Mekan (yeni arayüz tuvali, MekanAkis, MekanAkisKaydir; docs/SPEC_V4.md §4.Y): the field
// to write in (its line under it went, Akış · sıkı üst, 2 Aralık), then the venue's posts newest
// first. Everyone writes with the profile, whatever the check-in's identity. The page is read
// again on the data-free `venue_post` broadcast (one read a second at most) and each time the view
// opens; the older posts come with "Daha eskiler". Loading, empty and error each have their own.
// New posts that come while the reader is down the page are held back (the list does not move):
// the pill over the page (FeedPill, drawn by the screen) counts them and a press shows them and
// goes to the top; at the top, or with one's own new post among them, they come in at once
// (ifade tuvali, AkisYeni 1).
export function FeedView({
  venueId,
  page,
  head,
  pinnedTop,
  listRef,
  scrollY,
  onToTop,
}: {
  venueId: string;
  // Its page among Mekan's (TabPager) and what stands over the field (the switch's room, the
  // venue's line).
  page: number;
  head: ReactElement;
  // How tall the pinned switch over the page is (the pull's buddy comes down under it).
  pinnedTop?: number;
  listRef?: RefObject<FlashListRef<VenuePost> | null>;
  scrollY?: SharedValue<number>;
  onToTop?: () => void;
}) {
  const { query, posts: all } = useVenueFeed(venueId);
  useVenueFeedLive(venueId);
  const now = useNow(30_000);
  const actions = usePostActions('feed', venueId);
  const seenTop = useFeedHeld((s) => s.seenTop);
  const newest = all[0]?.id ?? null;
  const heldAt = seenTop ? all.findIndex((p) => p.id === seenTop) : -1;
  const holding = heldAt > 0 && !all.slice(0, heldAt).some((p) => p.fromMe);
  const posts = holding ? all.slice(heldAt) : all;
  useEffect(() => {
    if (!newest || newest === seenTop) return;
    const atTop = !scrollY || scrollY.value < AT_TOP;
    if (seenTop === null || !holding || atTop) useFeedHeld.setState({ seenTop: newest });
  }, [newest, seenTop, holding, scrollY]);
  useEffect(() => {
    if (!holding) {
      useFeedHeld.setState({ count: 0, faces: [], release: null });
      return;
    }
    const fresh = all.slice(0, heldAt);
    useFeedHeld.setState({
      count: fresh.length,
      faces: fresh.map((p) => ({
        name: p.displayName ?? tr.venueFeed.someone,
        photoUrl: p.photoUrl,
      })),
      release: () => {
        useFeedHeld.setState({ seenTop: newest });
        onToTop?.();
      },
    });
  }, [holding, heldAt, all, newest, onToTop]);
  useEffect(
    () => () => useFeedHeld.setState({ seenTop: null, count: 0, faces: [], release: null }),
    [],
  );
  // One's own new post comes in on top and the page goes there (X's way, 2 Aralık): back from the
  // page to write, it is the first thing seen.
  const ownNewest = all[0]?.fromMe ? all[0].id : null;
  const lastOwn = useRef(ownNewest);
  useEffect(() => {
    if (!ownNewest || ownNewest === lastOwn.current) return;
    lastOwn.current = ownNewest;
    onToTop?.();
  }, [ownNewest, onToTop]);
  const L = VENUE_FEED_LOOK;
  const loading = useLoaderHold(query.isPending);

  const write = () => router.push({ pathname: '/venue-feed/compose', params: { venueId } });
  const open = (post: VenuePost) =>
    router.push({ pathname: '/venue-feed/[postId]', params: { postId: post.id, venueId } });
  // Older posts come as the reader nears the end (X's way, 2 Aralık); a failed page asks again by
  // the button under the list.
  const more = () => {
    if (query.hasNextPage && !query.isFetchingNextPage && !query.isFetchNextPageError) {
      void query.fetchNextPage();
    }
  };
  const shown = loading || (query.isError && posts.length === 0) ? [] : posts;

  return (
    <PageList
      page={page}
      listRef={listRef}
      data={shown}
      onEndReached={more}
      onRefresh={() => query.refetch()}
      indicatorTop={pinnedTop}
      // The faces' bar closes when the feed is scrolled (CLAUDE.md → Ekran davranışı).
      onDragStart={closeReactBar}
      header={
        <View>
          {head}
          <View style={{ marginHorizontal: L.sidePull }}>
            <WriteField
              testID="venue-feed-field"
              label={tr.venueFeed.fieldLabel}
              placeholder={tr.venueFeed.field}
              onPress={write}
            />
          </View>
          {actions.note ? (
            <View style={{ marginTop: L.note.top }}>
              <Banner tone="info" body={actions.note} testID="venue-feed-note" />
            </View>
          ) : null}
          <View style={{ height: L.listTop }} />
        </View>
      }
      empty={
        loading ? (
          <EmptyState kind="loading" body={tr.common.loading} />
        ) : query.isError ? (
          <EmptyState
            kind="error"
            inPage
            body={errorMessage(query.error)}
            error={query.error}
            action={{ label: tr.common.retry, onPress: () => void query.refetch() }}
          />
        ) : (
          <EmptyState
            kind="empty"
            inPage
            riso="feed"
            title={tr.venueFeed.empty}
            body={tr.venueFeed.emptyNote}
          />
        )
      }
      renderItem={({ item, index }) => (
        <View style={{ marginHorizontal: L.sidePull }}>
          <PostRow
            post={item}
            now={now}
            first={index === 0}
            onOpen={open}
            onOpenQuote={actions.onOpenQuote}
            onProfile={actions.onProfile}
            onReact={actions.onReact}
            onHold={actions.onHold}
            onQuote={actions.onQuote}
            onDelete={actions.onDelete}
            onReport={actions.onReport}
            onMute={actions.onMute}
            onBlock={actions.onBlock}
            onModerate={actions.onModerate}
          />
        </View>
      )}
      footer={
        <View>
          {posts.length > 0 && query.isFetchingNextPage ? (
            <View style={{ marginTop: L.foot.top, alignItems: 'center' }}>
              <Loader kind="meet" delay={0} label={null} />
            </View>
          ) : null}
          {posts.length > 0 && query.isFetchNextPageError ? (
            <View style={{ marginTop: L.foot.top, alignItems: 'center' }}>
              <Btn
                sm
                variant="glassy"
                testID="venue-feed-older"
                label={tr.common.retry}
                onPress={() => void query.fetchNextPage()}
              />
            </View>
          ) : null}
          {query.isError && posts.length > 0 && !query.isFetchNextPageError ? (
            <View style={{ marginTop: L.foot.top }}>
              <Banner tone="warn" body={errorMessage(query.error)} />
            </View>
          ) : null}
          {actions.sheet}
          <ReactBarHost owner="feed" />
        </View>
      }
    />
  );
}
