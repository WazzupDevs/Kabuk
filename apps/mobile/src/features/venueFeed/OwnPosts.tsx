import type { OwnVenuePost, VenuePost } from '@shared/venueFeed.ts';
import { View } from 'react-native';

import { Btn } from '@/aura/kit';
import { EmptyState } from '@/components/EmptyState';
import { useLoaderHold } from '@/components/Loader';
import { tr } from '@/i18n/tr';
import { confirm } from '@/lib/overlayStore';
import { useNow } from '@/lib/useNow';
import { VENUE_FEED_LOOK } from '@/theme/venueFeed';

import { PostRow } from './PostRow';
import { useFeedDelete, useOwnVenuePosts } from './queries';

// The own profile's Gönderiler (docs/SPEC_V4.md §4.Y; the owner's call, 21 Kasım): the person's own
// feed posts, newest first, drawn as the feed draws them (the owner's call, 6 Aralık): the face, the
// name, the venue and the age, the words, the reaction, reply and quote counts and the top faces;
// the counts only shown, the ⋮ only "Sil". Only the author sees this page (rule 4: the venue goes
// to nobody else); a post goes from here when it goes from the feed.
export function OwnPosts({ name, photoUrl }: { name: string | null; photoUrl: string | null }) {
  const { query, posts } = useOwnVenuePosts(true);
  const remove = useFeedDelete(noop);
  // "Sil", asked first as in the feed (a thrown error leaves the dialog open).
  const onDelete = (post: VenuePost) =>
    confirm({
      title: tr.venueFeed.deleteTitle,
      note: tr.venueFeed.deleteBody,
      icon: 'trash',
      tone: 'danger',
      confirmLabel: tr.venueFeed.deleteConfirm,
      confirmIcon: 'trash',
      cancelLabel: tr.common.cancel,
      testID: 'venue-feed-delete-confirm',
      onConfirm: async () => {
        await remove.mutateAsync(post.id);
      },
    });
  const now = useNow(60_000);
  const loading = useLoaderHold(query.isPending);
  if (loading) return <EmptyState kind="loading" body={tr.common.loading} compact />;
  if (query.isError && posts.length === 0)
    return (
      // The error's scene at the size of the other pictures in a panel (owner, 21 Kasım: the
      // page-size picture stood out here).
      <EmptyState
        kind="error"
        title={tr.connection.errorTitle}
        body={tr.venueFeed.mineError}
        error={query.error}
        compact
        action={{
          label: tr.common.retry,
          onPress: () => void query.refetch(),
          loading: query.isRefetching,
        }}
      />
    );
  if (posts.length === 0)
    return (
      <EmptyState
        kind="empty"
        riso="ownPosts"
        title={tr.venueFeed.mineEmpty}
        body={tr.venueFeed.mineEmptyNote}
        compact
      />
    );
  return (
    // As the feed: the posts 16 from the screen's sides, one under the other between hairlines.
    <View style={{ marginHorizontal: VENUE_FEED_LOOK.sidePull }} testID="profile-posts">
      {posts.map((p, i) => (
        <PostRow
          key={p.id}
          post={asFeedPost(p, name, photoUrl)}
          now={now}
          first={i === 0}
          place={p.venueName}
          still
          onReact={noop}
          onHold={noop}
          onDelete={onDelete}
          onReport={noop}
          onMute={noop}
        />
      ))}
      {query.hasNextPage ? (
        <View style={{ alignItems: 'center', marginTop: VENUE_FEED_LOOK.foot.top }}>
          <Btn
            sm
            variant="glassy"
            label={tr.venueFeed.older}
            loading={query.isFetchingNextPage}
            onPress={() => void query.fetchNextPage()}
          />
        </View>
      ) : null}
    </View>
  );
}

function noop() {}

// The own post as the feed's row reads it: the author's own name and photo, "sen"; no reply
// preview, no quote card (Gönderiler counts them only).
function asFeedPost(post: OwnVenuePost, name: string | null, photoUrl: string | null): VenuePost {
  return {
    id: post.id,
    displayName: name,
    photoUrl,
    body: post.body,
    createdAt: post.createdAt,
    fromMe: true,
    likes: post.likes,
    liked: post.reaction !== null,
    // A server from before these fields (6 Aralık) sends none of them: they read as none.
    reaction: post.reaction ?? null,
    topReactions: post.topReactions ?? (post.likes > 0 ? ['like'] : []),
    replies: post.replies,
    quotes: post.quotes ?? 0,
    lastReply: null,
    quote: null,
    answer: null,
  };
}
