import { Fragment, useEffect, useState } from 'react';
import { Animated, Easing, Text, type TextStyle, View } from 'react-native';

import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { KIT } from '@/theme/auraKit';

// What is live, said by its words (the owner's pick, 2 Aralık, canlılık noktası M "Işık
// süzmesi"; in place of the live dot): a light glides over the words from left to right, then
// rests a moment. The light is a band of the same words in a lighter ink, cut out of a window
// that moves across them (soft edges from wider, fainter bands round it), on the native driver. Still
// with reduce motion, and only while its screen is in view (useLoopActive).
export function LiveShine({
  text,
  style,
  color,
  light,
  maxFontSizeMultiplier,
  testID,
}: {
  text: string;
  style: TextStyle;
  color: string;
  // The light's ink.
  light: string;
  maxFontSizeMultiplier?: number;
  testID?: string;
}) {
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const S = KIT.liveShine;
  const [width, setWidth] = useState(0);
  const [t] = useState(() => new Animated.Value(0));
  const moving = !reduce && active && width > 0;
  useEffect(() => {
    if (!moving) {
      t.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, {
          toValue: 1,
          duration: S.ms,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.delay(S.restMs),
        Animated.timing(t, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [moving, t, S.ms, S.restMs]);

  const words = (ink: string) => (
    <Text
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      numberOfLines={1}
      style={[style, { color: ink }]}
    >
      {text}
    </Text>
  );
  const band = (share: number, opacity: number) => {
    const w = Math.max(1, width * share);
    const x = t.interpolate({ inputRange: [0, 1], outputRange: [-w, width] });
    return (
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: w,
          overflow: 'hidden',
          opacity,
          transform: [{ translateX: x }],
        }}
      >
        <Animated.View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width,
            transform: [{ translateX: Animated.multiply(x, -1) }],
          }}
        >
          {words(light)}
        </Animated.View>
      </Animated.View>
    );
  };
  return (
    <View testID={testID} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {words(color)}
      {moving ? (
        <>
          {S.bands.map(([share, opacity]) => (
            <Fragment key={share}>{band(share, opacity)}</Fragment>
          ))}
        </>
      ) : null}
    </View>
  );
}
