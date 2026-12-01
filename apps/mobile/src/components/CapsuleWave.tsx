import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { sampleCurve, STILL_MOTION, WAVE, waveHop } from '@/theme/markMotion';

// The capsule wave (the owner's pick, 1 Aralık; tuval BekHepsi 1C, 4A): three small capsules in
// the mark's colours hop one after another (theme/markMotion.ts → WAVE). One clock for the three,
// on the native driver (loopGuard); each capsule reads it a stagger later. With reduce motion they
// stand and breathe. `size` is the square it sits in, the three capsules as wide as it.
export function CapsuleWave({
  size,
  colors,
  active,
  reduce,
}: {
  size: number;
  colors: readonly [string, string, string];
  active: boolean;
  reduce: boolean;
}) {
  const k = size / WAVE.span;
  const period = reduce ? STILL_MOTION.period : WAVE.period;
  const [clock] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!active) return undefined;
    clock.setValue(0);
    const loop = Animated.loop(
      Animated.timing(clock, {
        toValue: 1,
        duration: period,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [clock, active, period]);

  // Built once per size and motion, so a render does not rebuild the native animation graph.
  const hops = useMemo(
    () =>
      [0, 1, 2].map((i) => {
        if (reduce) {
          const breath = STILL_MOTION.channels.opacity ?? (() => 1);
          return { opacity: clock.interpolate(sampleCurve(period, breath)), y: 0, scaleY: 1 };
        }
        const y = sampleCurve(period, (t) => waveHop(i, t).y * k);
        const scaleY = sampleCurve(period, (t) => waveHop(i, t).scaleY);
        return { opacity: 1, y: clock.interpolate(y), scaleY: clock.interpolate(scaleY) };
      }),
    [clock, reduce, period, k],
  );

  const w = WAVE.capsule.w * k;
  const h = WAVE.capsule.h * k;
  return (
    <View
      style={{
        width: size,
        height: size,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        // The hop goes up from the capsules' place: they sit a little under the middle.
        paddingTop: WAVE.lift * k,
      }}
    >
      {hops.map((hop, i) => (
        <Animated.View
          key={i}
          style={{
            width: w,
            height: h,
            borderRadius: w / 2,
            backgroundColor: colors[i],
            opacity: hop.opacity,
            transformOrigin: 'bottom',
            transform: [{ translateY: hop.y }, { scaleY: hop.scaleY }],
          }}
        />
      ))}
    </View>
  );
}
