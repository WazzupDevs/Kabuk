import { type ReactElement, type RefObject, useRef } from 'react';
import type { FlatList, ListRenderItem } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';

import { PullScroll } from '@/components/PullScroll';

import { useScreenContent } from '@/components/Screen';
import { usePageTop, usePageY } from '@/motion/TabPager';

// A long page of a paged screen (TabPager) whose rows are drawn only near the screen (Mekan's
// Akış; posts stay, so the list grows: the owner's ask, 2 Aralık, X's way): a list with the
// screen's padding, its head over the rows and its foot under them. Its offset is the screen's
// while it shows; `onEndReached` asks for older rows as the reader nears the end.
export function PageList<T extends { id: string }>({
  page,
  data,
  renderItem,
  header,
  footer,
  empty,
  onEndReached,
  onRefresh,
  indicatorTop,
  onDragStart,
  listRef,
}: {
  page: number;
  data: readonly T[];
  renderItem: ListRenderItem<T>;
  header?: ReactElement;
  footer?: ReactElement;
  // Drawn in place of the rows when there are none (loading, empty, error).
  empty?: ReactElement;
  onEndReached?: () => void;
  // Pulled down at its top it fetches again, with the app's own pull (PullScroll; the owner's ask,
  // 2 Aralık: Akış had none).
  onRefresh: () => Promise<unknown>;
  // Where the pull's buddy comes down from: under what is pinned over the page's top.
  indicatorTop?: number;
  // The reader starts to scroll (an open bar over the page closes).
  onDragStart?: () => void;
  listRef?: RefObject<FlatList<T> | null>;
}) {
  const y = usePageY(page);
  const own = useRef<FlatList<T>>(null);
  const ref = listRef ?? own;
  usePageTop(page, () => ref.current?.scrollToOffset({ offset: 0, animated: true }));
  const content = useScreenContent();
  return (
    <PullScroll
      onRefresh={onRefresh}
      scrollY={y}
      indicatorTop={indicatorTop}
      renderList={(pull) => (
        <GestureDetector gesture={pull.native}>
          <Animated.FlatList
            ref={(node: FlatList<T> | null) => {
              // The pull holds the list through its own handle; the page moves it to its top.
              pull.ref(node as unknown as Animated.ScrollView | null);
              ref.current = node;
            }}
            onScroll={pull.onScroll}
            onScrollBeginDrag={onDragStart}
            scrollEventThrottle={pull.scrollEventThrottle}
            overScrollMode={pull.overScrollMode}
            data={data}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            ListHeaderComponent={header}
            ListFooterComponent={footer}
            ListEmptyComponent={empty}
            onEndReached={onEndReached}
            onEndReachedThreshold={END_SCREENS}
            contentContainerStyle={content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
            // The rows near the screen only: a few screens' worth drawn, the rest added as it comes.
            initialNumToRender={FIRST_ROWS}
            maxToRenderPerBatch={BATCH_ROWS}
            windowSize={WINDOW_SCREENS}
            removeClippedSubviews
          />
        </GestureDetector>
      )}
    >
      {null}
    </PullScroll>
  );
}

const END_SCREENS = 1.5;
const FIRST_ROWS = 8;
const BATCH_ROWS = 6;
const WINDOW_SCREENS = 7;
