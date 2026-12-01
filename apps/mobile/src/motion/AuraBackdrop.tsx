import {
  Blur,
  Canvas,
  Circle,
  FractalNoise,
  Group,
  RadialGradient,
  Rect,
  SweepGradient,
  vec,
} from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Reanimated, {
  type AnimatedRef,
  cancelAnimation,
  Easing,
  measure,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedRef,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { AURA_BACKDROP, type AuraLook } from '@/theme/capsuleAura';

// Kapsülünü süsle's ground (tuval "Kapsül süsle çekmece", A3 İridesan hale; the owner's call, 26
// Kasım): soft colour clouds drifting, a great rainbow turning slowly behind the capsule, a
// breathing glow and a shimmering ring round it, rings going out from the capsule's own ring, motes
// rising, a fine grain. The ground is one Skia canvas behind the whole screen (AuraBackdrop); what
// goes round the capsule is drawn in its stage (AuraRings), so that it moves with it in the same
// frame. One clock (CYCLE_MS) moves each, every motion a whole number of turns of it. Still with
// reduce motion, held while the screen is not on top (useLoopActive).
const CYCLE_MS = 60_000;
const TAU = Math.PI * 2;
// How many times each motion goes round in one cycle.
const TURNS = { blobs: [4, 3, 2, 5], iris: 2, breath: 12, shimmer: 6, ripple: 10 } as const;
// The rings: four, a quarter of a ring's run apart (RIPPLE_OUT below).
const RIPPLES = [0, 0.25, 0.5, 0.75] as const;
// Out to 2.2 times the capsule's ring (the board's), fading as they go.
const RIPPLE_OUT = 1.2;
const MOTES = 18;
// The motes rise from about the large capsule's middle (a share of the screen's height).
const MOTES_FROM = 0.3;

// The one clock: 0 → 1 over CYCLE_MS, again and again; still with reduce motion, held while the
// screen is not on top.
function useAuraClock(): SharedValue<number> {
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const t = useSharedValue(0);
  useEffect(() => {
    if (reduce || !active) {
      cancelAnimation(t);
      return undefined;
    }
    const from = t.get();
    t.set(
      withRepeat(withTiming(from + 1, { duration: CYCLE_MS, easing: Easing.linear }), -1, false),
    );
    return () => cancelAnimation(t);
  }, [reduce, active, t]);
  return t;
}

// The ground behind the whole screen: the clouds, the turning rainbow, the glow, the shimmering ring
// and the rings round the capsule, the motes, the grain.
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
  const t = useAuraClock();
  const self = useAnimatedRef<Reanimated.View>();

  const P = AURA_BACKDROP[look];
  const k = width / 390;
  // The disc's centre on this canvas: `discY` (it moves in the same frame as the capsule) plus how
  // far the body is from the canvas. That distance is measured from the mark, only while the stage
  // stands still (a measure is a frame late while it moves): the mark's place less the canvas's own,
  // both measured the same way.
  const off = useSharedValue<{ x: number; y: number } | null>(null);
  const lastScale = useSharedValue(-1);
  useAnimatedReaction(
    () => [t.get(), scale.get(), discY.get()] as const,
    ([, s, y]) => {
      const still = Math.abs(s - lastScale.get()) < 1e-4;
      lastScale.set(s);
      // Found once, while the stage stands still: measured again it would shake with the float.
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
  const center = useDerivedValue(() => {
    const o = off.get();
    return o ? vec(o.x, discY.get() + o.y) : vec(width / 2, height * 0.3);
  });
  const irisRot = useDerivedValue(() => [{ rotate: t.get() * TAU * TURNS.iris }]);
  const vignetteR = Math.max(width, height) * 0.75;
  return (
    <Reanimated.View ref={self} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        <Rect x={0} y={0} width={width} height={height}>
          <RadialGradient c={center} r={height * 0.7} colors={[...P.base]} />
        </Rect>
        {P.blobs.map((b, i) => (
          <Blob key={b.color} t={t} turns={TURNS.blobs[i] ?? 3} blob={b} k={k} index={i} />
        ))}
        <Group origin={center} transform={irisRot} opacity={P.irisOpacity}>
          {/* Wider than the screen's diagonal from wherever it turns: no edge shows, under the
              drawer down to the list's end either. */}
          <Circle c={center} r={Math.hypot(width, height)}>
            <SweepGradient c={center} colors={[...P.iris]} />
          </Circle>
        </Group>
        {Array.from({ length: MOTES }, (_, i) => (
          <Mote
            key={i}
            t={t}
            index={i}
            cx={width / 2}
            top={height * MOTES_FROM}
            k={k}
            color={P.mote}
            glow={P.moteGlow}
          />
        ))}
        <Rect x={0} y={0} width={width} height={height} opacity={P.grain} blendMode="overlay">
          <FractalNoise freqX={0.9} freqY={0.9} octaves={2} />
        </Rect>
        <Rect x={0} y={0} width={width} height={height}>
          <RadialGradient c={center} r={vignetteR} colors={[...P.vignette]} positions={[0.55, 1]} />
        </Rect>
      </Canvas>
    </Reanimated.View>
  );
}

// The rings' canvas, drawn in the capsule's own stage (CapsuleStage → behind: under the same
// float, move and scale, in the same frame): the breathing glow, the shimmering ring and the rings
// leaving the capsule's ring, round its centre. `disc` is the capsule's round with its ring.
export const AURA_RINGS_ROOM = 2.8;
export function AuraRings({ look, disc }: { look: AuraLook; disc: number }) {
  const t = useAuraClock();
  const side = disc * AURA_RINGS_ROOM;
  const P = AURA_BACKDROP[look];
  const center = useSharedValue(vec(side / 2, side / 2));
  const r = useSharedValue(disc / 2);
  const shimmerRot = useDerivedValue(() => [{ rotate: t.get() * TAU * TURNS.shimmer }]);
  const glowR = useDerivedValue(
    () => (disc / 2) * 1.65 * (1 + 0.08 * Math.sin(t.get() * TAU * TURNS.breath)),
  );
  const glowOpacity = useDerivedValue(() => 0.85 + 0.15 * Math.sin(t.get() * TAU * TURNS.breath));
  return (
    <Canvas style={{ width: side, height: side }}>
      <Circle c={center} r={glowR} opacity={glowOpacity}>
        <RadialGradient c={center} r={glowR} colors={[...P.glow]} positions={[0, 0.3, 0.6, 1]} />
      </Circle>
      <Group origin={center} transform={shimmerRot} opacity={P.shimmerOpacity}>
        <Circle c={center} r={(disc / 2) * 1.1} style="stroke" strokeWidth={(disc / 2) * 0.17}>
          <SweepGradient c={center} colors={[...P.shimmer]} />
          <Blur blur={6} />
        </Circle>
      </Group>
      {RIPPLES.map((at) => (
        <Ripple key={at} t={t} at={at} center={center} r={r} color={P.ripple} />
      ))}
    </Canvas>
  );
}

// A colour cloud: a soft round drifting on its own ellipse.
function Blob({
  t,
  turns,
  blob,
  k,
  index,
}: {
  t: SharedValue<number>;
  turns: number;
  blob: (typeof AURA_BACKDROP)[AuraLook]['blobs'][number];
  k: number;
  index: number;
}) {
  const c = useDerivedValue(() => {
    const a = t.get() * TAU * turns + index;
    return vec((blob.x + 40 * Math.cos(a)) * k, (blob.y + 34 * Math.sin(a * 1.3)) * k);
  });
  const radius = useDerivedValue(() => blob.r * k * (1 + 0.1 * Math.sin(t.get() * TAU * turns)));
  return (
    <Circle c={c} r={radius}>
      <RadialGradient c={c} r={radius} colors={[blob.color, `${blob.color}00`]} />
    </Circle>
  );
}

// A ring leaving the capsule's ring and fading as it goes out.
function Ripple({
  t,
  at,
  center,
  r,
  color,
}: {
  t: SharedValue<number>;
  at: number;
  center: SharedValue<{ x: number; y: number }>;
  r: SharedValue<number>;
  color: string;
}) {
  const p = useDerivedValue(() => (t.get() * TURNS.ripple + at) % 1);
  const radius = useDerivedValue(() => r.get() * (1 + RIPPLE_OUT * p.get()));
  const opacity = useDerivedValue(() => 0.95 * (1 - p.get()));
  return (
    <Group opacity={opacity}>
      <Circle c={center} r={radius} style="stroke" strokeWidth={6} color={color}>
        <Blur blur={6} />
      </Circle>
      <Circle c={center} r={radius} style="stroke" strokeWidth={3} color={color} />
    </Group>
  );
}

// A mote of light rising from under the capsule and drifting aside.
function Mote({
  t,
  index,
  cx,
  top,
  k,
  color,
  glow,
}: {
  t: SharedValue<number>;
  index: number;
  cx: number;
  // Where they rise from on the screen; fixed, so that moving the drawer never moves them.
  top: number;
  k: number;
  color: string;
  glow: string;
}) {
  const turns = 5 + (index % 4) * 2;
  const x0 = cx + (((index * 73) % 350) - 175) * k;
  const y0 = (60 + ((index * 37) % 200)) * k;
  const dx = ((index % 5) - 2) * 14 * k;
  const size = (2 + (index % 3) * 1.5) / 2;
  const p = useDerivedValue(() => (t.get() * turns + index / MOTES) % 1);
  const c = useDerivedValue(() => vec(x0 + dx * p.get(), top + y0 - 260 * k * p.get()));
  const opacity = useDerivedValue(() => {
    const v = p.get();
    return v < 0.15 ? v / 0.15 : v > 0.85 ? (1 - v) / 0.15 : 1;
  });
  return (
    <Group opacity={opacity}>
      <Circle c={c} r={size * 3} color={glow}>
        <Blur blur={4} />
      </Circle>
      <Circle c={c} r={size} color={color} />
    </Group>
  );
}
