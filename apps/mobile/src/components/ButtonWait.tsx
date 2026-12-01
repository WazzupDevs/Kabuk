import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useReduceMotion } from '@/lib/useReduceMotion';
import { withAlpha } from '@/theme/contrast';
import { gradientStyle } from '@/theme/gradient';
import { BUTTON_WAIT, SWEEP_FALLBACK, sweepCss } from '@/theme/waits';

import { useLoopActive } from './Loader';

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

// The light's colour from the words' colour: the same at a third, or a soft white.
export function sweepColor(ink: string): string {
  return HEX.test(ink) ? withAlpha(ink, BUTTON_WAIT.sweepAlpha) : SWEEP_FALLBACK;
}

// A button waiting (the owner's pick, 1 Aralık; tuval BekHepsi 3B, "Parıltı ve yazı"): a light
// passes over its face, left to right, again and again, on the native driver (loopGuard). Lies
// over the face, clipped to its round; takes no touches. Nothing moves with reduce motion.
export function ButtonSweep({ color, radius }: { color: string; radius: number }) {
  const reduce = useReduceMotion();
  const active = useLoopActive();
  // Its own width: the band goes from one side to the other. Only this view draws again.
  const [width, setWidth] = useState(0);
  const [x] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce || !active || width === 0) return undefined;
    x.setValue(0);
    const b = BUTTON_WAIT.sweepEase;
    const loop = Animated.loop(
      Animated.timing(x, {
        toValue: 1,
        duration: BUTTON_WAIT.sweepMs,
        easing: Easing.bezier(b[0], b[1], b[2], b[3]),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [x, reduce, active, width]);
  return (
    <View
      pointerEvents="none"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
    >
      {width > 0 && !reduce ? (
        <Animated.View
          style={[
            { position: 'absolute', top: 0, bottom: 0, left: 0, width },
            gradientStyle(sweepCss(color)),
            {
              transform: [
                { translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-width, width] }) },
              ],
            },
          ]}
        />
      ) : null}
    </View>
  );
}

// The round button's wait (BekHepsi 3B): a thin ring turning, its quarter in `color` on a faint
// track of `ink`. Still with reduce motion.
export function BusyRing({ size, color, ink }: { size: number; color: string; ink: string }) {
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce || !active) return undefined;
    turn.setValue(0);
    const loop = Animated.loop(
      Animated.timing(turn, {
        toValue: 1,
        duration: BUTTON_WAIT.ringMs,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [turn, reduce, active]);
  const s = BUTTON_WAIT.ringStroke;
  const r = 11 - s / 2 - 1.5;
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
      <Svg width={size} height={size} viewBox="0 0 22 22">
        <Circle
          cx={11}
          cy={11}
          r={r}
          fill="none"
          stroke={HEX.test(ink) ? withAlpha(ink, BUTTON_WAIT.ringTrackAlpha) : SWEEP_FALLBACK}
          strokeWidth={s}
        />
        <Path
          d={`M11 ${11 - r}a${r} ${r} 0 0 1 ${r} ${r}`}
          fill="none"
          stroke={color}
          strokeWidth={s}
          strokeLinecap="round"
        />
      </Svg>
    </Animated.View>
  );
}
