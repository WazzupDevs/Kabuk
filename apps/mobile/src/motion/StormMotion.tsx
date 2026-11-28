import { type ReactNode } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';

import { useLoop } from './VampirMotion';

// Signum's storm (the owner's design, 28 Kasım): a flash that comes now and then, two bright beats
// and a long dark, on React Native's native driver, only opacity; held while the screen is behind
// or reduce motion is on (useLoop).
export function Flash({
  ms,
  peak,
  delay = 0,
  style,
  children,
}: {
  ms: number;
  peak: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const v = useLoop(
    (val) =>
      Animated.sequence([
        Animated.delay(delay),
        Animated.loop(
          Animated.sequence([
            Animated.delay(ms * 0.84),
            Animated.timing(val, {
              toValue: 1,
              duration: ms * 0.02,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.timing(val, {
              toValue: 0.1,
              duration: ms * 0.03,
              useNativeDriver: true,
            }),
            Animated.timing(val, {
              toValue: 0.7,
              duration: ms * 0.03,
              useNativeDriver: true,
            }),
            Animated.timing(val, {
              toValue: 0,
              duration: ms * 0.08,
              easing: Easing.in(Easing.quad),
              useNativeDriver: true,
            }),
          ]),
        ),
      ]),
    true,
  );
  return (
    <Animated.View
      pointerEvents="none"
      style={[style, { opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0, peak] }) }]}
    >
      {children}
    </Animated.View>
  );
}
