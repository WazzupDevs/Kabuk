import { Children, createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useReduceMotion } from '@/lib/useReduceMotion';

import { useScreenScroll } from './ScrollScreen';

export type PagerLook = {
  // The finger's run sideways before the swipe takes over (a scroll up or down keeps the page).
  start: number;
  failY: number;
  // Let go past this share of the page, or flicked past `flick` px/s: the next page.
  turnShare: number;
  flick: number;
  // A page settling into place.
  settleMs: number;
  // Past the first or the last page the row follows the finger this much.
  edge: number;
};

type Pager = { active: SharedValue<number>; tops: Map<number, () => void> };
const PagerContext = createContext<Pager | null>(null);

// Views side by side (Mekan's Masalar and Akış, Keşfet's Mekan and Semt, Aktiviteler's and
// Mesajlar's tabs; the owner's call, 2 Aralık, X's way): every page is drawn in a row, each with its
// own scroll (PageScroll), and the row follows the finger, so the next page comes in from the side
// as it is pulled, nothing drawn on the way and nothing jumping. Each page keeps its own place.
// Only a sideways run takes the swipe; a scroll up or down stays the page's. A press on the
// switch moves the row the same way. With reduce motion the row goes there at once.
export function TabPager({
  index,
  onChange,
  look,
  control,
  children,
}: {
  index: number;
  onChange: (next: number) => void;
  look: PagerLook;
  // The screen's hold on the row (usePagerControl): where it stands (0 the first page, 1 the
  // second, between while it moves), shared with the switch's words (TabWord) so they follow the
  // finger too, and each page's way to its top.
  control?: PagerControl;
  children: ReactNode;
}) {
  const pages = Children.toArray(children);
  const count = pages.length;
  const reduce = useReduceMotion();
  const [width, setWidth] = useState(0);
  const own = useSharedValue(index);
  const at = control?.position ?? own;
  const [ownTops] = useState(() => new Map<number, () => void>());
  const tops = control?.tops ?? ownTops;
  const active = useSharedValue(index);
  const from = useSharedValue(index);
  const settle = { duration: look.settleMs, easing: Easing.out(Easing.cubic) };
  useEffect(() => {
    active.set(index);
    at.set(reduce ? index : withTiming(index, settle));
    // `settle` is made from `look`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, reduce, look, at, active]);

  const pan = Gesture.Pan()
    .activeOffsetX([-look.start, look.start])
    .failOffsetY([-look.failY, look.failY])
    .onBegin(() => {
      from.set(at.get());
    })
    .onUpdate((e) => {
      if (width <= 0) return;
      let p = from.get() - e.translationX / width;
      if (p < 0) p *= look.edge;
      if (p > count - 1) p = count - 1 + (p - (count - 1)) * look.edge;
      at.set(p);
    })
    .onEnd((e) => {
      if (width <= 0) return;
      const moved = -e.translationX / width;
      const base = Math.round(from.get());
      const next =
        moved > look.turnShare || e.velocityX < -look.flick
          ? base + 1
          : moved < -look.turnShare || e.velocityX > look.flick
            ? base - 1
            : base;
      const target = Math.max(0, Math.min(count - 1, next));
      at.set(withTiming(target, settle));
      if (target !== index) {
        active.set(target);
        runOnJS(onChange)(target);
      }
    })
    .onFinalize((_e, done) => {
      if (!done) at.set(withTiming(Math.round(at.get()), settle));
    });

  const row = useAnimatedStyle(() => ({
    transform: [{ translateX: -at.get() * width }],
  }));

  return (
    <PagerContext.Provider value={{ active, tops }}>
      <GestureDetector gesture={pan}>
        <View
          collapsable={false}
          style={{ flex: 1, overflow: 'hidden' }}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        >
          {width > 0 ? (
            <Animated.View style={[{ flex: 1, flexDirection: 'row', width: width * count }, row]}>
              {pages.map((page, i) => (
                <View key={i} style={{ width, flex: 0, height: '100%' }}>
                  {page}
                </View>
              ))}
            </Animated.View>
          ) : null}
        </View>
      </GestureDetector>
    </PagerContext.Provider>
  );
}

// A page's own offset; while the page is the shown one it is the screen's too (the tab bar, the
// sticky field and the top read the screen's).
export function usePageY(page: number): SharedValue<number> {
  const pager = useContext(PagerContext);
  const scroll = useScreenScroll();
  const y = useSharedValue(0);
  useAnimatedReaction(
    () => (pager && pager.active.get() === page ? y.get() : null),
    (now) => {
      if (now !== null && scroll) scroll.y.set(now);
    },
    [pager, scroll, page],
  );
  return y;
}

// Whether `page` is the shown one (a page's parts that read the screen's offset draw only there).
export function usePagerActive(): SharedValue<number> | null {
  return useContext(PagerContext)?.active ?? null;
}

export type PagerControl = {
  position: SharedValue<number>;
  tops: Map<number, () => void>;
  // The page goes to its top (a press on its shown word, on its tab; X's way, 2 Aralık).
  toTop: (page: number) => void;
};

// The screen's hold on its pages (TabPager → `control`).
export function usePagerControl(index: number): PagerControl {
  const position = useSharedValue(index);
  const [tops] = useState(() => new Map<number, () => void>());
  return { position, tops, toTop: (page) => tops.get(page)?.() };
}

// A page tells its pager how it goes to its top.
export function usePageTop(page: number, toTop: () => void): void {
  const pager = useContext(PagerContext);
  useEffect(() => {
    if (!pager) return undefined;
    pager.tops.set(page, toTop);
    return () => {
      pager.tops.delete(page);
    };
  }, [pager, page, toTop]);
}

// A switch's word that brightens as its page comes in (X's way, 2 Aralık): full at its page, `quiet`
// a page away, in step with the row under the finger.
export function TabWord({
  position,
  index,
  quiet,
  children,
}: {
  position: SharedValue<number>;
  index: number;
  quiet: number;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const away = Math.min(1, Math.abs(position.get() - index));
    return { opacity: 1 - (1 - quiet) * away };
  });
  return <Animated.View style={style}>{children}</Animated.View>;
}

// A switch's line under the shown word, running between the words with the finger (Mekan · Masalar
// / Akış anahtarı, A): `xs` and `ws` are the words' places on their row.
export function TabLine({
  position,
  index,
  ready,
  xs,
  ws,
  height,
  color,
  bottom,
}: {
  position?: SharedValue<number>;
  index: number;
  ready: boolean;
  xs: number[];
  ws: number[];
  height: number;
  color: string;
  bottom: number;
}) {
  const steps = xs.map((_x, i) => i);
  const bar = useAnimatedStyle(() => {
    const at = position ? position.get() : index;
    if (!ready || steps.length < 2) return { left: xs[index] ?? 0, width: ws[index] ?? 0 };
    return {
      left: interpolate(at, steps, xs, Extrapolation.CLAMP),
      width: interpolate(at, steps, ws, Extrapolation.CLAMP),
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: 'absolute', bottom, height, borderRadius: height / 2, backgroundColor: color },
        bar,
      ]}
    />
  );
}
