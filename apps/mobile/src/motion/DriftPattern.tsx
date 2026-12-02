import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';

// A pattern of one small thing repeated in tilted rows, every other row moved back, drifting slowly
// along its rows and back (Keşfet's district card, the owner's pick, 2 Aralık, A: the district's
// own name). Drawn once; only the rows' block moves, on the native driver. Still with reduce
// motion, and only while its screen is in view.
export function DriftPattern({
  item,
  look,
}: {
  item: ReactNode;
  look: {
    gapX: number;
    gapY: number;
    cols: number;
    rows: number;
    stagger: number;
    tilt: number;
    drift: number;
    ms: number;
  };
}) {
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const [t] = useState(() => new Animated.Value(0));
  const moving = !reduce && active;
  useEffect(() => {
    if (!moving) {
      t.setValue(0);
      return undefined;
    }
    const leg = (toValue: number) =>
      Animated.timing(t, {
        toValue,
        duration: look.ms,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([leg(1), leg(0)]));
    loop.start();
    return () => loop.stop();
  }, [moving, t, look.ms]);
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={{
          gap: look.gapY,
          transform: [
            { rotate: `${look.tilt}deg` },
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, -look.drift] }) },
          ],
        }}
      >
        {Array.from({ length: look.rows }, (_, r) => (
          <View
            key={r}
            style={{ flexDirection: 'row', gap: look.gapX, marginLeft: r % 2 ? -look.stagger : 0 }}
          >
            {Array.from({ length: look.cols }, (_, c) => (
              <View key={c}>{item}</View>
            ))}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}
