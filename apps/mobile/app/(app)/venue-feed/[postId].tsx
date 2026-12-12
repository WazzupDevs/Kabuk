import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import { type ScrollView, View } from 'react-native';

import { Btn, T, useKit } from '@/aura/kit';
import { Banner } from '@/components/Banner';
import { EmptyState } from '@/components/EmptyState';
import { FeedLine } from '@/components/FeedArt';
import { useLoaderHold } from '@/components/Loader';
import { useActiveTable } from '@/features/checkin/useActiveTable';
import { clearPushGroup, setVisibleGroup } from '@/features/push/skallPush';
import { SettingsPage } from '@/features/settings/SettingsParts';
import { PostRow } from '@/features/venueFeed/PostRow';
import { useVenueFeed, useVenueFeedLive, useVenueFeedReplies } from '@/features/venueFeed/queries';
import { useAnswerTarget } from '@/features/venueFeed/answerTarget';
import { ReactBarHost } from '@/features/venueFeed/ReactBar';
import { ReplyBar, type ReplyInput } from '@/features/venueFeed/ReplyBar';
import { usePostActions } from '@/features/venueFeed/usePostActions';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { useNow } from '@/lib/useNow';
import { KIT } from '@/theme/auraKit';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACING } from '@/theme/tokens';
import { VENUE_FEED_COLORS, VENUE_FEED_LOOK } from '@/theme/venueFeed';

// A post and its replies (docs/SPEC_V4.md §4.Y; ifade tuvali, AkisYanit, 2 Aralık). The bar names
// whose post it is ("Fırat'ın gönderisi"). The post on top, larger, with its time in words and the
// venue; under the hairline "N yanıt · eskiden yeniye" and the replies oldest first, joined by a
// line ("Daha eskiler" over them, a page at a time); with none, a card asks for the first one. The
// field stays at the foot over the keyboard and is written in place; a sent reply comes in at the
// end and the page goes there. One level: a reply has no replies of its own. The list is read again
// on the venue's `venue_post` broadcast like the feed.
export default function VenueFeedRepliesScreen() {
  // `at`: the post's time when it was opened from a quote (it may be older than the feed's pages).
  const { postId, venueId, at } = useLocalSearchParams<{
    postId: string;
    venueId: string;
    at?: string;
  }>();
  const feed = useVenueFeed(venueId);
  const replies = useVenueFeedReplies(postId);
  useVenueFeedLive(venueId, postId);
  const now = useNow(30_000);
  const actions = usePostActions('replies', venueId);
  const table = useActiveTable();
  const { c, scheme, tags } = useKit();
  const { shape } = useTheme();
  const L = VENUE_FEED_LOOK;
  const R = L.thread;
  const scroll = useRef<ScrollView>(null);
  const input = useRef<ReplyInput>(null);
  const parent = feed.posts.find((p) => p.id === postId);
  // Posts stay (§4.Y), so a quoted one can be older than the pages read: the feed is read on, page
  // by page, until the post is there or the pages are past its time; only then is it gone (the
  // owner's report, 2 Aralık: an old quoted post opened as "Bu gönderi artık yok.").
  const oldest = feed.posts.at(-1)?.createdAt;
  const before = at !== undefined && oldest !== undefined && Date.parse(oldest) < Date.parse(at);
  const chase = !parent && !feed.query.isPending && feed.query.hasNextPage && !before;
  const { fetchNextPage, isFetchingNextPage, isError: feedError } = feed.query;
  useEffect(() => {
    if (chase && !isFetchingNextPage && !feedError) void fetchNextPage();
  }, [chase, isFetchingNextPage, feedError, fetchNextPage]);
  const loading = useLoaderHold(
    feed.query.isPending || replies.query.isPending || (chase && !feedError),
  );
  const gone = !feed.query.isPending && !feedError && !parent && !chase;
  // A reply being answered is this page's only: let go when the page closes.
  useEffect(() => () => useAnswerTarget.getState().set(null), []);
  // On screen, the post's reply and reaction cards leave the shade; new replies draw none (§4.AB).
  useEffect(() => {
    setVisibleGroup(`feed:${postId}`);
    clearPushGroup(`reaction:${postId}`);
    return () => setVisibleGroup(null);
  }, [postId]);
  // The server pages newest first; the page reads oldest first.
  const thread = [...replies.posts].reverse();
  const name = parent?.displayName ?? tr.venueFeed.someone;

  return (
    <SettingsPage
      list
      scrollRef={scroll}
      title={parent ? tr.venueFeed.repliesTitleOf(name) : tr.venueFeed.repliesTitle}
      footer={
        parent ? (
          // The message bar draws its own sides and foot: it stands on the screen's edges.
          <View style={{ marginHorizontal: -shape.screenPadding, marginBottom: -SPACING[3] }}>
            <ReplyBar
              venueId={venueId}
              postId={postId}
              name={name}
              inputRef={input}
              onSent={() => scroll.current?.scrollToEnd({ animated: true })}
            />
          </View>
        ) : undefined
      }
    >
      {loading ? (
        <EmptyState kind="loading" body={tr.common.loading} />
      ) : gone ? (
        <EmptyState inPage body={tr.venueFeed.repliesGone} />
      ) : !parent ? (
        <EmptyState
          kind="error"
          inPage
          body={errorMessage(feed.query.error)}
          error={feed.query.error}
          action={{ label: tr.common.retry, onPress: () => void feed.query.refetch() }}
        />
      ) : (
        <View>
          <PostRow
            post={parent}
            now={now}
            first
            thread="lead"
            place={table.data?.venue?.name}
            onReply={() => input.current?.focus()}
            onProfile={actions.onProfile}
            onReact={actions.onReact}
            onHold={actions.onHold}
            onQuote={actions.onQuote}
            onOpenQuote={actions.onOpenQuote}
            onDelete={actions.onDelete}
            onReport={actions.onReport}
            onMute={actions.onMute}
            onBlock={actions.onBlock}
            onModerate={actions.onModerate}
          />
          <View style={{ height: KIT.size.hair, backgroundColor: c.hair }} />
          {actions.note ? (
            <View style={{ marginTop: L.note.top }}>
              <Banner tone="info" body={actions.note} testID="venue-feed-note" />
            </View>
          ) : null}
          {replies.query.isError && replies.posts.length === 0 ? (
            <EmptyState
              kind="error"
              inPage
              body={errorMessage(replies.query.error)}
              error={replies.query.error}
              action={{ label: tr.common.retry, onPress: () => void replies.query.refetch() }}
            />
          ) : thread.length === 0 ? (
            <View
              testID="venue-feed-replies-empty"
              style={{
                marginTop: R.empty.top,
                paddingVertical: R.empty.padY,
                paddingHorizontal: R.empty.padX,
                borderRadius: R.empty.radius,
                backgroundColor: VENUE_FEED_COLORS[scheme].emptyBg,
                alignItems: 'center',
              }}
            >
              <View
                style={{
                  width: R.empty.round,
                  height: R.empty.round,
                  borderRadius: R.empty.round / 2,
                  backgroundColor: tags.green.bg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <FeedLine name="reply" color={tags.green.fg} size={R.empty.icon} />
              </View>
              <T v="emptyTitle" ink center style={{ marginTop: R.empty.titleTop }}>
                {tr.venueFeed.repliesEmpty}
              </T>
              <T v="emptyNote" center style={{ marginTop: R.empty.noteTop }}>
                {tr.venueFeed.repliesEmptyNote}
              </T>
            </View>
          ) : (
            <>
              <T v="fine" strong style={{ marginTop: R.head.top, marginBottom: R.head.bottom }}>
                {tr.venueFeed.repliesHead(parent.replies)}
              </T>
              {replies.query.hasNextPage ? (
                <View style={{ marginTop: L.foot.top, alignItems: 'center' }}>
                  <Btn
                    sm
                    variant="glassy"
                    testID="venue-feed-older"
                    label={
                      replies.query.isFetchNextPageError ? tr.common.retry : tr.venueFeed.older
                    }
                    loading={replies.query.isFetchingNextPage}
                    onPress={() => void replies.query.fetchNextPage()}
                  />
                </View>
              ) : null}
              {thread.map((post, i) => (
                <PostRow
                  key={post.id}
                  reply
                  thread="reply"
                  lineBelow={i < thread.length - 1}
                  post={post}
                  now={now}
                  first={i === 0}
                  onProfile={actions.onProfile}
                  onReact={actions.onReact}
                  onHold={actions.onHold}
                  onDelete={actions.onDelete}
                  onReport={actions.onReport}
                  onMute={actions.onMute}
                  onBlock={actions.onBlock}
                  onModerate={actions.onModerate}
                  onAnswer={(target) => {
                    useAnswerTarget.getState().set({
                      id: target.id,
                      name: target.displayName ?? tr.venueFeed.someone,
                      text: target.body,
                    });
                    input.current?.focus();
                  }}
                />
              ))}
            </>
          )}
        </View>
      )}
      {actions.sheet}
      <ReactBarHost owner="replies" />
    </SettingsPage>
  );
}
