import type { WholeCurve, WholeMove } from '../../theme/capsuleSkia';
import { bezier } from '../../theme/launchMotion';

// A motion that goes on for ever, as the native player reads it (NativeLoop.tsx, NativeScene.tsx;
// skall-glass → Move): each property's values over one period, sampled; the player reads the
// samples in a straight line between them, so an eased stretch is cut into CUTS pieces.

// A name, or a cubic bezier's four numbers (the motion sheet's curves: theme/aura.ts → MOTION.curves).
export type LoopEase =
  'linear' | 'io' | 'sine' | 'easeIo' | 'quad' | readonly [number, number, number, number];

const EASE: Record<Exclude<LoopEase, readonly number[]>, (u: number) => number> = {
  linear: (u) => u,
  // CSS's ease-in-out.
  io: (u) => bezier(0.42, 0, 0.58, 1, u),
  sine: (u) => 0.5 - 0.5 * Math.cos(Math.PI * u),
  quad: (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u)),
  // React Native's Easing.inOut(Easing.ease): CSS's ease-in, there and mirrored back.
  easeIo: (u) =>
    u < 0.5 ? bezier(0.42, 0, 1, 1, 2 * u) / 2 : 1 - bezier(0.42, 0, 1, 1, 2 * (1 - u)) / 2,
};
const CUTS = 8;
const r5 = (v: number) => Math.round(v * 1e5) / 1e5;

// `values` at `times` (0 … 1, the first 0 and the last 1), each stretch eased; `phase` (0 … 1 of
// the period) starts it that much late: what a delay before a loop is on a clock every drawing
// shares. `by` multiplies the values (degrees to radians, scene units to points).
export function keyed(
  times: readonly number[],
  values: readonly number[],
  ease: LoopEase = 'io',
  phase = 0,
  by = 1,
): WholeCurve {
  const e =
    typeof ease === 'string'
      ? EASE[ease]
      : (u: number) => bezier(ease[0], ease[1], ease[2], ease[3], u);
  const at = (p: number): number => {
    for (let i = 0; i < times.length - 1; i++) {
      const a = times[i] ?? 0;
      const b = times[i + 1] ?? 1;
      if (p <= b || i === times.length - 2) {
        const u = b > a ? Math.min(1, Math.max(0, (p - a) / (b - a))) : 1;
        const from = values[i] ?? 0;
        const to = values[i + 1] ?? from;
        return (from + (to - from) * e(u)) * by;
      }
    }
    return (values[0] ?? 0) * by;
  };
  const cuts: number[] = [];
  for (let i = 0; i < times.length - 1; i++) {
    const a = times[i] ?? 0;
    const b = times[i + 1] ?? 1;
    const flat = values[i] === values[i + 1];
    const n = flat || ease === 'linear' ? 1 : CUTS;
    for (let k = 0; k < n; k++) cuts.push(a + ((b - a) * k) / n);
  }
  const shift = ((phase % 1) + 1) % 1;
  const points = new Map<number, number>();
  for (const p of cuts) points.set(r5((p + shift) % 1), r5(at(p)));
  if (shift === 0) {
    // As keyed: a turn from 0 to 360 ends where it began without its numbers being the same.
    points.set(0, r5((values[0] ?? 0) * by));
    points.set(1, r5((values[values.length - 1] ?? 0) * by));
  } else {
    const ends = r5(at((1 - shift) % 1));
    points.set(0, ends);
    points.set(1, ends);
  }
  const input = [...points.keys()].sort((a, b) => a - b);
  return { input, output: input.map((t) => points.get(t) ?? 0) };
}

const RAD = Math.PI / 180;

export type LoopSpec = {
  // One period.
  ms: number;
  // What a turn and a scale go round, in the moved thing's own points (its top left 0, 0).
  origin?: readonly [number, number];
  times?: readonly number[];
  ease?: LoopEase;
  // Starts this late (ms).
  delay?: number;
  // In points.
  x?: readonly number[];
  y?: readonly number[];
  // In degrees.
  rotate?: readonly number[];
  scale?: readonly number[];
  scaleX?: readonly number[];
  scaleY?: readonly number[];
  opacity?: readonly number[];
};

const THERE_AND_BACK = [0, 0.5, 1] as const;

// A loop's move. Without `times` the values are there and back (three values) over the period.
export function loopMove(spec: LoopSpec): WholeMove {
  const times = spec.times ?? THERE_AND_BACK;
  const phase = spec.delay ? spec.delay / spec.ms : 0;
  const c = (v: readonly number[] | undefined, by = 1) =>
    v ? keyed(times, v, spec.ease ?? 'io', phase, by) : null;
  return {
    ms: spec.ms,
    ox: spec.origin?.[0] ?? 0,
    oy: spec.origin?.[1] ?? 0,
    tx: c(spec.x),
    ty: c(spec.y),
    rotate: c(spec.rotate, RAD),
    scale: c(spec.scale),
    sx: c(spec.scaleX),
    sy: c(spec.scaleY),
    skewX: null,
    opacity: c(spec.opacity),
  };
}

// A value going from `a` to `b` and back, `ms` each way.
export function swing(a: number, b: number): readonly [number, number, number] {
  return [a, b, a];
}
