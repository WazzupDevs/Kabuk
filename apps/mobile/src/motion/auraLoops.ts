import { keyed, loopMove } from '@/components/capsulePlayer/loopKit';
import { colorAndOpacity } from '@/theme/contrast';
import type { WholeMove } from '@/theme/capsuleSkia';

// Kapsülünü süsle's ground and rings as the native player moves them (AuraBackdrop.tsx): each
// thing is a picture made once, and its move here carries, turns, scales and fades it. Every move
// is a whole number of turns of the old one clock (CYCLE_MS), with the phase it had on it.
export const CYCLE_MS = 60_000;
const TAU = Math.PI * 2;
// How many times each motion goes round in one cycle.
export const TURNS = { blobs: [4, 3, 2, 5], iris: 2, breath: 12, shimmer: 6, ripple: 10 } as const;
// The rings: four, a quarter of a ring's run apart (RIPPLE_OUT below).
export const RIPPLES = [0, 0.25, 0.5, 0.75] as const;
// Out to 2.2 times the capsule's ring (the board's), fading as they go.
const RIPPLE_OUT = 1.2;
export const MOTES = 18;

const STILL: Omit<WholeMove, 'ms'> = {
  ox: 0,
  oy: 0,
  tx: null,
  ty: null,
  rotate: null,
  scale: null,
  sx: null,
  sy: null,
  skewX: null,
  opacity: null,
};
// A cosine over one period, as keyed values: 1 → −1 → 1 on a sine ease.
const HALF = [0, 0.5, 1] as const;
const COS = [1, -1, 1] as const;

// A colour cloud drifts on its own ellipse, across over one turn and up and down 1.3 times as
// fast, swelling a tenth with the turn: two moves, one inside the other (a move has one period).
// `index` is the cloud's place in the list (its phase, in radians), `r` its radius in points.
export function blobMoves(index: number, turns: number, k: number, r: number) {
  const ms = CYCLE_MS / turns;
  return {
    // (y + 34 sin(1.3 a)) k
    outer: {
      ...STILL,
      ms: Math.round(ms / 1.3),
      ty: keyed(HALF, COS, 'sine', 0.25 - (1.3 * index) / TAU, 34 * k),
    } satisfies WholeMove,
    // (x + 40 cos(a)) k, and the radius (1 + 0.1 sin) about the cloud's middle.
    inner: {
      ...STILL,
      ms,
      ox: r,
      oy: r,
      tx: keyed(HALF, COS, 'sine', -index / TAU, 40 * k),
      scale: keyed(HALF, [1.1, 0.9, 1.1], 'sine', 0.25),
    } satisfies WholeMove,
  };
}

// A run that ends away from where it begins (a mote's rise, a ring's way out): it comes back to its
// start in the last thousandth of the period, while the thing is faded out.
const RUN = [0, 0.9985, 0.9995, 1] as const;

// A mote of light rising from under the capsule and drifting aside: where it starts (its middle,
// from the screen's middle and the motes' line), how big it is, and its move.
export function mote(index: number, k: number) {
  const turns = 5 + (index % 4) * 2;
  const ms = CYCLE_MS / turns;
  const phase = -index / MOTES;
  const dx = ((index % 5) - 2) * 14 * k;
  return {
    x: (((index * 73) % 350) - 175) * k,
    y: (60 + ((index * 37) % 200)) * k,
    size: (2 + (index % 3) * 1.5) / 2,
    move: {
      ...STILL,
      ms,
      tx: keyed(RUN, [0, 0.9985, 0, 0], 'linear', phase, dx),
      ty: keyed(RUN, [0, 0.9985, 0, 0], 'linear', phase, -260 * k),
      opacity: keyed([0, 0.15, 0.85, 1], [0, 1, 1, 0], 'linear', phase),
    } satisfies WholeMove,
  };
}

export const IRIS_TURN = loopMove({
  ms: CYCLE_MS / TURNS.iris,
  times: [0, 1],
  ease: 'linear',
  rotate: [0, 360],
});

// The glow breathes (its radius 1 ± 0.08, its strength 0.85 ± 0.15, together) about its middle.
export function glowMove(half: number): WholeMove {
  const ms = CYCLE_MS / TURNS.breath;
  return loopMove({
    ms,
    origin: [half, half],
    ease: 'sine',
    delay: ms / 4,
    scale: [1.08, 0.92, 1.08],
    opacity: [1, 0.7, 1],
  });
}

export function shimmerMove(half: number): WholeMove {
  return loopMove({
    ms: CYCLE_MS / TURNS.shimmer,
    origin: [half, half],
    times: [0, 1],
    ease: 'linear',
    rotate: [0, 360],
  });
}

// The ring's picture is drawn this many times the capsule's ring, about the middle of its way out:
// its line is scaled with it, thinner than drawn at the start and thicker at the end.
export const RIPPLE_DRAWN = 1.4;
// A ring leaving the capsule's ring and fading as it goes out; `at` is where on its way it starts.
// It is back at the start, faded out, before it shows again.
export function rippleMove(at: number, half: number): WholeMove {
  const from = 1 / RIPPLE_DRAWN;
  const to = (1 + RIPPLE_OUT) / RIPPLE_DRAWN;
  return {
    ...STILL,
    ms: CYCLE_MS / TURNS.ripple,
    ox: half,
    oy: half,
    scale: keyed(RUN, [from, from + (to - from) * 0.9985, from, from], 'linear', -at),
    opacity: keyed([0, 0.9985, 0.9999, 1], [0.95, 0, 0, 0.95], 'linear', -at),
  };
}

function faded(rgba: string, by: number): string {
  const { color, opacity } = colorAndOpacity(rgba);
  const hex = (v: number) =>
    Math.round(Math.min(255, Math.max(0, v)))
      .toString(16)
      .padStart(2, '0');
  const [r = 0, g = 0, b = 0] = (color.match(/\d+/g) ?? []).map(Number);
  return `#${hex(r)}${hex(g)}${hex(b)}${hex(opacity * by * 255)}`;
}

const pct = (v: number) => `${Math.round(v * 10000) / 100}%`;

// A round whose strength at each distance from its middle is given, as a gradient a view draws
// (theme/gradient.ts → gradientStyle): `stops` are [share of the box's half, strength 0 … 1].
function round(rgba: string, stops: readonly (readonly [number, number])[]): string {
  return `radial-gradient(closest-side, ${stops.map(([at, a]) => `${faded(rgba, a)} ${pct(at)}`).join(', ')})`;
}

// How far past its edge a blurred thing still shows, in blurs.
const REACH = 3;

// A disc of radius `r` under a blur of `blur` (Skia's Blur: a Gaussian of that sigma): its strength
// at each distance from the middle, summed over the disc once.
const discs = new Map<string, readonly (readonly [number, number])[]>();
function blurredDisc(r: number, blur: number): readonly (readonly [number, number])[] {
  const key = `${r}:${blur}`;
  const hit = discs.get(key);
  if (hit) return hit;
  const reach = r + REACH * blur;
  const h = 0.5;
  const n = 12;
  const made: [number, number][] = [];
  for (let j = 0; j <= n; j++) {
    const d = (reach * j) / n;
    let sum = 0;
    for (let x = -r + h / 2; x < r; x += h) {
      for (let y = -r + h / 2; y < r; y += h) {
        if (x * x + y * y > r * r) continue;
        sum += Math.exp(-((x - d) * (x - d) + y * y) / (2 * blur * blur));
      }
    }
    made.push([j / n, j === n ? 0 : Math.min(1, (sum * h * h) / (TAU * blur * blur))]);
  }
  discs.set(key, made);
  return made;
}

// A mote's glow: a disc of `r` in `rgba` under a blur of `blur`. `half` is the half of its box.
export function glowDisc(rgba: string, r: number, blur: number): { half: number; css: string } {
  return { half: r + REACH * blur, css: round(rgba, blurredDisc(r, blur)) };
}

// Abramowitz and Stegun 7.1.26.
function erf(x: number): number {
  const s = x < 0 ? -1 : 1;
  const v = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * v);
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-v * v);
  return s * y;
}

// A ring of radius `r` as the old canvas drew it: a line of `soft` under a blur of `blur`, and a
// crisp line of `line` over it, both in `rgba`. One round picture; `half` is the half of its box.
export function ringPicture(
  rgba: string,
  r: number,
  line: number,
  soft: number,
  blur: number,
): { half: number; css: string } {
  const reach = soft / 2 + REACH * blur;
  const half = r + reach;
  const edge = line / 2;
  const under = (d: number) =>
    0.5 * (erf((d + soft / 2) / (blur * Math.SQRT2)) - erf((d - soft / 2) / (blur * Math.SQRT2)));
  // The crisp line's edge is a quarter of a point wide: a hard step in a gradient is jagged.
  const over = (d: number) => Math.min(1, Math.max(0, (edge + 0.125 - Math.abs(d)) / 0.25));
  const { opacity } = colorAndOpacity(rgba);
  // One colour over itself: the two strengths together, as a share of the colour's own.
  const both = (d: number) =>
    (1 - (1 - opacity * under(d)) * (1 - opacity * over(d))) / (opacity || 1);
  const side = [reach, reach * 0.72, reach * 0.52, reach * 0.38, reach * 0.26, reach * 0.16];
  const near = [edge + 0.5, edge + 0.125, edge - 0.125];
  const ds = [
    ...side.map((d) => -d),
    ...near.map((d) => -d),
    0,
    ...near.reverse(),
    ...side.reverse(),
  ];
  return {
    half,
    css: round(
      rgba,
      ds.map((d, i) => [(r + d) / half, i === 0 || i === ds.length - 1 ? 0 : both(d)] as const),
    ),
  };
}
