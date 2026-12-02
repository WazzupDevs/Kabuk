import { type ReactNode, type RefObject, useRef } from 'react';
import type { ScrollView, ViewStyle } from 'react-native';
import Animated, { useAnimatedScrollHandler } from 'react-native-reanimated';

import { PullScroll } from '@/components/PullScroll';
import { useScreenContent } from '@/components/Screen';
import { usePageTop, usePageY } from '@/motion/TabPager';

// One page of a paged screen (TabPager): its own scroll with the screen's padding (Screen →
// `paged`), pulled to refresh when `onRefresh` is given. Its offset is the screen's while it shows.
export function PageScroll({
  page,
  onRefresh,
  head,
  style,
  onContentSizeChange,
  scrollRef,
  children,
}: {
  page: number;
  onRefresh?: () => Promise<unknown>;
  // What stays while the list is pulled (PullScroll → `head`).
  head?: ReactNode;
  // Over the screen's padding (a page's own top).
  style?: ViewStyle;
  onContentSizeChange?: (width: number, height: number) => void;
  // The page's scroll view, for a screen that moves it (no pull to refresh then).
  scrollRef?: RefObject<ScrollView | null>;
  children: ReactNode;
}) {
  const y = usePageY(page);
  const own = useRef<ScrollView>(null);
  const ref = scrollRef ?? own;
  const pullTop = useRef<(() => void) | null>(null);
  usePageTop(page, () =>
    onRefresh ? pullTop.current?.() : ref.current?.scrollTo({ y: 0, animated: true }),
  );
  const content = [useScreenContent(), style];
  const onScroll = useAnimatedScrollHandler((e) => {
    y.set(e.contentOffset.y);
  });
  if (onRefresh) {
    return (
      <PullScroll
        onRefresh={onRefresh}
        scrollY={y}
        topRef={pullTop}
        head={head}
        contentContainerStyle={content}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={onContentSizeChange}
      >
        {children}
      </PullScroll>
    );
  }
  return (
    <Animated.ScrollView
      ref={ref}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={16}
      contentContainerStyle={content}
      keyboardShouldPersistTaps="handled"
      onContentSizeChange={onContentSizeChange}
    >
      {head}
      {children}
    </Animated.ScrollView>
  );
}
