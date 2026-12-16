import { type ReactNode, useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Reanimated, {
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { loopMove } from '@/components/capsulePlayer/loopKit';
import { NativeLoop } from '@/components/capsulePlayer/NativeLoop';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { MOTION } from '@/theme/aura';

// The floating stage (docs/design/iskelet.md → 2.5, 5.10): what it holds floats `MOTION.idle
// .floatPx` up and down over `floatMs`, a shadow under it breathing as it rises (narrower and
// fainter, as a buddy's); each new `drop` drops it `dropPx` onto its feet on `springs.pop`. What
// it holds is never drawn again. The float and the shadow's breath go on for ever, so the player's
// clock moves them (NativeLoop: nothing runs in JavaScript or in Reanimated while they move; held
// while the screen is not on top, still with reduce motion). The drop ends by itself: Reanimated,
// on a view outside the float.
export function FloatStage({
  drop,
  dropPx,
  shadow,
  lift,
  breathe,
  children,
}: {
  // Each new value drops it (0: none yet).
  drop: number;
  dropPx: number;
  // The breathing shadow under it; none when not given (Süsle, the owner's call, 22 Kasım).
  shadow?: { width: number; height: number; color: string; gap: number };
  // Told how far the drop has it lifted now, for what is drawn outside it in step with it (Süsle's
  // ground finds the capsule by it). The float is not in it: what follows the float is drawn
  // inside the stage.
  lift?: SharedValue<number>;
  // Standing on a floor, not floating (Süsle's wardrobe): it breathes about its feet instead, a
  // little taller and back. Its feet in its own points (from its top left).
  breathe?: readonly [number, number];
  children: ReactNode;
}) {
  const reduce = useReduceMotion();
  const fall = useSharedValue(1);

  useEffect(() => {
    if (drop === 0 || reduce) return;
    fall.set(0);
    fall.set(withSpring(1, MOTION.springs.pop));
  }, [drop, reduce, fall]);

  useAnimatedReaction(
    () => -dropPx * (1 - fall.get()),
    (v) => lift?.set(v),
  );
  const dropStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -dropPx * (1 - fall.get()) }],
  }));
  const shadowWidth = shadow?.width ?? 0;
  const shadowHeight = shadow?.height ?? 0;
  const breath = useMemo(
    () =>
      loopMove({
        ms: FLOAT_MS,
        origin: [shadowWidth / 2, shadowHeight / 2],
        ease: 'sine',
        scaleX: [1, BREATH_NARROW, 1],
        opacity: [1, BREATH_FADE, 1],
      }),
    [shadowWidth, shadowHeight],
  );

  const feetX = breathe?.[0];
  const feetY = breathe?.[1];
  const stand = useMemo(
    () =>
      feetX === undefined || feetY === undefined
        ? null
        : loopMove({
            ms: FLOAT_MS,
            origin: [feetX, feetY],
            ease: 'sine',
            scaleX: [1, BREATHE_IN, 1],
            scaleY: [1, BREATHE_UP, 1],
          }),
    [feetX, feetY],
  );

  return (
    <View style={{ alignItems: 'center' }}>
      <Reanimated.View style={dropStyle}>
        <NativeLoop move={stand ?? FLOAT}>{children}</NativeLoop>
      </Reanimated.View>
      {shadow ? (
        <NativeLoop
          move={breath}
          style={{ marginTop: shadow.gap, width: shadow.width, height: shadow.height }}
        >
          <View
            pointerEvents="none"
            style={{
              width: shadow.width,
              height: shadow.height,
              borderRadius: shadow.height / 2,
              backgroundColor: shadow.color,
            }}
          />
        </NativeLoop>
      ) : null}
    </View>
  );
}

// A buddy's shadow as it rises (aura/Buddy.tsx): 0.86 of its width, 0.7 of its strength.
const BREATH_NARROW = 0.86;
const BREATH_FADE = 0.7;
// Standing: a breath in makes it a little taller and narrower.
const BREATHE_UP = 1.012;
const BREATHE_IN = 0.994;
// Up over `floatMs` and down over as long, on a sine.
const FLOAT_MS = MOTION.idle.floatMs * 2;
const FLOAT = loopMove({ ms: FLOAT_MS, ease: 'sine', y: [0, -MOTION.idle.floatPx, 0] });
