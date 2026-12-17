import type { GiftTier } from '@shared/gifts.ts';
import {
  Blur,
  Canvas,
  Circle,
  LinearGradient,
  RadialGradient,
  Rect,
  SweepGradient,
  vec,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { loopMove } from '@/components/capsulePlayer/loopKit';
import { NativeLoop } from '@/components/capsulePlayer/NativeLoop';
import { GECIT, GECIT_EDGE, TIER_GLOW } from '@/theme/gifts';

// The opened card's ground (tuval "Paket açılışı zemin", E · Geçit; the owner's call, 27 Kasım): a
// dark ground, a vortex of tilted rings turning both ways behind the card, streaks of light
// rushing out of its middle, a pillar of light through it, a breathing flare and rings pulsing
// out, in the card's tier colours; the rarer the card, the more of each (GECIT → level). Round the
// card's resting middle (`cx`, `cy`: the card's place is a constant of the board, nothing is
// measured). Every part is drawn once (a still Skia canvas of its own, or a view) and moved by the
// player's clock (NativeLoop; docs/decisions/kapsul-hareket-yontemi.md): while it plays nothing is
// drawn again and nothing runs in JavaScript (it was one canvas over the whole screen, drawn
// again every frame, till 10 Aralık). Each motion a whole number of its turns in CYCLE_MS. Still
// with reduce motion, held while the screen is not on top (NativeLoop).
const CYCLE_MS = 60_000;
// The board's numbers (390 wide), times the phone's share `s`.
const STREAKS = [12, 24, 38, 56] as const;
const STREAK = { from: 30, run: 490, reach: 520, peak: 0.2, line: 1.5 } as const;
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
// A ring is soft: drawn at a share of its size and scaled up (a texture of its whole size, four of
// them, is tens of megabytes).
const RING_DRAWN = 0.5;
const PULSES = [0, 0, 2, 3] as const;
const PULSE = { size: 420, turns: 15, from: 0.6, to: 1.7, rise: 0.25, room: 24 } as const;
const FLARE = [260, 340, 420, 520] as const;
const FLARE_TURNS = 15;
const PILLAR = [0, 40, 70, 110] as const;
const PILLAR_TURNS = 20;
const PILLAR_ROOM = 12;

type Streak = { deg: number; len: number; turns: number; at: number };

// The streaks of one colour: every third one.
function streaksOf(count: number, group: number, s: number): Streak[] {
  const out: Streak[] = [];
  for (let i = group; i < count; i += 3) {
    out.push({
      deg: (i * 137.5) % 360,
      len: (30 + (i % 4) * 18) * s,
      turns: Math.round(60 / (1.4 + (i % 5) * 0.35)),
      at: ((i * 0.23) % 2.5) / 2.5,
    });
  }
  return out;
}

// A motion that is `at` of its round ahead starts the rest of the round late.
const ahead = (ms: number, at: number) => ((1 - at) % 1) * ms;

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
  const { deep, light, level } = GECIT[tier];
  const [a, b] = TIER_GLOW[tier];
  const colours = [b, light, a] as const;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Canvas style={StyleSheet.absoluteFill}>
        <Rect x={0} y={0} width={width} height={height}>
          <RadialGradient
            c={vec(cx, cy)}
            r={Math.max(width, height) * 0.6}
            colors={[deep, GECIT_EDGE]}
          />
        </Rect>
      </Canvas>
      {colours.map((colour, g) =>
        streaksOf(STREAKS[level], g, s).map((st, i) => (
          <StreakLine key={`${g}-${i}`} streak={st} cx={cx} cy={cy} s={s} colour={colour} />
        )),
      )}
      {VORTEX.slice(0, level + 1).map((v, i) => (
        <VortexRing
          key={i}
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
          cx={cx}
          cy={cy}
          at={i / PULSES[level]}
          size={PULSE.size * s}
          light={light}
          glow={a}
        />
      ))}
      {PILLAR[level] > 0 ? (
        <Pillar cx={cx} w={PILLAR[level] * s} height={height} glow={a} light={light} />
      ) : null}
      <Flare cx={cx} cy={cy} size={FLARE[level] * s} a={a} b={b} light={light} />
    </View>
  );
}

// A streak runs out from near the middle, growing as it goes, coming up out of the middle and
// fading toward the edge (the board's radial fade, read at the streak's foot).
function StreakLine({
  streak,
  cx,
  cy,
  s,
  colour,
}: {
  streak: Streak;
  cx: number;
  cy: number;
  s: number;
  colour: string;
}) {
  const line = STREAK.line * s;
  const move = useMemo(() => {
    const ms = CYCLE_MS / streak.turns;
    // Where in its run its foot is at the fade's peak.
    const peak = (STREAK.peak * STREAK.reach - STREAK.from) / STREAK.run;
    const foot = (v: number) => (STREAK.from + STREAK.run * v) * s;
    const grown = (v: number) => 0.2 + 1.4 * v;
    return loopMove({
      ms,
      ease: 'linear',
      times: [0, peak, 1],
      delay: ahead(ms, streak.at),
      origin: [0, line / 2],
      x: [foot(0), foot(peak), foot(1)],
      scaleX: [grown(0), grown(peak), grown(1)],
      opacity: [STREAK.from / STREAK.reach / STREAK.peak, 1, 0],
    });
  }, [streak, s, line]);
  return (
    <View
      style={{
        position: 'absolute',
        left: cx,
        top: cy,
        width: 0,
        height: 0,
        transform: [{ rotate: `${streak.deg}deg` }],
      }}
    >
      <NativeLoop
        move={move}
        style={{ position: 'absolute', left: 0, top: -line / 2, width: streak.len, height: line }}
      >
        <View
          style={{
            width: streak.len,
            height: line,
            borderRadius: line / 2,
            backgroundColor: colour,
          }}
        />
      </NativeLoop>
    </View>
  );
}

// A ring of the vortex: a soft band with three lights in it, lying back, turning.
function VortexRing({
  cx,
  cy,
  size,
  from,
  turns,
  ink,
  light,
}: {
  cx: number;
  cy: number;
  size: number;
  from: number;
  turns: number;
  ink: string;
  light: string;
}) {
  const move = useMemo(
    () =>
      loopMove({
        ms: CYCLE_MS / Math.abs(turns),
        ease: 'linear',
        times: [0, 1],
        origin: [size / 2, size / 2],
        rotate: [from, from + (turns < 0 ? -360 : 360)],
      }),
    [size, from, turns],
  );
  const drawn = size * RING_DRAWN;
  const c = vec(drawn / 2, drawn / 2);
  const clear = `${ink}00`;
  return (
    <View
      style={{
        position: 'absolute',
        left: cx - size / 2,
        top: cy - size / 2,
        width: size,
        height: size,
        transform: [{ scaleY: TILT }],
      }}
    >
      <NativeLoop move={move} style={{ width: size, height: size }}>
        <View
          style={{
            width: drawn,
            height: drawn,
            transformOrigin: [0, 0, 0],
            transform: [{ scale: 1 / RING_DRAWN }],
          }}
        >
          <Canvas style={{ width: drawn, height: drawn }}>
            <Circle c={c} r={drawn * 0.38} style="stroke" strokeWidth={drawn * 0.12}>
              <SweepGradient
                c={c}
                colors={[clear, `${ink}CC`, clear, `${light}99`, clear, `${ink}CC`, clear]}
                positions={[0, 60 / 360, 120 / 360, 200 / 360, 260 / 360, 320 / 360, 1]}
              />
              <Blur blur={drawn * 0.012} />
            </Circle>
          </Canvas>
        </View>
      </NativeLoop>
    </View>
  );
}

// A ring pulsing out of the middle: it grows in, then fades as it widens.
function Pulse({
  cx,
  cy,
  at,
  size,
  light,
  glow,
}: {
  cx: number;
  cy: number;
  at: number;
  size: number;
  light: string;
  glow: string;
}) {
  const side = size + PULSE.room * 2;
  const move = useMemo(() => {
    const ms = CYCLE_MS / PULSE.turns;
    const span = PULSE.to - PULSE.from;
    return loopMove({
      ms,
      ease: 'linear',
      times: [0, PULSE.rise, 1],
      delay: ahead(ms, at),
      origin: [side / 2, side / 2],
      scale: [PULSE.from, PULSE.from + span * PULSE.rise, PULSE.to],
      opacity: [0, 1, 0],
    });
  }, [at, side]);
  return (
    <NativeLoop
      move={move}
      style={{
        position: 'absolute',
        left: cx - side / 2,
        top: cy - side / 2,
        width: side,
        height: side,
      }}
    >
      <Canvas style={{ width: side, height: side }}>
        <Circle
          cx={side / 2}
          cy={side / 2}
          r={size / 2}
          style="stroke"
          strokeWidth={10}
          color={`${glow}55`}
        >
          <Blur blur={8} />
        </Circle>
        <Circle
          cx={side / 2}
          cy={side / 2}
          r={size / 2}
          style="stroke"
          strokeWidth={2}
          color={`${light}88`}
        />
      </Canvas>
    </NativeLoop>
  );
}

// The pillar of light through the card, top to foot, breathing wider and brighter.
function Pillar({
  cx,
  w,
  height,
  glow,
  light,
}: {
  cx: number;
  w: number;
  height: number;
  glow: string;
  light: string;
}) {
  const side = w + PILLAR_ROOM * 2;
  const move = useMemo(
    () =>
      loopMove({
        ms: CYCLE_MS / PILLAR_TURNS,
        ease: 'sine',
        origin: [side / 2, 0],
        scaleX: [1, 1.25, 1],
        opacity: [0.55, 1, 0.55],
      }),
    [side],
  );
  return (
    <NativeLoop
      move={move}
      style={{ position: 'absolute', left: cx - side / 2, top: 0, width: side, height }}
    >
      <Canvas style={{ width: side, height }}>
        <Rect x={PILLAR_ROOM} y={0} width={w} height={height}>
          <LinearGradient
            start={vec(PILLAR_ROOM, 0)}
            end={vec(PILLAR_ROOM + w, 0)}
            colors={[`${glow}00`, `${glow}55`, `${light}88`, `${glow}55`, `${glow}00`]}
          />
          <Blur blur={6} />
        </Rect>
      </Canvas>
    </NativeLoop>
  );
}

// The flare behind the card: light in the middle, the tier's colours round it, breathing.
function Flare({
  cx,
  cy,
  size,
  a,
  b,
  light,
}: {
  cx: number;
  cy: number;
  size: number;
  a: string;
  b: string;
  light: string;
}) {
  const move = useMemo(
    () =>
      loopMove({
        ms: CYCLE_MS / FLARE_TURNS,
        ease: 'sine',
        origin: [size / 2, size / 2],
        scale: [0.9, 1.1, 0.9],
        opacity: [0.7, 1, 0.7],
      }),
    [size],
  );
  const c = vec(size / 2, size / 2);
  return (
    <NativeLoop
      move={move}
      style={{
        position: 'absolute',
        left: cx - size / 2,
        top: cy - size / 2,
        width: size,
        height: size,
      }}
    >
      <Canvas style={{ width: size, height: size }}>
        <Circle c={c} r={size / 2}>
          <RadialGradient
            c={c}
            r={size / 2}
            colors={[light, `${a}AA`, `${b}44`, `${b}00`]}
            positions={[0, 0.3, 0.6, 1]}
          />
        </Circle>
      </Canvas>
    </NativeLoop>
  );
}
