import { useEffect, useState } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';

import { useReduceMotion } from '@/lib/useReduceMotion';
import { SKELETON, WAIT_COLORS } from '@/theme/waits';

import { useLoopActive } from './Loader';

// A blank where something comes (the owner's pick, 1 Aralık; tuval BekHepsi 6C, "Renkli kapsül
// kalıp"): capsule-shaped, in one of the mark's colours (`tone` 0 purple, 1 pink, 2 orange),
// faint, breathing a little stronger and back, each `row` a beat after the one before. A `shape`
// blank (a face's, a picture's place) is a little stronger than a line's. On the native driver
// (loopGuard); still with reduce motion.
export function SkeletonBlock({
  tone,
  row = tone,
  width,
  height,
  radius,
  shape,
  style,
}: {
  tone: number;
  row?: number;
  width: number | `${number}%`;
  height: number;
  // A capsule unless given (the gate's door keeps its own).
  radius?: number;
  shape?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const [breath] = useState(() => new Animated.Value(0));
  useEffect(() => {
    breath.setValue(0);
    if (reduce || !active) return undefined;
    const half = (to: number) =>
      Animated.timing(breath, {
        toValue: to,
        duration: SKELETON.breathMs / 2,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([half(1), half(0)]));
    const start = setTimeout(() => loop.start(), (row % WAIT_COLORS.length) * SKELETON.staggerMs);
    return () => {
      clearTimeout(start);
      loop.stop();
    };
  }, [breath, reduce, active, row]);
  const base = shape ? SKELETON.capsuleOpacity : SKELETON.barOpacity;
  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radius ?? height / 2,
          backgroundColor: WAIT_COLORS[((tone % 3) + 3) % 3],
          opacity: breath.interpolate({
            inputRange: [0, 1],
            outputRange: [base, base * SKELETON.lift],
          }),
        },
        style,
      ]}
    />
  );
}
