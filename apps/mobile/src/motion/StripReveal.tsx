import { type ReactNode, useEffect } from 'react';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useReduceMotion } from '@/lib/useReduceMotion';

import { StripOnly } from './CollapsingCard';
import { useScrollPast } from './ScrollScreen';

// Mekan's strips under the pinned switch (the owner's call, 27 Kasım: no folding): the page's
// cards scroll away as any content does; once the page has scrolled past `from` (the cards gone
// under the stack) their strips slide down from under the switch and fade in, and back up as the
// page comes back. A time motion, not one tied to the finger: big card and strip are never both
// half drawn. Touches reach the strips only while they show. Still with reduce motion.
const SHOW_MS = 220;
const LIFT = 14;

export function StripReveal({ from, children }: { from: number; children: ReactNode }) {
  const past = useScrollPast(from);
  const reduce = useReduceMotion();
  const shown = useSharedValue(0);
  useEffect(() => {
    const to = past ? 1 : 0;
    shown.set(
      reduce ? to : withTiming(to, { duration: SHOW_MS, easing: Easing.out(Easing.cubic) }),
    );
  }, [past, reduce, shown]);
  const style = useAnimatedStyle(() => ({
    opacity: shown.get(),
    transform: [{ translateY: -LIFT * (1 - shown.get()) }],
  }));
  return (
    <Animated.View
      style={style}
      pointerEvents={past ? 'box-none' : 'none'}
      accessibilityElementsHidden={!past}
      importantForAccessibility={past ? 'auto' : 'no-hide-descendants'}
    >
      <StripOnly.Provider value>{children}</StripOnly.Provider>
    </Animated.View>
  );
}
