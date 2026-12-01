import { useEffect, useState } from 'react';
import { Animated, Easing } from 'react-native';

import { useReduceMotion } from '@/lib/useReduceMotion';
import { REFRESH_ICON, REFRESH_ICON_XML } from '@/theme/waits';

import { CachedSvg } from './CachedSvg';
import { useLoopActive } from './Loader';

// The refresh icon (the owner's pick, 1 Aralık; tuval BekHepsi 7A, "Kapsüllü ok"): a purple and a
// pink capsule, a circle's two halves with an arrow at each end. `spinning` while it waits: the
// circle turns on the native driver (loopGuard); still with reduce motion. Drawn once.
export function CapsuleRefresh({ size, spinning }: { size: number; spinning?: boolean }) {
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    turn.setValue(0);
    if (!spinning || reduce || !active) return undefined;
    const e = REFRESH_ICON.ease;
    const loop = Animated.loop(
      Animated.timing(turn, {
        toValue: 1,
        duration: REFRESH_ICON.spinMs,
        easing: Easing.bezier(e[0], e[1], e[2], e[3]),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [turn, spinning, reduce, active]);
  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        transform: [
          { rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
        ],
      }}
    >
      <CachedSvg xml={REFRESH_ICON_XML} width={size} height={size} />
    </Animated.View>
  );
}
