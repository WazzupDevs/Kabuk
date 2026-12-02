import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { gradientStyle } from '@/theme/gradient';

// A holographic sheen over a ground (Keşfet's Skall Üniversitesi ticket, the owner's pick, 2
// Aralık, E): a soft band of the app's colours drifting slowly across, three times the box wide,
// on the native driver. Still with reduce motion, and only while its screen is in view.
export function HoloSheen({ css, radius, ms }: { css: string; radius: number; ms: number }) {
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const [width, setWidth] = useState(0);
  const [t] = useState(() => new Animated.Value(0));
  const moving = !reduce && active && width > 0;
  useEffect(() => {
    if (!moving) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, {
          toValue: 1,
          duration: ms,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(t, {
          toValue: 0,
          duration: ms,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [moving, t, ms]);
  return (
    <View
      pointerEvents="none"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
        borderRadius: radius,
        overflow: 'hidden',
      }}
    >
      {width > 0 ? (
        <Animated.View
          style={[
            gradientStyle(css),
            {
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              width: width * 3,
              transform: [
                { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, -width * 2] }) },
              ],
            },
          ]}
        />
      ) : null}
    </View>
  );
}
