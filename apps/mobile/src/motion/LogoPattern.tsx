import { useEffect, useState } from 'react';
import { Animated, Easing, PixelRatio, View } from 'react-native';
import Svg, { ClipPath, Defs, G, Path, Pattern, Rect, Use } from 'react-native-svg';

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

// A length in points that is a whole number of the screen's pixels, nudged up so the drawing's
// cut to whole pixels keeps it.
function onPixels(dp: number): number {
  const ratio = PixelRatio.get();
  return (Math.round(dp * ratio) + 0.001) / ratio;
}

// A pattern of small skall wordmarks, tilted, drifting slowly along its rows (Keşfet's Skall
// Üniversitesi ticket, the owner's pick, 2 Aralık, C): one drawing with the mark defined once and
// repeated, moved one mark's step at a time so the loop never jumps, on the native driver. Still
// with reduce motion, and only while its screen is in view.
export function LogoPattern({ look }: { look: Look }) {
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const [t] = useState(() => new Animated.Value(0));
  const k = look.logo / BOX.h;
  // A step across and two rows down are whole pixels (less than a fifth of a point off), so the
  // tile repeats where the marks stood.
  const step = onPixels(BOX.w * k + look.gapX);
  const rowStep = onPixels(2 * (look.logo + look.gapY)) / 2;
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
            {/* The mark drawn once into a tile and the tile repeated: two fills, not 12 × 18
              marks (each one drawn again made the frame Keşfet opened some 300 ms, 5 Aralık).
              The tile is a whole number of pixels (the drawing cuts it so, and the marks crept)
              and starts at the drawing's corner whatever its x and y, so the even rows' `stagger`
              is inside their tile, the mark there twice where it crosses the tile's edge. */}
            {[0, 1].map((odd) => (
              <Pattern
                key={odd}
                id={`pattern-row-${odd}`}
                patternUnits="userSpaceOnUse"
                x={0}
                y={0}
                width={step}
                height={rowStep * 2}
              >
                {(odd ? [0] : [look.stagger, look.stagger - step]).map((x) => (
                  <Use
                    key={x}
                    href="#pattern-mark"
                    transform={`translate(${x} ${odd * rowStep}) scale(${k}) translate(${-BOX.x} ${-BOX.y})`}
                  />
                ))}
              </Pattern>
            ))}
          </Defs>
          {[0, 1].map((odd) => (
            <Rect
              key={odd}
              x={odd ? 0 : look.stagger}
              y={odd * rowStep}
              width={look.cols * step}
              height={Math.max(0, height - odd * rowStep)}
              fill={`url(#pattern-row-${odd})`}
            />
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
}
