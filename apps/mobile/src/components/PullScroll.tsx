import { type ReactNode, useCallback, useEffect, useState } from 'react';
import {
  Animated as RNAnimated,
  Easing as RNEasing,
  type ScrollViewProps,
  StyleSheet,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  type AnimatedRef,
  Easing,
  runOnJS,
  scrollTo,
  type SharedValue,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { CachedSvg } from '@/components/CachedSvg';
import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { LOADER_MIN_VISIBLE_MS } from '@/theme/markMotion';
import { PULL, pullDrop, pullIndicator, pullOffset } from '@/theme/pullRefresh';
import { useTheme } from '@/theme/ThemeProvider';
import { PULL_KANKI, pullKankiXml } from '@/theme/waits';

type Props = Pick<
  ScrollViewProps,
  | 'contentContainerStyle'
  | 'keyboardShouldPersistTaps'
  | 'keyboardDismissMode'
  | 'onContentSizeChange'
> & {
  // Fetches the list again; the buddy bounces on its rope until it settles (and at least as long
  // as a loader stays, LOADER_MIN_VISIBLE_MS).
  onRefresh: () => Promise<unknown>;
  children: ReactNode;
  // The list's offset, for a part that pins once it reaches the top (Aktiviteler's tabs).
  scrollY?: SharedValue<number>;
  // How far down the indicator starts: under a top bar drawn over the list (Screen → PageTop).
  indicatorTop?: number;
  // What stays in place while the list is pulled (the page's title, its pinned search or tabs): it
  // scrolls with the list, but the pull moves only what is under it, and the indicator comes out
  // between the two (the owner's call, 13 Kasım; docs/denetim/pano-fark-2026-11.md → PF-40).
  head?: ReactNode;
  // Given the list's way to its top (a paged screen's page, PageScroll).
  topRef?: { current: (() => void) | null };
  // A long list drawn by its caller (Akış's rows, PageList) in place of the scroll view: it takes
  // these props (the pull's hold on it, the offset) and moves down as one with the pull.
  renderList?: (props: PullListProps) => ReactNode;
};

export type PullListProps = {
  ref: AnimatedRef<Animated.ScrollView>;
  // The list's own scroll, run with the pull: the list must be this gesture's direct child.
  native: ReturnType<typeof Gesture.Native>;
  onScroll: ReturnType<typeof useAnimatedScrollHandler>;
  scrollEventThrottle: number;
  overScrollMode: 'never';
};

const p = PULL;

// Where the list starts under a head that stays: the content's top padding, the head and the gap.
function listTop(flat: { paddingTop?: unknown; gap?: unknown }, headHeight: number): number {
  const n = (v: unknown) => (typeof v === 'number' ? v : 0);
  return n(flat.paddingTop) + headHeight + n(flat.gap);
}
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
// A pull starts once the finger has gone this far down (v46: `d > 6`), and fails this far up.
const START = 6;

// v46's pull to refresh (`.ptr-ind` over `.dbody`; theme/pullRefresh.ts): at the top of the list a
// finger pulled down takes the list with it and brings a buddy down on its rope (the owner's pick,
// 1 Aralık: tuval BekHepsi 2A, "İpte kanki"); at `lockAt` it is in place, and a release there
// refreshes: the list rests `restAt` down and the buddy bounces like a yoyo. Let go earlier and the
// list settles back. The list settles with
// v46's transition (none with reduce motion); the indicator follows the finger and goes at once,
// as in v46. Only the list view has it (v46: `vm === 'list'`).
// The list held at its top, on the UI thread. In a hook of its own: read where the gesture is
// built, the animated ref counted as a React ref read while rendering, and the compiler left the
// whole of PullScroll out (docs/perf/akicilik-denetimi.md → A-21).
function useHoldAtTop(scroller: AnimatedRef<Animated.ScrollView>) {
  return useCallback(() => {
    'worklet';
    scrollTo(scroller, 0, 0, false);
  }, [scroller]);
}

// The list's way to its top, for its page (PageScroll → `topRef`).
function useTopRef(
  scroller: AnimatedRef<Animated.ScrollView>,
  topRef: { current: (() => void) | null } | undefined,
) {
  useEffect(() => {
    if (!topRef) return undefined;
    topRef.current = () => scroller.current?.scrollTo({ y: 0, animated: true });
    return () => {
      topRef.current = null;
    };
  }, [scroller, topRef]);
}

export function PullScroll({
  onRefresh,
  children,
  contentContainerStyle,
  scrollY,
  indicatorTop = 0,
  head,
  topRef,
  renderList,
  ...scroll
}: Props) {
  const [headHeight, setHeadHeight] = useState(0);
  const reduce = useReduceMotion();
  const scroller = useAnimatedRef<Animated.ScrollView>();
  useTopRef(scroller, topRef);
  const atTop = useSharedValue(true);
  const pulling = useSharedValue(false);
  const busy = useSharedValue(false);
  // The finger's pull (the indicator) and the list's offset (which settles).
  const finger = useSharedValue(0);
  const list = useSharedValue(0);
  const from = useSharedValue(0);
  const [refreshing, setRefreshing] = useState(false);
  const still = reduce && p.settle.offWhenReduced;
  const flat = StyleSheet.flatten(contentContainerStyle) ?? {};
  const gaps = { gap: flat.gap, rowGap: flat.rowGap, columnGap: flat.columnGap };

  const settleTo = useCallback(
    (to: number) => {
      'worklet';
      list.set(
        still
          ? to
          : withTiming(to, { duration: p.settle.ms, easing: Easing.bezier(...p.settle.ease) }),
      );
    },
    [list, still],
  );

  const refresh = useCallback(() => {
    setRefreshing(true);
    void Promise.allSettled([onRefresh(), wait(LOADER_MIN_VISIBLE_MS)]).then(() =>
      setRefreshing(false),
    );
  }, [onRefresh]);

  useEffect(() => {
    if (refreshing) return;
    busy.set(false);
    finger.set(0);
    settleTo(0);
  }, [refreshing, busy, finger, settleTo]);

  const onScroll = useAnimatedScrollHandler((e) => {
    atTop.set(e.contentOffset.y <= 0);
    scrollY?.set(e.contentOffset.y);
  });

  const holdAtTop = useHoldAtTop(scroller);
  const native = Gesture.Native();
  const pan = Gesture.Pan()
    .activeOffsetY(START)
    .failOffsetY(-START)
    .simultaneousWithExternalGesture(native)
    .onStart((e) => {
      pulling.set(atTop.get() && !busy.get());
      // The pull is counted from where it was taken up: the way the finger had already gone was
      // put on the list in one frame (docs/denetim/pano-fark-2026-11.md → PF-43).
      from.set(e.translationY);
    })
    .onUpdate((e) => {
      if (!pulling.get()) return;
      const y = pullOffset(e.translationY - from.get(), p);
      finger.set(y);
      list.set(y);
      // The list does not scroll while it is pulled.
      if (y > 0) holdAtTop();
    })
    .onEnd(() => {
      if (!pulling.get()) return;
      if (finger.get() >= p.lockAt) {
        busy.set(true);
        finger.set(p.restAt);
        settleTo(p.restAt);
        runOnJS(refresh)();
      } else {
        finger.set(0);
        settleTo(0);
      }
    })
    .onFinalize(() => {
      // A pull that ends any other way leaves nothing behind either.
      if (pulling.get() && !busy.get()) {
        finger.set(0);
        settleTo(0);
      }
      pulling.set(false);
    });

  const listStyle = useAnimatedStyle(() => ({ transform: [{ translateY: list.get() }] }));
  const indicator = useAnimatedStyle(() => {
    const i = pullIndicator(finger.get(), p);
    // Only while it is pulled or refreshing: a pull's leftover kept its two capsules over the list
    // (docs/denetim/pano-fark-2026-11.md → PF-42).
    const shown = pulling.get() || busy.get();
    return { opacity: shown ? i.opacity : 0, transform: [{ translateY: i.y }] };
  });

  return (
    <View style={{ flex: 1 }}>
      <GestureDetector gesture={pan}>
        <View style={{ flex: 1 }} collapsable={false}>
          {renderList ? (
            <Animated.View style={[{ flex: 1 }, listStyle]}>
              {renderList({
                ref: scroller,
                native,
                onScroll,
                scrollEventThrottle: 16,
                overScrollMode: 'never',
              })}
            </Animated.View>
          ) : (
            <GestureDetector gesture={native}>
              <Animated.ScrollView
                showsHorizontalScrollIndicator={false}
                ref={scroller}
                onScroll={onScroll}
                scrollEventThrottle={16}
                // v46's list does not stretch at its ends; the pull is the only overscroll.
                overScrollMode="never"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={contentContainerStyle}
                {...scroll}
              >
                {/* The list moves as one view; the screen's gaps are between its children, so they
                  go on it (the content's own gap would sit around this one view only). */}
                {head ? (
                  <View
                    // Over the list: a pinned field in it is drawn above what scrolls under it.
                    style={[gaps, { zIndex: 1 }]}
                    onLayout={(e) => setHeadHeight(e.nativeEvent.layout.height)}
                  >
                    {head}
                  </View>
                ) : null}
                {/* It takes the room left under the head: a part that fills the screen (an empty or
                  loading state, Screen → fills) centres in it rather than collapsing at the top. */}
                <Animated.View style={[gaps, { flexGrow: 1 }, listStyle]}>{children}</Animated.View>
              </Animated.ScrollView>
            </GestureDetector>
          )}
        </View>
      </GestureDetector>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: head ? listTop(flat, headHeight) : indicatorTop,
          left: 0,
          right: 0,
          bottom: 0,
          // The rope ends at the list's top edge: it never runs over the head (a chip, a field).
          overflow: 'hidden',
        }}
      >
        <Animated.View style={[{ alignItems: 'center' }, indicator]}>
          <PullKanki finger={finger} busy={busy} refreshing={refreshing} />
        </Animated.View>
      </View>
    </View>
  );
}

// The indicator (tuval BekHepsi 2A): a buddy on a rope, `drop` up at no pull and coming down as
// the finger pulls (on the UI thread), in place at the lock; while the list refreshes it bounces
// like a yoyo on the native driver (loopGuard), still with reduce motion.
function PullKanki({
  finger,
  busy,
  refreshing,
}: {
  finger: SharedValue<number>;
  busy: SharedValue<boolean>;
  refreshing: boolean;
}) {
  const { scheme } = useTheme();
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const [bounce] = useState(() => new RNAnimated.Value(0));
  const k = PULL_KANKI.height / PULL_KANKI.restHeight;
  const v = PULL_KANKI.viewBox;
  useEffect(() => {
    bounce.setValue(0);
    if (!refreshing || reduce || !active) return undefined;
    const ease = RNEasing.inOut(RNEasing.quad);
    const half = (to: number) =>
      RNAnimated.timing(bounce, {
        toValue: to,
        duration: PULL_KANKI.bounceMs,
        easing: ease,
        useNativeDriver: true,
      });
    const loop = RNAnimated.loop(RNAnimated.sequence([half(1), half(-1)]));
    loop.start();
    return () => loop.stop();
  }, [bounce, refreshing, reduce, active]);
  const down = useAnimatedStyle(() => ({
    transform: [{ translateY: pullDrop(busy.get() ? p.lockAt : finger.get(), p) }],
  }));
  return (
    <View style={{ width: v.w * k, height: p.size }}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: 0,
            // The buddy's own part of the drawing stands in the indicator's box; the rope goes up
            // out of it.
            top: (v.y - PULL_KANKI.restTop) * k + (p.size - PULL_KANKI.height),
            width: v.w * k,
            height: v.h * k,
          },
          down,
        ]}
      >
        <RNAnimated.View
          style={{
            transform: [
              {
                translateY: bounce.interpolate({
                  inputRange: [-1, 0, 1],
                  outputRange: [PULL_KANKI.down, 0, PULL_KANKI.up],
                }),
              },
            ],
          }}
        >
          <CachedSvg xml={pullKankiXml(scheme)} width={v.w * k} height={v.h * k} />
        </RNAnimated.View>
      </Animated.View>
    </View>
  );
}
