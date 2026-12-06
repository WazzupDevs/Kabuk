import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';

import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';

// A small thing hanging from its top's middle, swinging there and back for ever (a set balloon's
// bauble: the accessory canvas's `.fx-sw`, `deg` in `ms`). On the native driver; still while its
// screen is not on top, in the background and with reduce motion.
export function Swing({
  width,
  height,
  deg,
  ms,
  children,
}: {
  width: number;
  height: number;
  deg: number;
  ms: number;
  children: ReactNode;
}) {
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce || !active) {
      turn.setValue(0);
      return undefined;
    }
    const half = { duration: ms / 2, easing: Easing.inOut(Easing.ease), useNativeDriver: true };
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(turn, { toValue: 1, ...half }),
        Animated.timing(turn, { toValue: 0, ...half }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, active, turn, ms]);
  return (
    <Animated.View
      style={{
        width,
        height,
        transformOrigin: [width / 2, 0, 0],
        transform: [
          { rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${deg}deg`] }) },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}
