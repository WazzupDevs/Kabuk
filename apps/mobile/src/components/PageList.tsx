import { FlashList, type FlashListRef, type ListRenderItem } from '@shopify/flash-list';
import {
  createContext,
  type ReactElement,
  type Ref,
  type RefObject,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollView as RNScrollView,
  type ScrollViewProps,
  useWindowDimensions,
} from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedScrollHandler,
  useComposedEventHandler,
} from 'react-native-reanimated';

import { type PullListProps, PullScroll } from '@/components/PullScroll';

import { useScreenContent } from '@/components/Screen';
import { usePageTop, usePageY } from '@/motion/TabPager';

// The pull's hold on the list (PullScroll), read by the list's scroll view: FlashList takes one
// scroll view function for its life and mounts a new one, with every row, when it changes.
const PullContext = createContext<PullListProps | null>(null);

// The list's scroll view: the pull's own (its gesture, its hold, its offset on the UI thread), and
// each scroll handed on to the list as well, which draws the rows near the screen from it.
function PullScroller({ ref, onScroll, ...props }: ScrollViewProps & { ref?: Ref<RNScrollView> }) {
  const pull = useContext(PullContext);
  const listScroll = useRef(onScroll);
  useEffect(() => {
    listScroll.current = onScroll;
  });
  const [toList] = useState(
    () => (y: number, width: number, height: number, contentHeight: number) => {
      const nativeEvent = {
        contentOffset: { x: 0, y },
        layoutMeasurement: { width, height },
        contentSize: { width, height: contentHeight },
      };
      listScroll.current?.({ nativeEvent } as unknown as NativeSyntheticEvent<NativeScrollEvent>);
    },
  );
  const forward = useAnimatedScrollHandler({
    onScroll: (e) => {
      runOnJS(toList)(
        e.contentOffset.y,
        e.layoutMeasurement.width,
        e.layoutMeasurement.height,
        e.contentSize.height,
      );
    },
  });
  const handler = useComposedEventHandler([pull?.onScroll ?? null, forward]);
  // FlashList's ref and the pull's, on the one scroll view.
  const refs = useRef({ list: ref, pull: pull?.ref });
  useEffect(() => {
    refs.current = { list: ref, pull: pull?.ref };
  });
  const [bothRefs] = useState(() => (node: Animated.ScrollView | null) => {
    const { list, pull: held } = refs.current;
    held?.(node);
    if (typeof list === 'function') list(node as unknown as RNScrollView | null);
    else if (list)
      (list as RefObject<RNScrollView | null>).current = node as unknown as RNScrollView;
  });
  const view = (
    <Animated.ScrollView
      {...props}
      ref={bothRefs}
      showsVerticalScrollIndicator={false}
      showsHorizontalScrollIndicator={false}
      onScroll={handler}
      scrollEventThrottle={pull?.scrollEventThrottle ?? props.scrollEventThrottle}
      overScrollMode={pull?.overScrollMode ?? props.overScrollMode}
    />
  );
  return pull ? <GestureDetector gesture={pull.native}>{view}</GestureDetector> : view;
}
const renderPullScroller = (props: ScrollViewProps) => <PullScroller {...props} />;

// A long page of a paged screen (TabPager) whose rows are drawn only near the screen (Mekan's
// Akış; posts stay, so the list grows: the owner's ask, 2 Aralık, X's way): a list with the
// screen's padding, its head over the rows and its foot under them. Its offset is the screen's
// while it shows; `onEndReached` asks for older rows as the reader nears the end. FlashList: a row
// leaving the screen hands its cell to one coming in, nothing is measured twice (5 Aralık).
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
  listRef?: RefObject<FlashListRef<T> | null>;
}) {
  const y = usePageY(page);
  const own = useRef<FlashListRef<T>>(null);
  const ref = listRef ?? own;
  usePageTop(page, () => ref.current?.scrollToOffset({ offset: 0, animated: true }));
  const content = useScreenContent();
  const drawAhead = useWindowDimensions().height;
  return (
    <PullScroll
      onRefresh={onRefresh}
      scrollY={y}
      indicatorTop={indicatorTop}
      renderList={(pull) => (
        <PullContext.Provider value={pull}>
          <FlashList
            ref={ref}
            renderScrollComponent={renderPullScroller}
            onScrollBeginDrag={onDragStart}
            data={data}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            ListHeaderComponent={header}
            ListFooterComponent={footer}
            ListEmptyComponent={empty}
            onEndReached={onEndReached}
            onEndReachedThreshold={END_SCREENS}
            contentContainerStyle={content ?? undefined}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
            // A screen above and below the one shown is ready: a fling reaches drawn rows.
            drawDistance={drawAhead}
            // As before: a post that comes in at the top shows there (the feed's own pill and its
            // way to the top take the reader to it), the rows under it move down.
            maintainVisibleContentPosition={MVCP_OFF}
          />
        </PullContext.Provider>
      )}
    >
      {null}
    </PullScroll>
  );
}

const END_SCREENS = 1.5;
const MVCP_OFF = { disabled: true } as const;
