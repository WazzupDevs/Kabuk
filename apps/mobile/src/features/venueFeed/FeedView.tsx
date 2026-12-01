import type { VenuePost } from '@shared/venueFeed.ts';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import { Btn, T } from '@/aura/kit';
import { Banner } from '@/components/Banner';
import { EmptyState } from '@/components/EmptyState';
import { useLoaderHold } from '@/components/Loader';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { useNow } from '@/lib/useNow';
import { VENUE_FEED_LOOK } from '@/theme/venueFeed';

import { useFeedHeld } from './FeedPill';
import { PostRow } from './PostRow';
import { useVenueFeed, useVenueFeedLive } from './queries';
import { ReactBarHost } from './ReactBar';
import { usePostActions } from './usePostActions';
import { WriteField } from './WriteField';

// Down this far the reader is no longer at the feed's top: new posts wait behind the pill.
const AT_TOP = 8;

// "Akış" on Mekan (yeni arayüz tuvali, MekanAkis, MekanAkisKaydir; docs/SPEC_V4.md §4.Y): the field
// to write in with its line ("Akışta herkes profiliyle yazar."), then the venue's posts newest
// first. Everyone writes with the profile, whatever the check-in's identity. The page is read
// again on the data-free `venue_post` broadcast (one read a second at most) and each time the view
// opens; the older posts come with "Daha eskiler". Loading, empty and error each have their own.
// New posts that come while the reader is down the page are held back (the list does not move):
// the pill over the page (FeedPill, drawn by the screen) counts them and a press shows them and
// goes to the top; at the top, or with one's own new post among them, they come in at once
// (ifade tuvali, AkisYeni 1).
export function FeedView({
  venueId,
  scrollY,
  onToTop,
}: {
  venueId: string;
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
  const L = VENUE_FEED_LOOK;
  const loading = useLoaderHold(query.isPending);

  const write = () => router.push({ pathname: '/venue-feed/compose', params: { venueId } });
  const open = (post: VenuePost) =>
    router.push({ pathname: '/venue-feed/[postId]', params: { postId: post.id, venueId } });

  return (
    <View>
      <WriteField
        testID="venue-feed-field"
        label={tr.venueFeed.fieldLabel}
        placeholder={tr.venueFeed.field}
        onPress={write}
      />
      <View style={{ marginTop: L.note.top, marginLeft: L.note.left }}>
        <T v="fine">{tr.venueFeed.note}</T>
      </View>
      {actions.note ? (
        <View style={{ marginTop: L.note.top }}>
          <Banner tone="info" body={actions.note} testID="venue-feed-note" />
        </View>
      ) : null}
      <View style={{ marginTop: L.listTop }}>
        {loading ? (
          <EmptyState kind="loading" body={tr.common.loading} />
        ) : query.isError && posts.length === 0 ? (
          <EmptyState
            kind="error"
            inPage
            body={errorMessage(query.error)}
            error={query.error}
            action={{ label: tr.common.retry, onPress: () => void query.refetch() }}
          />
        ) : posts.length === 0 ? (
          <EmptyState
            kind="empty"
            inPage
            riso="feed"
            title={tr.venueFeed.empty}
            body={tr.venueFeed.emptyNote}
          />
        ) : (
          posts.map((post, i) => (
            <PostRow
              key={post.id}
              post={post}
              now={now}
              first={i === 0}
              onOpen={open}
              onOpenQuote={actions.onOpenQuote}
              onProfile={actions.onProfile}
              onReact={actions.onReact}
              onHold={actions.onHold}
              onQuote={actions.onQuote}
              onDelete={actions.onDelete}
              onReport={actions.onReport}
              onMute={actions.onMute}
            />
          ))
        )}
        {posts.length > 0 && query.hasNextPage ? (
          <View style={{ marginTop: L.foot.top, alignItems: 'center' }}>
            {query.isFetchNextPageError ? (
              <Btn
                sm
                variant="glassy"
                label={tr.common.retry}
                loading={query.isFetchingNextPage}
                onPress={() => void query.fetchNextPage()}
              />
            ) : (
              <Btn
                sm
                variant="glassy"
                testID="venue-feed-older"
                label={tr.venueFeed.older}
                loading={query.isFetchingNextPage}
                onPress={() => void query.fetchNextPage()}
              />
            )}
          </View>
        ) : null}
        {query.isError && posts.length > 0 && !query.isFetchNextPageError ? (
          <View style={{ marginTop: L.foot.top }}>
            <Banner tone="warn" body={errorMessage(query.error)} />
          </View>
        ) : null}
      </View>
      {actions.sheet}
      <ReactBarHost owner="feed" />
    </View>
  );
}
