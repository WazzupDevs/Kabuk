import {
  Blur,
  Canvas,
  Circle,
  FractalNoise,
  Group,
  Rect,
  SweepGradient,
  vec,
} from '@shopify/react-native-skia';
import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Reanimated, {
  type AnimatedRef,
  measure,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import { NativeLoop } from '@/components/capsulePlayer/NativeLoop';
import { AURA_BACKDROP, type AuraLook } from '@/theme/capsuleAura';
import { gradientStyle } from '@/theme/gradient';

import {
  blobMoves,
  glowDisc,
  glowMove,
  IRIS_TURN,
  mote,
  MOTES,
  ringPicture,
  RIPPLE_DRAWN,
  rippleMove,
  RIPPLES,
  shimmerMove,
  TURNS,
} from './auraLoops';

// Kapsülünü süsle's ground (tuval "Kapsül süsle çekmece", A3 İridesan hale; the owner's call, 26
// Kasım): soft colour clouds drifting, a great rainbow turning slowly behind the capsule, a
// breathing glow and a shimmering ring round it, rings going out from the capsule's own ring, motes
// rising, a fine grain. Each of them is a picture made once (a view's gradient, or a small Skia
// canvas that takes no shared value and so is drawn once), and the player's clock carries, turns,
// scales and fades it (NativeLoop; auraLoops.ts has the moves): while they move nothing runs in
// JavaScript or in Reanimated and no canvas is drawn again. The ground is behind the whole screen
// (AuraBackdrop); what goes round the capsule is in its stage (AuraRings), so that it moves with
// it in the same frame. Still with reduce motion, held while the screen is not on top (NativeLoop).

// Where the capsule's middle is taken to be until it is measured, and where the motes rise from (a
// share of the screen's height).
const REST_AT = 0.3;
// The rainbow is drawn this big and scaled up to the screen: a sweep of colour has no detail to
// lose, and a canvas twice the screen's diagonal would be a texture of that size.
const IRIS_SIDE = 128;
// The shimmering ring is drawn at half its size (it is under a blur) and scaled up.
const SHIMMER_DRAWN = 0.5;
const SHIMMER_BLUR = 6;
// The grain's strength laid plainly, for about the look its overlay had.
const GRAIN_PLAIN = 0.35;

// The ground behind the whole screen: the clouds, the turning rainbow, the motes, the grain.
export function AuraBackdrop({
  look,
  mark,
  discY,
  scale,
}: {
  look: AuraLook;
  // A mark at the capsule disc's centre (CapsuleStage → behind), measured while it stands still.
  mark: AnimatedRef<Reanimated.View>;
  // The disc's centre's height in the screen's body, from the values that move the stage.
  discY: SharedValue<number>;
  // The stage's scale now (the drawer shrinks it).
  scale: SharedValue<number>;
}) {
  const { width, height } = useWindowDimensions();
  const self = useAnimatedRef<Reanimated.View>();

  const P = AURA_BACKDROP[look];
  const k = width / 390;
  // The disc's centre on this ground: `discY` (it moves in the same frame as the stage) plus how
  // far the body is from the ground. That distance is measured from the mark, only while the stage
  // stands still (a measure is a frame late while it moves): the mark's place less the ground's
  // own, both measured the same way. Asked for when the ground is laid out and twice after (the
  // mark may be laid out later); nothing asks again once it is found.
  const off = useSharedValue<{ x: number; y: number } | null>(null);
  const lastScale = useSharedValue(-1);
  const ask = useSharedValue(0);
  useEffect(() => {
    const timers = [120, 600].map((ms) => setTimeout(() => ask.set((v) => v + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, [ask]);
  useAnimatedReaction(
    () => [ask.get(), scale.get(), discY.get()] as const,
    ([, s, y]) => {
      const still = Math.abs(s - lastScale.get()) < 1e-4;
      lastScale.set(s);
      // Found once, while the stage stands still.
      if (!still || off.get() !== null) return;
      const m = measure(mark);
      const own = measure(self);
      if (!m || !own) return;
      off.set({
        x: m.pageX - own.pageX + m.width / 2,
        y: m.pageY - own.pageY + m.height / 2 - y,
      });
    },
  );
  // What is drawn round the capsule's middle (the ground's light, the rainbow, the vignette) is
  // laid out round the resting middle and carried to the real one: this changes only while the
  // drawer or a drop moves the stage.
  const follow = useAnimatedStyle(() => {
    const o = off.get();
    return {
      transform: [
        { translateX: o ? o.x - width / 2 : 0 },
        { translateY: o ? discY.get() + o.y - height * REST_AT : 0 },
      ],
    };
  });
  // A box round the resting middle that covers the screen wherever the middle goes; the light and
  // the vignette end `r` from the middle and go on in their last colour, as the canvas's did.
  const around = (r: number, stops: string) => ({
    position: 'absolute' as const,
    left: -width / 2,
    top: height * REST_AT - height,
    width: width * 2,
    height: height * 2,
    ...gradientStyle(
      `radial-gradient(${(r / (width * 2)) * 100}% ${(r / (height * 2)) * 100}% at 50% 50%, ${stops})`,
    ),
  });
  const blobs = useMemo(
    () =>
      P.blobs.map((b, i) => ({
        blob: b,
        r: b.r * k,
        moves: blobMoves(i, TURNS.blobs[i] ?? 3, k, b.r * k),
      })),
    [P, k],
  );
  const motes = useMemo(
    () =>
      Array.from({ length: MOTES }, (_, i) => {
        const m = mote(i, k);
        return { ...m, glow: glowDisc(P.moteGlow, m.size * 3, 4) };
      }),
    [P, k],
  );
  // Wider than the screen's diagonal from wherever it turns: no edge shows, under the drawer down
  // to the list's end either.
  const irisSide = Math.hypot(width, height) * 2;
  return (
    <Reanimated.View
      ref={self}
      onLayout={() => ask.set((v) => v + 1)}
      style={[StyleSheet.absoluteFill, { backgroundColor: P.base[P.base.length - 1] }]}
      pointerEvents="none"
    >
      <Reanimated.View style={[StyleSheet.absoluteFill, follow]}>
        <View style={around(height * 0.7, P.base.join(', '))} />
      </Reanimated.View>
      {blobs.map(({ blob, r, moves }) => (
        <NativeLoop
          key={blob.color}
          move={moves.outer}
          style={{
            position: 'absolute',
            left: blob.x * k - r,
            top: blob.y * k - r,
            width: r * 2,
            height: r * 2,
          }}
        >
          <NativeLoop move={moves.inner} style={{ width: r * 2, height: r * 2 }}>
            <View
              style={{
                width: r * 2,
                height: r * 2,
                ...gradientStyle(
                  `radial-gradient(closest-side, ${blob.color} 0%, ${blob.color}00 100%)`,
                ),
              }}
            />
          </NativeLoop>
        </NativeLoop>
      ))}
      <Reanimated.View style={[StyleSheet.absoluteFill, follow]}>
        <NativeLoop
          move={IRIS_MOVE}
          style={{
            position: 'absolute',
            left: width / 2 - IRIS_SIDE / 2,
            top: height * REST_AT - IRIS_SIDE / 2,
            width: IRIS_SIDE,
            height: IRIS_SIDE,
          }}
        >
          <View
            style={{
              width: IRIS_SIDE,
              height: IRIS_SIDE,
              transform: [{ scale: irisSide / IRIS_SIDE }],
            }}
          >
            <Canvas style={{ width: IRIS_SIDE, height: IRIS_SIDE }}>
              <Rect x={0} y={0} width={IRIS_SIDE} height={IRIS_SIDE} opacity={P.irisOpacity}>
                <SweepGradient c={vec(IRIS_SIDE / 2, IRIS_SIDE / 2)} colors={[...P.iris]} />
              </Rect>
            </Canvas>
          </View>
        </NativeLoop>
      </Reanimated.View>
      {motes.map((m, i) => (
        <NativeLoop
          key={i}
          move={m.move}
          style={{
            position: 'absolute',
            left: width / 2 + m.x - m.glow.half,
            top: height * REST_AT + m.y - m.glow.half,
            width: m.glow.half * 2,
            height: m.glow.half * 2,
          }}
        >
          <View
            style={{
              width: m.glow.half * 2,
              height: m.glow.half * 2,
              alignItems: 'center',
              justifyContent: 'center',
              ...gradientStyle(m.glow.css),
            }}
          >
            <View
              style={{
                width: m.size * 2,
                height: m.size * 2,
                borderRadius: m.size,
                backgroundColor: P.mote,
              }}
            />
          </View>
        </NativeLoop>
      ))}
      {/* The grain laid plainly over the ground: blended as an overlay it made the whole screen
          a picture of its own every frame. */}
      <View style={StyleSheet.absoluteFill}>
        <Canvas style={StyleSheet.absoluteFill}>
          <Rect x={0} y={0} width={width} height={height} opacity={P.grain * GRAIN_PLAIN}>
            <FractalNoise freqX={0.9} freqY={0.9} octaves={2} />
          </Rect>
        </Canvas>
      </View>
      <Reanimated.View style={[StyleSheet.absoluteFill, follow]}>
        <View
          style={around(
            Math.max(width, height) * 0.75,
            `${P.vignette[0]} 55%, ${P.vignette[1]} 100%`,
          )}
        />
      </Reanimated.View>
    </Reanimated.View>
  );
}

// The rainbow turns about the middle of its own small picture.
const IRIS_MOVE = { ...IRIS_TURN, ox: IRIS_SIDE / 2, oy: IRIS_SIDE / 2 };

// What goes round the capsule, in its own stage (CapsuleStage → behind: under the same float, move
// and scale, in the same frame): the breathing glow, the shimmering ring and the rings leaving the
// capsule's ring, round its centre. `disc` is the capsule's round with its ring.
export const AURA_RINGS_ROOM = 2.8;
export function AuraRings({ look, disc }: { look: AuraLook; disc: number }) {
  const side = disc * AURA_RINGS_ROOM;
  const P = AURA_BACKDROP[look];
  const made = useMemo(() => {
    const glowHalf = (disc / 2) * 1.65;
    const line = (disc / 2) * 0.17;
    // The shimmering ring's box at its full size: its line and the blur's reach round it.
    const shimmerHalf = (disc / 2) * 1.1 + line / 2 + SHIMMER_BLUR * 3;
    const ring = ringPicture(P.ripple, (disc / 2) * RIPPLE_DRAWN, 3, 6, 6);
    return {
      glowHalf,
      glow: glowMove(glowHalf),
      line,
      shimmerHalf,
      shimmer: shimmerMove(shimmerHalf),
      ring,
      ripples: RIPPLES.map((at) => ({ at, move: rippleMove(at, ring.half) })),
    };
  }, [P, disc]);
  // A box of `half` round the stage's middle.
  const about = (half: number) => ({
    position: 'absolute' as const,
    left: side / 2 - half,
    top: side / 2 - half,
    width: half * 2,
    height: half * 2,
  });
  const drawn = made.shimmerHalf * 2 * SHIMMER_DRAWN;
  return (
    <View style={{ width: side, height: side }}>
      <NativeLoop move={made.glow} style={about(made.glowHalf)}>
        <View
          style={{
            width: made.glowHalf * 2,
            height: made.glowHalf * 2,
            ...gradientStyle(
              `radial-gradient(closest-side, ${P.glow[0]} 0%, ${P.glow[1]} 30%, ${P.glow[2]} 60%, ${P.glow[3]} 100%)`,
            ),
          }}
        />
      </NativeLoop>
      <NativeLoop move={made.shimmer} style={about(made.shimmerHalf)}>
        <View
          style={{
            position: 'absolute',
            left: made.shimmerHalf - drawn / 2,
            top: made.shimmerHalf - drawn / 2,
            width: drawn,
            height: drawn,
            transform: [{ scale: 1 / SHIMMER_DRAWN }],
          }}
        >
          <Canvas style={{ width: drawn, height: drawn }}>
            <Group transform={[{ scale: SHIMMER_DRAWN }]} opacity={P.shimmerOpacity}>
              <Circle
                c={vec(made.shimmerHalf, made.shimmerHalf)}
                r={(disc / 2) * 1.1}
                style="stroke"
                strokeWidth={made.line}
              >
                <SweepGradient
                  c={vec(made.shimmerHalf, made.shimmerHalf)}
                  colors={[...P.shimmer]}
                />
                <Blur blur={SHIMMER_BLUR} />
              </Circle>
            </Group>
          </Canvas>
        </View>
      </NativeLoop>
      {made.ripples.map(({ at, move }) => (
        <NativeLoop key={at} move={move} style={about(made.ring.half)}>
          <View
            style={{
              width: made.ring.half * 2,
              height: made.ring.half * 2,
              ...gradientStyle(made.ring.css),
            }}
          />
        </NativeLoop>
      ))}
    </View>
  );
}
