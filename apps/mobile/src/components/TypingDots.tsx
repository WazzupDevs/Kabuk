import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { useReduceMotion } from '@/lib/useReduceMotion';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACING } from '@/theme/tokens';
import { TYPING_KANKI, TYPING_KANKI_XML, typingKeyboardXml } from '@/theme/waits';

import { CachedSvg } from './CachedSvg';
import { useLoopActive } from './Loader';

// One clock going 0 → 1 over `ms`, again and again on the native driver (loopGuard), while its
// screen is on top; stopped with reduce motion.
function useClock(ms: number, easing = Easing.linear): Animated.Value {
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const [clock] = useState(() => new Animated.Value(0));
  useEffect(() => {
    clock.setValue(0);
    if (reduce || !active) return undefined;
    const loop = Animated.loop(
      Animated.timing(clock, { toValue: 1, duration: ms, easing, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [clock, ms, easing, reduce, active]);
  return clock;
}

// "yazıyor" in the Mesajlar row (the owner's pick, 1 Aralık; tuval BekHepsi 5B): a pencil wags
// beside the word. Still with reduce motion. The text beside it says it; the pencil is not read.
export function TypingPen() {
  const T = TYPING_KANKI;
  const clock = useClock(T.penMs);
  const box = T.penBox;
  return (
    <View
      style={{ width: box.width, height: box.height, marginLeft: SPACING[1] }}
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        style={{
          position: 'absolute',
          left: T.pen.x,
          top: T.pen.y,
          width: T.pen.w,
          height: T.pen.h,
          borderRadius: T.pen.w / 2,
          backgroundColor: T.penColor,
          transformOrigin: 'bottom',
          transform: [
            {
              rotate: clock.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: [`${-T.penDeg}deg`, `${T.penDeg}deg`, `${-T.penDeg}deg`],
              }),
            },
          ],
        }}
      />
    </View>
  );
}

// Beside the DM's typing bubble (BekHepsi 5B, "Klavyede kanki"): a buddy typing on a small
// keyboard, its keys lighting pink one after another and the buddy bobbing with each. The
// keyboard and the buddy are drawn once; only the lit keys and the bob move.
export function TypingKanki() {
  const { scheme } = useTheme();
  const T = TYPING_KANKI;
  const keys = useClock(T.keyMs);
  const bob = useClock(T.bobMs);
  const n = T.keys.length;
  return (
    <View
      style={{ width: T.width, height: T.height }}
      importantForAccessibility="no-hide-descendants"
    >
      <View style={{ position: 'absolute', left: 0, top: 0 }}>
        <CachedSvg xml={typingKeyboardXml(scheme)} width={T.width} height={T.height} />
      </View>
      {T.keys.map((k, i) => {
        const from = i / n;
        const to = (i + 1) / n;
        // Lit for its quarter of the beat, out the rest (the board's `steps(1)`).
        const lit = keys.interpolate({
          inputRange: i === 0 ? [0, to - 0.001, to, 1] : [0, from - 0.001, from, to - 0.001, to, 1],
          outputRange: i === 0 ? [1, 1, 0, 0] : [0, 0, 1, 1, 0, 0],
          extrapolate: 'clamp',
        });
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: k.x,
              top: k.y,
              width: k.w,
              height: k.h,
              borderRadius: k.r,
              backgroundColor: T.keyOn,
              opacity: lit,
            }}
          />
        );
      })}
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          transform: [
            {
              translateY: bob.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: [0, T.bob, 0],
              }),
            },
          ],
        }}
      >
        <CachedSvg xml={TYPING_KANKI_XML} width={T.width} height={T.height} />
      </Animated.View>
    </View>
  );
}
