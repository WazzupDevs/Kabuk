// Small builders for hand-made Lottie documents (the Lottie trial's showcase and feature probes,
// docs/decisions/lottie-deneme.md): keyframed values, layers, shape items. Plain bodymovin 5.7
// JSON, nothing renderer specific.
import { kankiLottie } from './kanki.ts';
import type { LottieShape } from './svgLottie.ts';

export type J = Record<string, unknown>;
export type Ease = { o: { x: number[]; y: number[] }; i: { x: number[]; y: number[] } };

// Cubic easings (CSS cubic-bezier numbers).
export const ease = (x1: number, y1: number, x2: number, y2: number): Ease => ({
  o: { x: [x1], y: [y1] },
  i: { x: [x2], y: [y2] },
});
export const LINEAR = ease(0, 0, 1, 1);
export const SINE = ease(0.37, 0, 0.63, 1);
export const OUT = ease(0.22, 1, 0.36, 1); // easeOutQuint-ish: fast start, soft landing
export const IN = ease(0.55, 0, 1, 0.45); // accelerating (falls)
export const OUT_BACK = ease(0.34, 1.56, 0.64, 1); // overshoots, comes back

// A keyframe: frame, value, the easing out of it (`hold` keeps the value until the next).
// A value: a number, a vector or a path (`Bez`, a shape keyframe).
export type K = [t: number, v: number | number[] | J, e?: Ease | 'hold'];

const arr = (v: number | number[] | J) => (Array.isArray(v) ? v : [v]);

export function anim(keys: K[]): J {
  if (keys.length === 1) {
    const [, v] = keys[0] as K;
    return { a: 0, k: v };
  }
  return {
    a: 1,
    k: keys.map(([t, v, e], n) => {
      const last = n === keys.length - 1;
      if (last) return { t, s: arr(v) };
      if (e === 'hold') return { t, s: arr(v), h: 1 };
      return { t, s: arr(v), ...(e ?? SINE) };
    }),
  };
}

// A keyframe list from a spring (theme/aura.ts → MOTION.springs): the value goes from `from` to
// `to` like a damped spring with these numbers, sampled every `step` frames (linear between
// samples; at 60 fps and step 2 this is smooth).
export function springKeys(
  t0: number,
  from: number[],
  to: number[],
  spring = { stiffness: 260, damping: 17, mass: 1 },
  fps = 60,
  step = 2,
): K[] {
  const { stiffness: k, damping: c, mass: m } = spring;
  const w0 = Math.sqrt(k / m);
  const z = c / (2 * Math.sqrt(k * m));
  const wd = w0 * Math.sqrt(Math.max(1e-6, 1 - z * z));
  const at = (s: number) =>
    Math.exp(-z * w0 * s) * (Math.cos(wd * s) + ((z * w0) / wd) * Math.sin(wd * s));
  const out: K[] = [];
  for (let f = 0; ; f += step) {
    const g = at(f / fps); // 1 → 0
    out.push([t0 + f, from.map((a, n) => round(a * g + (to[n] ?? 0) * (1 - g))), LINEAR]);
    if (f > 6 && Math.abs(g) < 0.004) break;
  }
  out.push([t0 + out.length * step, to, LINEAR]);
  return out;
}

export const round = (v: number) => Math.round(v * 1000) / 1000;

export function tr(
  o: {
    p?: J;
    a?: J;
    s?: J;
    r?: J;
    o?: J;
    sk?: J;
    sa?: J;
  } = {},
): LottieShape {
  return {
    ty: 'tr',
    p: o.p ?? anim([[0, [0, 0]]]),
    a: o.a ?? anim([[0, [0, 0]]]),
    s: o.s ?? anim([[0, [100, 100]]]),
    r: o.r ?? anim([[0, 0]]),
    o: o.o ?? anim([[0, 100]]),
    sk: o.sk ?? anim([[0, 0]]),
    sa: o.sa ?? anim([[0, 0]]),
  };
}

export const group = (nm: string, it: LottieShape[], t: LottieShape = tr()): LottieShape => ({
  ty: 'gr',
  nm,
  it: [...it, t],
});

export const hex = (h: string, a = 1): number[] => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, a].map(round);
};

export const fill = (c: string | J, o: number | J = 100, r = 1): LottieShape => ({
  ty: 'fl',
  c: typeof c === 'string' ? anim([[0, hex(c)]]) : c,
  o: typeof o === 'number' ? anim([[0, o]]) : o,
  r,
});
export const stroke = (c: string, w: number | J, extra: J = {}): LottieShape => ({
  ty: 'st',
  c: anim([[0, hex(c)]]),
  o: anim([[0, 100]]),
  w: typeof w === 'number' ? anim([[0, w]]) : w,
  lc: 2,
  lj: 2,
  ml: 4,
  ...extra,
});
export const rect = (x: number, y: number, w: number, h: number, r = 0): LottieShape => ({
  ty: 'rc',
  d: 1,
  p: anim([[0, [x + w / 2, y + h / 2]]]),
  s: anim([[0, [w, h]]]),
  r: anim([[0, r]]),
});
export const ellipse = (cx: number, cy: number, w: number, h = w): LottieShape => ({
  ty: 'el',
  d: 1,
  p: anim([[0, [cx, cy]]]),
  s: anim([[0, [w, h]]]),
});
export type Bez = { v: number[][]; i: number[][]; o: number[][]; c: boolean };
export const path = (k: Bez | J): LottieShape => ({ ty: 'sh', ks: 'a' in k ? k : { a: 0, k } });
export const trim = (s: J, e: J, o: J = anim([[0, 0]])): LottieShape => ({
  ty: 'tm',
  s,
  e,
  o,
  m: 1,
});

// The heart as one closed path, centred near 0,0: notch, right lobe, tip, left lobe (`size` is
// half its width).
export function heart(size: number): Bez {
  const s = (p: number[][]) => p.map(([x, y]) => [round((x ?? 0) * size), round((y ?? 0) * size)]);
  return {
    v: s([
      [0, -0.5],
      [1, -0.25],
      [0, 0.95],
      [-1, -0.25],
    ]),
    i: s([
      [-0.05, -0.55],
      [0, -0.6],
      [0.45, -0.35],
      [0, 0.45],
    ]),
    o: s([
      [0.05, -0.55],
      [0, 0.45],
      [-0.45, -0.35],
      [0, -0.6],
    ]),
    c: true,
  };
}

export function shapeLayer(nm: string, shapes: LottieShape[], ks: J, op: number, extra: J = {}): J {
  return { ddd: 0, ty: 4, nm, sr: 1, ks, ao: 0, shapes, ip: 0, op, st: 0, bm: 0, ...extra };
}

export const layerKs = (o: { p?: J; a?: J; s?: J; r?: J; o?: J } = {}): J => ({
  o: o.o ?? anim([[0, 100]]),
  r: o.r ?? anim([[0, 0]]),
  p: o.p ?? anim([[0, [0, 0, 0]]]),
  a: o.a ?? anim([[0, [0, 0, 0]]]),
  s: o.s ?? anim([[0, [100, 100, 100]]]),
});

export function doc(nm: string, w: number, h: number, op: number, layers: J[], extra: J = {}): J {
  return {
    v: '5.7.4',
    fr: 60,
    ip: 0,
    op,
    w,
    h,
    nm,
    ddd: 0,
    assets: [],
    meta: { g: 'skall scripts/lottie' },
    ...extra,
    layers: layers.map((l, n) => ({ ind: n + 1, ...l })),
  };
}

// A buddy's drawing as named shape groups (the generator's own pieces, motion removed), so a
// performance can animate each part: `eyes` (the blinking eye shapes), `eyeBand` (the eye
// slot's other shapes), `body`, `mouth`, `headBack`, `headFront`, and the rest.
export type Parts = Record<string, LottieShape>;
export function kankiParts(code: string): { order: string[]; parts: Parts } {
  const still = kankiLottie(code, code, true);
  const shapes = (still.layers[0]?.shapes ?? []) as { nm: string; it: LottieShape[] }[];
  const order: string[] = [];
  const parts: Parts = {};
  for (const g of shapes) {
    const base = g.nm.replace(/ \(.*\)$/, '');
    const key = g.nm.includes('(blink)')
      ? 'eyes'
      : base === 'e'
        ? 'eyeBand'
        : base === 'body'
          ? 'body'
          : base === 'm-front'
            ? 'mouth'
            : base === 'h-back'
              ? 'headBack'
              : base === 'h-front'
                ? 'headFront'
                : base;
    const name = parts[key] ? `${key}${order.length}` : key;
    order.push(name);
    parts[name] = { ty: 'gr', nm: name, it: g.it.slice(0, -1) };
  }
  return { order, parts };
}

// The paths of a part's shapes (to morph them).
export function pathsOf(part: LottieShape): { ks: J }[] {
  const out: { ks: J }[] = [];
  const walk = (it: LottieShape[]) => {
    for (const x of it) {
      if (x.ty === 'sh') out.push(x as { ks: J });
      if (x.ty === 'gr') walk(x.it as LottieShape[]);
    }
  };
  walk(part.it as LottieShape[]);
  return out;
}

// Every animated property's keyframes in order: lottie-web forgives a
// keyframe out of order, Skottie drops the whole property (a figure drawn at the wrong size, a
// time remap ignored), so the files are checked before they are written.
export function checkKeyframes(lottie: J): string[] {
  const bad: string[] = [];
  const walk = (v: unknown, at: string) => {
    if (Array.isArray(v)) {
      v.forEach((x, n) => walk(x, `${at}[${n}]`));
      return;
    }
    if (!v || typeof v !== 'object') return;
    const o = v as J;
    if (o.a === 1 && Array.isArray(o.k)) {
      const ts = (o.k as { t?: number }[]).map((k) => k.t ?? NaN);
      ts.forEach((t, n) => {
        if (!Number.isFinite(t)) bad.push(`${at}: keyframe ${n} has no time`);
        else if (n > 0 && !(t > (ts[n - 1] ?? -Infinity)))
          bad.push(`${at}: keyframe ${n} at ${t} not after ${ts[n - 1]}`);
      });
    }
    for (const [k, x] of Object.entries(o)) walk(x, `${at}.${k}`);
  };
  walk(lottie, (lottie.nm as string) ?? 'lottie');
  return bad;
}
