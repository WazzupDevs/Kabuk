import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Rect, Use } from 'react-native-svg';

import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { BRAND } from '@/theme/brand';
import { SKA, WORDMARK_BOX as BOX, WORDMARK_L as L } from '@/theme/wordmark';

type Look = {
  ground: string;
  ink: string;
  // The small wordmarks' height, the room between them across and down, how far every other row
  // is moved back, the rows' tilt in degrees, how many across and down, and one step's time.
  logo: number;
  gapX: number;
  gapY: number;
  stagger: number;
  tilt: number;
  cols: number;
  rows: number;
  ms: number;
};

// A pattern of small skall wordmarks, tilted, drifting slowly along its rows (Keşfet's Skall
// Üniversitesi ticket, the owner's pick, 2 Aralık, C): one drawing with the mark defined once and
// repeated, moved one mark's step at a time so the loop never jumps, on the native driver. Still
// with reduce motion, and only while its screen is in view.
export function LogoPattern({ look }: { look: Look }) {
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const [t] = useState(() => new Animated.Value(0));
  const k = look.logo / BOX.h;
  const step = BOX.w * k + look.gapX;
  const rowStep = look.logo + look.gapY;
  const width = look.cols * step + look.stagger;
  const height = look.rows * rowStep;
  const moving = !reduce && active;
  useEffect(() => {
    if (!moving) {
      t.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.timing(t, {
        toValue: 1,
        duration: look.ms,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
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
        backgroundColor: look.ground,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={{
          width,
          height,
          transform: [
            { rotate: `${look.tilt}deg` },
            { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, -step] }) },
          ],
        }}
      >
        <Svg width={width} height={height}>
          <Defs>
            <ClipPath id="pattern-first-l">
              <Rect x={L.x} y={L.y} width={L.w} height={L.h} rx={L.w / 2} />
            </ClipPath>
            <G id="pattern-mark">
              <Path d={SKA} fill={look.ink} />
              <Rect x={L.x} y={L.y} width={L.w} height={L.h} rx={L.w / 2} fill={BRAND.purple} />
              <Rect
                x={L.x + L.offset}
                y={L.y}
                width={L.w}
                height={L.h}
                rx={L.w / 2}
                fill={BRAND.pink}
              />
              <Rect
                x={L.x + L.offset}
                y={L.y}
                width={L.w}
                height={L.h}
                rx={L.w / 2}
                fill={look.ink}
                clipPath="url(#pattern-first-l)"
              />
            </G>
          </Defs>
          {Array.from({ length: look.rows }, (_, r) =>
            Array.from({ length: look.cols }, (_, c) => (
              <G
                key={`${r}-${c}`}
                transform={`translate(${c * step + (r % 2 ? 0 : look.stagger)} ${r * rowStep}) scale(${k}) translate(${-BOX.x} ${-BOX.y})`}
              >
                <Use href="#pattern-mark" />
              </G>
            )),
          )}
        </Svg>
      </Animated.View>
    </View>
  );
}
