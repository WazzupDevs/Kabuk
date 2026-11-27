import type { GiftTier } from '@shared/gifts.ts';
import {
  Blur,
  Canvas,
  Circle,
  Group,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Skia,
  SweepGradient,
  vec,
} from '@shopify/react-native-skia';
import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import {
  cancelAnimation,
  Easing,
  type SharedValue,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { GECIT, GECIT_EDGE, TIER_GLOW } from '@/theme/gifts';

// The opened card's ground (tuval "Paket açılışı zemin", E · Geçit; the owner's call, 27 Kasım): a
// dark ground, a vortex of tilted rings turning both ways behind the card, streaks of light
// rushing out of its middle, a pillar of light through it, a breathing flare and rings pulsing
// out, in the card's tier colours; the rarer the card, the more of each (GECIT → level). One Skia
// canvas over the whole screen, round the card's resting middle (`cx`, `cy`: the card's place is
// a constant of the board, nothing is measured). One clock (CYCLE_MS) moves everything, each
// motion a whole number of its turns. Still with reduce motion, held while the screen is not on
// top (useLoopActive).
const CYCLE_MS = 60_000;
const TAU = Math.PI * 2;
// The board's numbers (390 wide), times the phone's share `s`.
const STREAKS = [12, 24, 38, 56] as const;
const STREAK = { from: 30, run: 490, reach: 520 } as const;
// Each ring of the vortex: its size, where its light starts (°) and its turns a cycle (− the
// other way); Efsanevi's turn faster.
const VORTEX = [
  { size: 640, from: 0, turns: 3, fast: 4 },
  { size: 520, from: 90, turns: -4, fast: -5 },
  { size: 420, from: 200, turns: 6, fast: 8 },
  { size: 760, from: 40, turns: -2, fast: -3 },
] as const;
// The vortex lies back (rotateX 62° on the board): its height is this share of its width.
const TILT = 0.47;
const PULSES = [0, 0, 2, 3] as const;
const PULSE = { size: 420, turns: 15, from: 0.6, to: 1.7, rise: 0.25 } as const;
const FLARE = [260, 340, 420, 520] as const;
const FLARE_TURNS = 15;
const PILLAR = [0, 40, 70, 110] as const;
const PILLAR_TURNS = 20;

function useGecitClock(): SharedValue<number> {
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

type Streak = { cos: number; sin: number; len: number; turns: number; at: number };

// The streaks of one colour: every third one, as one path.
function streaksOf(count: number, group: number, s: number): Streak[] {
  const out: Streak[] = [];
  for (let i = group; i < count; i += 3) {
    const a = (((i * 137.5) % 360) * Math.PI) / 180;
    out.push({
      cos: Math.cos(a),
      sin: Math.sin(a),
      len: (30 + (i % 4) * 18) * s,
      turns: Math.round(60 / (1.4 + (i % 5) * 0.35)),
      at: ((i * 0.23) % 2.5) / 2.5,
    });
  }
  return out;
}

export function GecitGround({
  tier,
  cx,
  cy,
  s,
}: {
  tier: GiftTier;
  // The card's middle on the screen, at rest.
  cx: number;
  cy: number;
  s: number;
}) {
  const { width, height } = useWindowDimensions();
  const t = useGecitClock();
  const { deep, light, level } = GECIT[tier];
  const [a, b] = TIER_GLOW[tier];
  const c = vec(cx, cy);
  const colours = [b, light, a] as const;
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Rect x={0} y={0} width={width} height={height}>
        <RadialGradient c={c} r={Math.max(width, height) * 0.6} colors={[deep, GECIT_EDGE]} />
      </Rect>
      {colours.map((colour, g) => (
        <Streaks
          key={g}
          t={t}
          streaks={streaksOf(STREAKS[level], g, s)}
          cx={cx}
          cy={cy}
          s={s}
          colour={colour}
        />
      ))}
      {VORTEX.slice(0, level + 1).map((v, i) => (
        <VortexRing
          key={i}
          t={t}
          cx={cx}
          cy={cy}
          size={v.size * s}
          from={v.from}
          turns={level === 3 ? v.fast : v.turns}
          ink={i % 2 ? b : a}
          light={light}
        />
      ))}
      {Array.from({ length: PULSES[level] }, (_, i) => (
        <Pulse
          key={i}
          t={t}
          cx={cx}
          cy={cy}
          at={i / PULSES[level]}
          size={PULSE.size * s}
          light={light}
          glow={a}
        />
      ))}
      {PILLAR[level] > 0 ? (
        <Pillar t={t} cx={cx} w={PILLAR[level] * s} height={height} glow={a} light={light} />
      ) : null}
      <Flare t={t} cx={cx} cy={cy} size={FLARE[level] * s} a={a} b={b} light={light} />
    </Canvas>
  );
}

// One colour's streaks: each runs out from near the middle, growing as it goes; the radial
// gradient fades them in from the middle and out toward the edge.
function Streaks({
  t,
  streaks,
  cx,
  cy,
  s,
  colour,
}: {
  t: SharedValue<number>;
  streaks: Streak[];
  cx: number;
  cy: number;
  s: number;
  colour: string;
}) {
  const path = useDerivedValue(() => {
    const p = Skia.Path.Make();
    for (const st of streaks) {
      const v = (t.get() * st.turns + st.at) % 1;
      const r1 = (STREAK.from + STREAK.run * v) * s;
      const r2 = r1 + st.len * (0.2 + 1.4 * v);
      p.moveTo(cx + st.cos * r1, cy + st.sin * r1);
      p.lineTo(cx + st.cos * r2, cy + st.sin * r2);
    }
    return p;
  });
  return (
    <Path path={path} style="stroke" strokeWidth={1.5 * s} strokeCap="round">
      <RadialGradient
        c={vec(cx, cy)}
        r={STREAK.reach * s}
        colors={[`${colour}00`, colour, `${colour}00`]}
        positions={[0, 0.2, 1]}
      />
    </Path>
  );
}

// A ring of the vortex: a soft band with three lights in it, lying back, turning.
function VortexRing({
  t,
  cx,
  cy,
  size,
  from,
  turns,
  ink,
  light,
}: {
  t: SharedValue<number>;
  cx: number;
  cy: number;
  size: number;
  from: number;
  turns: number;
  ink: string;
  light: string;
}) {
  const c = vec(cx, cy);
  const turn = useDerivedValue(() => [{ rotate: (from * Math.PI) / 180 + t.get() * turns * TAU }]);
  const clear = `${ink}00`;
  return (
    <Group origin={c} transform={[{ scaleY: TILT }]}>
      <Group origin={c} transform={turn}>
        <Circle c={c} r={size * 0.38} style="stroke" strokeWidth={size * 0.12}>
          <SweepGradient
            c={c}
            colors={[clear, `${ink}CC`, clear, `${light}99`, clear, `${ink}CC`, clear]}
            positions={[0, 60 / 360, 120 / 360, 200 / 360, 260 / 360, 320 / 360, 1]}
          />
          <Blur blur={size * 0.012} />
        </Circle>
      </Group>
    </Group>
  );
}

// A ring pulsing out of the middle: it grows in, then fades as it widens.
function Pulse({
  t,
  cx,
  cy,
  at,
  size,
  light,
  glow,
}: {
  t: SharedValue<number>;
  cx: number;
  cy: number;
  at: number;
  size: number;
  light: string;
  glow: string;
}) {
  const v = useDerivedValue(() => (t.get() * PULSE.turns + at) % 1);
  const r = useDerivedValue(() => (size / 2) * (PULSE.from + (PULSE.to - PULSE.from) * v.get()));
  const opacity = useDerivedValue(() => {
    const p = v.get();
    return p < PULSE.rise ? p / PULSE.rise : 1 - (p - PULSE.rise) / (1 - PULSE.rise);
  });
  return (
    <Group opacity={opacity}>
      <Circle cx={cx} cy={cy} r={r} style="stroke" strokeWidth={10} color={`${glow}55`}>
        <Blur blur={8} />
      </Circle>
      <Circle cx={cx} cy={cy} r={r} style="stroke" strokeWidth={2} color={`${light}88`} />
    </Group>
  );
}

// The pillar of light through the card, top to foot, breathing wider and brighter.
function Pillar({
  t,
  cx,
  w,
  height,
  glow,
  light,
}: {
  t: SharedValue<number>;
  cx: number;
  w: number;
  height: number;
  glow: string;
  light: string;
}) {
  const wave = useDerivedValue(() => 0.5 - 0.5 * Math.cos(t.get() * PILLAR_TURNS * TAU));
  const grow = useDerivedValue(() => [{ scaleX: 1 + 0.25 * wave.get() }]);
  const opacity = useDerivedValue(() => 0.55 + 0.45 * wave.get());
  return (
    <Group origin={vec(cx, 0)} transform={grow} opacity={opacity}>
      <Rect x={cx - w / 2} y={0} width={w} height={height}>
        <LinearGradient
          start={vec(cx - w / 2, 0)}
          end={vec(cx + w / 2, 0)}
          colors={[`${glow}00`, `${glow}55`, `${light}88`, `${glow}55`, `${glow}00`]}
        />
        <Blur blur={6} />
      </Rect>
    </Group>
  );
}

// The flare behind the card: light in the middle, the tier's colours round it, breathing.
function Flare({
  t,
  cx,
  cy,
  size,
  a,
  b,
  light,
}: {
  t: SharedValue<number>;
  cx: number;
  cy: number;
  size: number;
  a: string;
  b: string;
  light: string;
}) {
  const wave = useDerivedValue(() => 0.5 - 0.5 * Math.cos(t.get() * FLARE_TURNS * TAU));
  const r = useDerivedValue(() => (size / 2) * (0.9 + 0.2 * wave.get()));
  const opacity = useDerivedValue(() => 0.7 + 0.3 * wave.get());
  return (
    <Group opacity={opacity}>
      <Circle cx={cx} cy={cy} r={r}>
        <RadialGradient
          c={vec(cx, cy)}
          r={r}
          colors={[light, `${a}AA`, `${b}44`, `${b}00`]}
          positions={[0, 0.3, 0.6, 1]}
        />
      </Circle>
    </Group>
  );
}
