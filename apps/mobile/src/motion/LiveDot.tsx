import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { KIT } from '@/theme/auraKit';
import { useTheme } from '@/theme/ThemeProvider';

// The live dot (the owner's pick, 30 Kasım, "Yörünge"; docs/decisions/canlilik-noktasi.md): the
// one mark that something is live there. A still core with a small moon going round it, in the
// app's green; the moon turns only while its screen is in view (useLoopActive) and rests at the
// core's right with reduce motion. On a dark card the card's own light green is passed in.
export function LiveDot({ color }: { color?: string }) {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const L = KIT.live;
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce || !active) {
      turn.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.timing(turn, {
        toValue: 1,
        duration: L.ms,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, active, turn, L.ms]);
  const fill = color ?? colors.accent;
  const mid = L.box / 2;
  return (
    <View accessible={false} style={{ width: L.box, height: L.box }}>
      <View
        style={{
          position: 'absolute',
          left: mid - L.core / 2,
          top: mid - L.core / 2,
          width: L.core,
          height: L.core,
          borderRadius: L.core / 2,
          backgroundColor: fill,
        }}
      />
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: L.box,
          height: L.box,
          transform: [
            { rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
          ],
        }}
      >
        <View
          style={{
            position: 'absolute',
            left: mid + L.orbit - L.moon / 2,
            top: mid - L.moon / 2,
            width: L.moon,
            height: L.moon,
            borderRadius: L.moon / 2,
            backgroundColor: fill,
          }}
        />
      </Animated.View>
    </View>
  );
}
