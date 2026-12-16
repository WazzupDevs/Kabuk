// The Lottie trial's showcase (docs/decisions/lottie-deneme.md → Gösteri): what a buddy can do as
// a Lottie beyond the idle loop, made from the repo's own drawings and motions only.
//
// `duygular`: the buddy goes through the eight feelings of the capsule editor, one every two
// seconds. Each feeling's eyes, mouth and things around the head are the drawing library's own
// (LOOK.pop with the feeling); the body's move is the editor's (features/capsule/motion.ts →
// FEELING_MOVES, each keyframe step eased with the move's curve, as Lottie does natively); the
// things around the head move with the pack accessories' motions (theme/capsuleFx.ts → FX: tw1,
// rise, rain, bob), since the editor's own CSS for them is not in the repo. Between two feelings
// the face shuts and opens like a blink (MOTION.idle.blinkMs). The whole time the buddy floats and
// its head part sways as in the idle loop (kanki.ts).
import LOOK, { type LookParts } from '../../apps/mobile/src/theme/capsuleDrawing.js';

import { EYE_LINE, IDLE, kankiLottie, parseLook, SWAY, timing } from './kanki.ts';
import {
  anim,
  doc,
  ellipse,
  fill,
  IN,
  OUT,
  path,
  rect,
  springKeys,
  stroke,
  trim,
  type Ease,
  ease,
  group,
  type J,
  type K,
  kankiParts,
  layerKs,
  LINEAR,
  round,
  shapeLayer,
  SINE,
  tr,
} from './lottieKit.ts';
import { type LottieShape, type Shape, shapeGroup, shapesOf, type Sub } from './svgLottie.ts';

const FPS = 60;
const fr = (ms: number) => Math.round((ms / 1000) * FPS);

// ---- the editor's feeling moves (features/capsule/motion.ts → FEELING_MOVES; lottie.test.ts
// checks the copy) ----

type Channel = 'tx' | 'ty' | 'rot' | 'sx' | 'sy';
type Track = { at: readonly number[]; v: readonly number[] };
export type Move = {
  ms: number;
  ease: readonly [number, number, number, number];
  tracks: Partial<Record<Channel, Track>>;
};
const EASE_IN_OUT = [0.42, 0, 0.58, 1] as const;
const LIN = [0, 0, 1, 1] as const;
const POP = [0.3, 0.7, 0.4, 1] as const;
const steps = (n: number) => Array.from({ length: n + 1 }, (_, i) => i / n);
const alternate = (n: number, a: number, b: number) =>
  steps(n).map((_, i) => (i === 0 || i === n ? 0 : i % 2 === 1 ? a : b));
export const FEELING_MOVES: Record<string, Move> = {
  mutlu: {
    ms: 800,
    ease: POP,
    tracks: { ty: { at: [0, 0.2, 0.4, 0.6, 0.8, 1], v: [0, -4, 0, -2.4, 0, 0] } },
  },
  saskin: {
    ms: 500,
    ease: [0.2, 0.8, 0.3, 1.2],
    tracks: {
      ty: { at: [0, 0.3, 1], v: [0, -3.5, 0] },
      sx: { at: [0, 0.3, 1], v: [1, 0.97, 1] },
      sy: { at: [0, 0.3, 1], v: [1, 1.06, 1] },
    },
  },
  asik: {
    ms: 1600,
    ease: EASE_IN_OUT,
    tracks: { rot: { at: [0, 0.25, 0.75, 1], v: [0, -5, 5, 0] } },
  },
  kahkaha: {
    ms: 900,
    ease: LIN,
    tracks: {
      ty: { at: steps(10), v: alternate(10, -1.6, 0.4) },
      rot: { at: steps(10), v: alternate(10, -1.5, 1.5) },
    },
  },
  utangac: {
    ms: 1600,
    ease: EASE_IN_OUT,
    tracks: {
      rot: { at: [0, 0.2, 0.8, 1], v: [0, -7, -7, 0] },
      ty: { at: [0, 0.2, 0.8, 1], v: [0, 1, 1, 0] },
      sx: { at: [0, 0.2, 0.8, 1], v: [1, 0.97, 0.97, 1] },
      sy: { at: [0, 0.2, 0.8, 1], v: [1, 0.97, 0.97, 1] },
    },
  },
  uzgun: {
    ms: 1700,
    ease: EASE_IN_OUT,
    tracks: {
      ty: { at: [0, 0.2, 0.8, 1], v: [0, 1.6, 1.6, 0] },
      sx: { at: [0, 0.2, 0.8, 1], v: [1, 1.02, 1.02, 1] },
      sy: { at: [0, 0.2, 0.8, 1], v: [1, 0.95, 0.95, 1] },
    },
  },
  kizgin: { ms: 600, ease: LIN, tracks: { tx: { at: steps(10), v: alternate(10, -1.3, 1.3) } } },
  uykulu: {
    ms: 1700,
    ease: EASE_IN_OUT,
    tracks: {
      rot: { at: [0, 0.3, 0.7, 1], v: [0, 6, 6, 0] },
      ty: { at: [0, 0.3, 0.7, 1], v: [0, 0.6, 0.6, 0] },
    },
  },
};

// ---- the accessories' motions used for a feeling's things (theme/capsuleFx.ts → FX; the test
// checks the copy) ----

type FxProp = 'ty' | 'scale' | 'opacity';
type FxEase = 'io' | 'out' | 'linear';
export type FxMotion = {
  ms: number;
  ease: FxEase;
  keys: Partial<Record<FxProp, readonly (readonly [number, number])[]>>;
};
export const FX: Record<'tw1' | 'rise' | 'rain' | 'bob', FxMotion> = {
  tw1: {
    ms: 1600,
    ease: 'io',
    keys: {
      scale: [
        [0, 0.3],
        [0.5, 1.15],
        [1, 0.3],
      ],
      opacity: [
        [0, 0.2],
        [0.5, 1],
        [1, 0.2],
      ],
    },
  },
  rise: {
    ms: 1800,
    ease: 'out',
    keys: {
      ty: [
        [0, 8],
        [1, -14],
      ],
      opacity: [
        [0, 0],
        [0.25, 1],
        [1, 0],
      ],
    },
  },
  rain: {
    ms: 900,
    ease: 'linear',
    keys: {
      ty: [
        [0, -6],
        [1, 10],
      ],
      opacity: [
        [0, 0],
        [0.3, 1],
        [1, 0],
      ],
    },
  },
  bob: {
    ms: 2400,
    ease: 'io',
    keys: {
      ty: [
        [0, 0],
        [0.5, -2.5],
        [1, 0],
      ],
    },
  },
};

function cubic(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const at = (a: number, b: number, s: number) =>
    3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s;
  return (t) => {
    let lo = 0;
    let hi = 1;
    for (let n = 0; n < 40; n++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < t) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}
const FX_EASE: Record<FxEase, (t: number) => number> = {
  io: cubic(0.42, 0, 0.58, 1),
  out: cubic(0, 0, 0.58, 1),
  linear: (t) => t,
};
export function fxValue(m: FxMotion, prop: FxProp, u: number): number {
  const keys = m.keys[prop];
  if (!keys || keys.length === 0) return prop === 'ty' ? 0 : 1;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (!a || !b) continue;
    if (u <= b[0]) {
      const span = b[0] - a[0];
      const f = span > 0 ? FX_EASE[m.ease]((u - a[0]) / span) : 1;
      return a[1] + (b[1] - a[1]) * f;
    }
  }
  return keys[keys.length - 1]?.[1] ?? 0;
}

// The drawing library's motion classes on a feeling's things → the motion that plays them. `cp-d2`
// and `cp-d3` start a third and two thirds into the cycle. The accessories' motions move in their
// own units (capsuleFx.ts: data-k); the feelings' things move at half the drawing's units (the
// trial's value).
const CLASS_FX: Record<string, keyof typeof FX> = {
  'cp-tw': 'tw1',
  'cp-up': 'rise',
  'cp-z': 'rise',
  'cp-pop': 'tw1',
  'cp-cloud': 'bob',
  'cp-rain': 'rain',
  'cp-tear': 'rain',
  'cp-tear2': 'rain',
};
const FX_UNIT = 0.5;

// ---- a feeling's pieces from the drawing library ----

const cpb = (look: LookParts, emo: string) => {
  const svg = LOOK.pop(look, emo);
  const body = svg.match(/<g class="cp-b">([\s\S]*?)<\/g><\/g>/)?.[1];
  const fx = svg.match(/<g class="cp-fx">([\s\S]*)<\/g><\/svg>$/)?.[1] ?? '';
  if (body === undefined) throw new Error('unexpected pop drawing');
  return { body, fx };
};

// Each feeling's face (eyes and mouth, what differs from the plain look) and its things.
export function feelingPieces(code: string) {
  const look = parseLook(code);
  const emos = LOOK.EMOS.map(([id]) => id);
  const all = ['', ...emos].map((e) => cpb(look, e));
  const bodies = all.map((x) => x.body);
  const first = bodies[0] ?? '';
  let p = 0;
  while (p < first.length && bodies.every((b) => b[p] === first[p])) p++;
  p = first.lastIndexOf('>', p - 1) + 1;
  let s = 0;
  while (
    s < first.length - p &&
    bodies.every(
      (b) => b.length - s - 1 >= p && b[b.length - 1 - s] === first[first.length - 1 - s],
    )
  )
    s++;
  // The common end starts at a tag.
  while (s > 0 && first[first.length - s] !== '<') s--;
  const face = (b: string) => b.slice(p, b.length - s);
  return {
    plain: face(first),
    feelings: emos.map((id, n) => ({
      id,
      face: face(bodies[n + 1] ?? ''),
      fx: all[n + 1]?.fx ?? '',
    })),
  };
}

// ---- building blocks ----

const bbox = (shapes: Shape[]) => {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const add = ([x, y]: [number, number]) => {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  };
  for (const sh of shapes)
    for (const sub of sh.subs as Sub[]) {
      add(sub.start);
      for (const seg of sub.segs) add(seg[2]);
    }
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
};

const motionClasses = (cls: string) => cls.split(/\s+/).filter((c) => c in CLASS_FX);
const delayOf = (cls: string) =>
  /\bcp-d3\b/.test(cls) ? 2 / 3 : /\bcp-d2\b/.test(cls) ? 1 / 3 : 0;

// A slot of the timeline: frames [from, to).
type Slot = { from: number; to: number };

// Shapes → groups, the ones with motion classes nested under groups that play them in `slot`.
function playedGroups(shapes: Shape[], slot: Slot, name: string): LottieShape[] {
  type Node = { cls: string; items: (Node | Shape)[] };
  const root: Node = { cls: '', items: [] };
  for (const sh of shapes) {
    const chain = motionClasses(sh.cls);
    let node = root;
    chain.forEach((c, depth) => {
      const key = `${c}|${delayOf(sh.cls)}|${depth}`;
      const last = node.items[node.items.length - 1];
      if (last && 'items' in last && last.cls === key) node = last;
      else {
        const n: Node = { cls: key, items: [] };
        node.items.push(n);
        node = n;
      }
    });
    node.items.push(sh);
  }
  const flat = (n: Node): Shape[] => n.items.flatMap((x) => ('items' in x ? flat(x) : [x]));
  const build = (n: Node, label: string): LottieShape[] => {
    // Lottie lists the top item first.
    const out = n.items
      .map((x, i) =>
        'items' in x
          ? group(
              `${label} ${x.cls.split('|')[0]}`,
              build(x, label),
              fxTransform(x.cls, flat(x), slot),
            )
          : shapeGroup(x, `${label} ${x.tag} ${i + 1}`),
      )
      .reverse();
    return out;
  };
  return build(root, name);
}

// A motion class played over the slot, about the shapes' middle: a keyframe at each of the
// motion's own steps, eased with its curve (the slot's two ends sampled).
const FX_CURVE: Record<FxEase, Ease> = {
  io: ease(0.42, 0, 0.58, 1),
  out: ease(0, 0, 0.58, 1),
  linear: LINEAR,
};
function fxTransform(key: string, shapes: Shape[], slot: Slot): LottieShape {
  const [cls = '', delayText = '0'] = key.split('|');
  const m = FX[CLASS_FX[cls] ?? 'bob'];
  const delay = Number(delayText);
  const { cx, cy } = bbox(shapes);
  const period = (m.ms / 1000) * FPS;
  const stops = new Set<number>();
  for (const prop of Object.keys(m.keys) as FxProp[])
    for (const [u] of m.keys[prop] ?? []) stops.add(u);
  const times = new Set<number>([slot.from, slot.to]);
  for (let c = -1; (c - delay) * period < slot.to - slot.from + period; c++)
    for (const u of stops) {
      const t = Math.round(slot.from + (c + u - delay) * period);
      if (t > slot.from && t < slot.to) times.add(t);
    }
  const sorted = [...times].sort((x, y) => x - y);
  const at = (t: number) =>
    ((((t - slot.from) / period + delay) % 1) + 1) % 1 || (t > slot.from ? 1 : 0);
  const track = (prop: FxProp, f: (v: number) => number | number[]): J | undefined =>
    m.keys[prop]
      ? anim(sorted.map((t): K => [t, f(fxValue(m, prop, at(t))), FX_CURVE[m.ease]]))
      : undefined;
  return tr({
    a: anim([[0, [cx, cy]]]),
    p:
      track('ty', (v) => [round(cx), round(cy + v * FX_UNIT)]) ??
      anim([[0, [round(cx), round(cy)]]]),
    s: track('scale', (v) => [round(v * 100), round(v * 100)]),
    o: track('opacity', (v) => round(v * 100)),
  });
}

// Shown only in the slot (hold keyframes).
function shownIn(slot: Slot, total: number): J {
  const keys: K[] = [];
  if (slot.from > 0) keys.push([0, 0, 'hold']);
  keys.push([slot.from, 100, 'hold']);
  if (slot.to < total) keys.push([slot.to, 0, 'hold']);
  keys.push([total, keys[keys.length - 1]?.[1] ?? 0]);
  return anim(keys);
}

// A move repeated over the slot, about the feet: keyframes at the move's own steps, each eased
// with its curve.
function moveKeys(move: Move, slot: Slot, pivot: [number, number]) {
  const period = fr(move.ms);
  const reps = Math.max(1, Math.floor((slot.to - slot.from) / period));
  const e: Ease = ease(...move.ease);
  const at = (c: Channel) => move.tracks[c];
  const times = new Set<number>();
  for (const c of ['tx', 'ty', 'rot', 'sx', 'sy'] as Channel[])
    at(c)?.at.forEach((u) => times.add(u));
  const us = [...times].sort((a, b) => a - b);
  const val = (c: Channel, u: number) => {
    const t = at(c);
    const rest = c === 'sx' || c === 'sy' ? 1 : 0;
    if (!t) return rest;
    const i = t.at.indexOf(u);
    return i >= 0 ? (t.v[i] ?? rest) : rest;
  };
  const p: K[] = [];
  const r: K[] = [];
  const s: K[] = [];
  for (let k = 0; k < reps; k++) {
    for (const u of us) {
      if (k > 0 && u === 0) continue;
      const t = slot.from + k * period + Math.round(u * period);
      p.push([t, [round(pivot[0] + val('tx', u)), round(pivot[1] + val('ty', u))], e]);
      r.push([t, val('rot', u), e]);
      s.push([t, [round(val('sx', u) * 100), round(val('sy', u) * 100)], e]);
    }
  }
  return { p, r, s };
}

// Keyframes with one per frame (the later of two at the same frame is dropped: the moves start and
// end at rest, so both hold the same value).
const once = (keys: K[]): K[] =>
  keys.filter((k, n) => n === 0 || k[0] > (keys[n - 1]?.[0] ?? -Infinity));

// ---- the showcase pieces ----

export type Piece = { name: string; title: string; lottie: J };

// The canvas: the drawing at `UNIT` px a unit, room above for the things that rise.
const UNIT = 6;
const W = 480;
const H = 600;
const ORIGIN: [number, number] = [W / 2 - 24 * UNIT, 26 * UNIT];
const FEET: [number, number] = [24, 64];

export function duygular(code: string): Piece {
  const SLOT = 120; // two seconds a feeling
  const { plain, feelings } = feelingPieces(code);
  const slots = ['', ...feelings.map((f) => f.id)];
  const total = slots.length * SLOT;
  const slotOf = (n: number): Slot => ({ from: n * SLOT, to: (n + 1) * SLOT });
  const { order, parts } = kankiParts(code);

  // The faces, each shown in its slot; the plain face first.
  const faces: LottieShape[] = [];
  const things: LottieShape[] = [];
  [plain, ...feelings.map((f) => f.face)].forEach((svg, n) => {
    const slot = slotOf(n);
    const id = slots[n] || 'sade';
    faces.push(
      group(`yüz ${id}`, playedGroups(shapesOf(svg), slot, id), tr({ o: shownIn(slot, total) })),
    );
    const fx = n > 0 ? (feelings[n - 1]?.fx ?? '') : '';
    if (fx)
      things.push(
        group(`süs ${id}`, playedGroups(shapesOf(fx), slot, id), tr({ o: shownIn(slot, total) })),
      );
  });
  faces.reverse();
  // Between two feelings the face shuts and opens (the blink's length, MOTION.idle.blinkMs).
  const half = Math.round(fr(IDLE.blinkMs) / 2);
  const shut: K[] = [
    [0, [100, 8], SINE],
    [half, [100, 100], SINE],
  ];
  for (let n = 1; n <= slots.length; n++) {
    const b = n * SLOT;
    shut.push([b - half, [100, 100], SINE], [b, [100, 8], SINE]);
    if (b < total) shut.push([b + half, [100, 100], SINE]);
  }
  const faceGroup = group(
    'yüz',
    faces,
    tr({ a: anim([[0, [24, EYE_LINE]]]), p: anim([[0, [24, EYE_LINE]]]), s: anim(shut) }),
  );

  // The head part sways all along (kanki.ts → SWAY), one swing every idle half-cycle.
  const { half: idleHalf, loop: idleLoop } = timing();
  const sway: K[] = [];
  for (let t = 0; t <= total; t += idleHalf)
    sway.push([t, (t / idleHalf) % 2 ? SWAY.deg : -SWAY.deg, SINE]);
  const swayTr = tr({
    a: anim([[0, [...SWAY.pivot]]]),
    p: anim([[0, [...SWAY.pivot]]]),
    r: anim(sway),
  });

  const body: LottieShape[] = [];
  for (const name of order) {
    const part = parts[name];
    if (!part) continue;
    if (name === 'eyes') {
      body.push(faceGroup);
      continue;
    }
    if (name === 'mouth') continue; // in the plain face
    const it = (part.it as LottieShape[]) ?? [];
    body.push(group(name, it, name.startsWith('head') ? swayTr : tr()));
  }

  // The feelings' moves, slot by slot, about the feet.
  const p: K[] = [[0, FEET, LINEAR]];
  const r: K[] = [[0, 0, LINEAR]];
  const s: K[] = [[0, [100, 100], LINEAR]];
  slots.forEach((id, n) => {
    const move = FEELING_MOVES[id];
    if (!move) return;
    const keys = moveKeys(move, slotOf(n), FEET);
    p.push(...keys.p);
    r.push(...keys.r);
    s.push(...keys.s);
  });
  p.push([total, FEET]);
  r.push([total, 0]);
  s.push([total, [100, 100]]);
  const moving = group(
    'kanki',
    [...things, ...body],
    tr({
      a: anim([[0, FEET]]),
      p: anim(once(p)),
      r: anim(once(r)),
      s: anim(once(s)),
    }),
  );

  // The idle float all along (one up-and-down every idle loop).
  const rise = (IDLE.floatPx * UNIT * 84) / 84;
  const float: K[] = [];
  for (let t = 0; t <= total; t += idleHalf)
    float.push([t, [ORIGIN[0], ORIGIN[1] - ((t / idleHalf) % 2 ? rise : 0), 0], SINE]);
  const layer = shapeLayer(
    'kanki',
    [moving],
    layerKs({
      p: anim(float),
      s: anim([[0, [UNIT * 100, UNIT * 100, 100]]]),
    }),
    total,
  );
  void idleLoop;
  return {
    name: 'duygular',
    title: 'Sekiz duygu',
    lottie: doc(`duygular ${code}`, W, H, total, [layer]),
  };
}

// The buddy's still parts as groups (no motion), the given ones with their own transforms.
function rigShapes(code: string, own: Record<string, LottieShape> = {}, face?: LottieShape[]) {
  const { order, parts } = kankiParts(code);
  const out: LottieShape[] = [];
  for (const name of order) {
    const part = parts[name];
    if (!part) continue;
    if (name === 'eyes' && face) {
      out.push(group('yüz', face, own.eyes ?? tr()));
      continue;
    }
    if (name === 'mouth' && face) continue;
    out.push(group(name, (part.it as LottieShape[]) ?? [], own[name] ?? tr()));
  }
  return out;
}

const about = (pt: readonly number[], o: { s?: J; r?: J; p?: J } = {}) =>
  tr({ a: anim([[0, [...pt]]]), p: o.p ?? anim([[0, [...pt]]]), s: o.s, r: o.r });

// `zipla`: a jump with squash and stretch about the feet, the head part lagging behind the body
// (overlapping action), the eyes shutting on the landing, the shadow shrinking with the height,
// speed lines drawn with trim paths, the landing settled with the pop spring
// (theme/aura.ts → MOTION.springs.pop).
export function zipla(code: string): Piece {
  const T = 120;
  const feet = [W / 2, ORIGIN[1] + 64 * UNIT];
  const up = 110;
  const land = 62;
  const settle = springKeys(land + 4, [118, 84], [100, 100]);
  const scale: K[] = [
    [0, [100, 100], OUT],
    [10, [112, 88], OUT],
    [16, [90, 112], OUT],
    [30, [100, 100], SINE],
    [48, [100, 100], IN],
    [land - 4, [94, 108], LINEAR],
    [land, [104, 92], OUT],
    ...settle,
    [T, [100, 100]],
  ];
  const y: K[] = [
    [0, [...feet, 0], 'hold'],
    [12, [...feet, 0], OUT],
    [40, [feet[0] ?? 0, (feet[1] ?? 0) - up, 0], IN],
    [land, [...feet, 0], 'hold'],
    [T, [...feet, 0]],
  ];
  const ears: K[] = [
    [0, [100, 100], OUT],
    [10, [104, 88], OUT],
    [18, [96, 80], OUT],
    [32, [98, 110], SINE],
    [46, [100, 100], IN],
    [land, [98, 114], LINEAR],
    ...springKeys(land + 2, [106, 82], [100, 100]),
    [T, [100, 100]],
  ];
  const eyes: K[] = [
    [0, [100, 100], 'hold'],
    [land, [100, 100], OUT],
    [land + 3, [100, 20], 'hold'],
    [land + 12, [100, 20], SINE],
    [land + 20, [100, 100], 'hold'],
    [T, [100, 100]],
  ];
  const { parts } = kankiParts(code);
  const own: Record<string, LottieShape> = {
    eyes: about([24, EYE_LINE], { s: anim(eyes) }),
  };
  for (const k of Object.keys(parts))
    if (k.startsWith('head')) own[k] = about(SWAY.pivot, { s: anim(ears) });
  const kanki = shapeLayer(
    'kanki',
    rigShapes(code, own),
    layerKs({
      a: anim([[0, [...FEET, 0]]]),
      p: anim(y),
      s: anim(
        scale.map(([t, v, e]) => [t, (v as number[]).map((n) => n * UNIT).concat(100), e] as K),
      ),
    }),
    T,
  );
  const shadowS: K[] = [
    [0, [100, 100], 'hold'],
    [12, [100, 100], OUT],
    [40, [55, 55], IN],
    [land, [100, 100], 'hold'],
    [T, [100, 100]],
  ];
  const shadow = shapeLayer(
    'gölge',
    [group('gölge', [ellipse(0, 0, 26 * UNIT, 4 * UNIT), fill('#14112B', 14)])],
    layerKs({
      p: anim([[0, [...feet, 0]]]),
      s: anim(shadowS.map(([t, v, e]) => [t, [...(v as number[]), 100], e] as K)),
    }),
    T,
  );
  // Two speed lines each side on the landing, drawn and wiped with trim paths.
  const line = (dx: number, dy: number, len: number) =>
    group(`çizgi ${dx}`, [
      path({
        v: [
          [dx, dy],
          [dx + Math.sign(dx) * len, dy - len * 0.35],
        ],
        i: [
          [0, 0],
          [0, 0],
        ],
        o: [
          [0, 0],
          [0, 0],
        ],
        c: false,
      }),
      trim(
        anim([
          [land, 0, 'hold'],
          [land + 6, 0, OUT],
          [land + 22, 100],
        ]),
        anim([
          [land, 0, OUT],
          [land + 14, 100],
        ]),
      ),
      stroke('#14112B', 3),
    ]);
  const lines = shapeLayer(
    'toz',
    [line(-90, -10, 40), line(-80, -40, 30), line(90, -10, 40), line(80, -40, 30)],
    layerKs({ p: anim([[0, [...feet, 0]]]) }),
    T,
  );
  return {
    name: 'zipla',
    title: 'Esneyip zıplama',
    lottie: doc(`zıpla ${code}`, W, H, T, [lines, kanki, shadow]),
  };
}

// `kalp`: the heart from the drawing library's "Aşık" things, big over the head: drawn as an
// outline with a trim path, filled with a pop, ten sparks thrown round it with a repeater, then
// rising and fading like the feeling's hearts (FX rise). The buddy wears the Aşık face and sways
// with its move.
export function kalp(code: string): Piece {
  const move = FEELING_MOVES.asik as Move;
  const T = fr(move.ms) * 2;
  const asik = feelingPieces(code).feelings.find((f) => f.id === 'asik');
  if (!asik) throw new Error('no Aşık feeling');
  const heartShape = shapesOf(asik.fx).find((x) => x.fill);
  if (!heartShape) throw new Error('no heart in the Aşık things');
  const { cx, cy } = bbox([heartShape]);
  const heartPaths = (heartShape.subs as Sub[]).map((sub) => {
    const g = shapeGroup({ ...heartShape, subs: [sub] }, 'kalp');
    return (g.it as LottieShape[])[0] as LottieShape;
  });
  const color = heartShape.fill ?? '#FF4F8B';
  const at = [W / 2, ORIGIN[1] - 9 * UNIT];
  const pop = springKeys(34, [60, 60], [100, 100]);
  const big = 4.5 * UNIT * 100;
  const heart = shapeLayer(
    'kalp',
    [
      group('çizgi', [
        ...heartPaths,
        trim(
          anim([[0, 0]]),
          anim([
            [4, 0, SINE],
            [32, 100],
          ]),
        ),
        {
          ...stroke(color, 0.5),
          o: anim([
            [0, 100, 'hold'],
            [40, 100, LINEAR],
            [48, 0],
          ]),
        },
      ]),
      group('dolgu', [
        ...heartPaths,
        fill(
          color,
          anim([
            [0, 0, 'hold'],
            [32, 0, LINEAR],
            [36, 100],
          ]),
        ),
      ]),
    ],
    layerKs({
      a: anim([[0, [cx, cy, 0]]]),
      p: anim([
        [0, [...at, 0], 'hold'],
        [70, [...at, 0], OUT],
        [T - 20, [at[0] ?? 0, (at[1] ?? 0) - 60, 0]],
      ]),
      s: anim([
        [0, [big * 0.6, big * 0.6, 100], 'hold'],
        ...pop.map(
          ([t, v, e]) => [t, [...(v as number[]).map((n) => (n / 100) * big), 100], e] as K,
        ),
      ]),
      o: anim([
        [0, 100, 'hold'],
        [80, 100, SINE],
        [T - 20, 0],
      ]),
    }),
    T,
  );
  const spark = group(
    'kıvılcım',
    [ellipse(0, 0, 14, 14), fill('#FFB547')],
    tr({
      p: anim([
        [0, [0, 0], 'hold'],
        [34, [0, -40], OUT],
        [64, [0, -150]],
      ]),
    }),
  );
  const burst = shapeLayer(
    'patlama',
    [
      group('halka', [
        spark,
        {
          ty: 'rp',
          c: anim([[0, 10]]),
          o: anim([[0, 0]]),
          m: 1,
          tr: {
            ty: 'tr',
            p: anim([[0, [0, 0]]]),
            a: anim([[0, [0, 0]]]),
            s: anim([[0, [100, 100]]]),
            r: anim([[0, 36]]),
            so: anim([[0, 100]]),
            eo: anim([[0, 100]]),
          },
        },
      ]),
    ],
    layerKs({
      p: anim([[0, [...at, 0]]]),
      o: anim([
        [0, 0, 'hold'],
        [34, 100, SINE],
        [64, 0],
      ]),
      s: anim([
        [0, [100, 100, 100], 'hold'],
        [34, [100, 100, 100], OUT],
        [64, [60, 60, 100]],
      ]),
    }),
    T,
  );
  const keys = moveKeys(move, { from: 0, to: T }, FEET);
  const kanki = shapeLayer(
    'kanki',
    [
      group(
        'kanki',
        rigShapes(code, {}, playedGroups(shapesOf(asik.face), { from: 0, to: T }, 'aşık')),
        tr({
          a: anim([[0, FEET]]),
          p: anim(once([...keys.p, [T, FEET]])),
          r: anim(once([...keys.r, [T, 0]])),
          s: anim(once([...keys.s, [T, [100, 100]]])),
        }),
      ),
    ],
    layerKs({ p: anim([[0, [...ORIGIN, 0]]]), s: anim([[0, [UNIT * 100, UNIT * 100, 100]]]) }),
    T,
  );
  return {
    name: 'kalp',
    title: 'Çizilen kalp',
    lottie: doc(`kalp ${code}`, W, H, T, [burst, heart, kanki]),
  };
}

// `parilti`: a shine sliding across the body, cut to the body with an alpha track matte; the
// band is a linear gradient (clear, white, clear). The pack accessories' sliding shine
// (capsuleFx.ts: the Destansı's), here on the whole body.
export function parilti(code: string): Piece {
  const T = 120;
  const { parts } = kankiParts(code);
  const bodyPart = parts.body;
  if (!bodyPart) throw new Error('no body');
  const ks = layerKs({
    p: anim([[0, [...ORIGIN, 0]]]),
    s: anim([[0, [UNIT * 100, UNIT * 100, 100]]]),
  });
  const matte = shapeLayer(
    'gövde (maske)',
    [group('gövde', (bodyPart.it as LottieShape[]) ?? [])],
    ks,
    T,
    { td: 1 },
  );
  const band = group(
    'şerit',
    [
      rect(-8, -20, 16, 110),
      {
        ty: 'gf',
        o: anim([[0, 100]]),
        r: 1,
        s: anim([[0, [-8, 0]]]),
        e: anim([[0, [8, 0]]]),
        t: 1,
        g: { p: 3, k: anim([[0, [0, 1, 1, 1, 0.5, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0.5, 0.85, 1, 0]]]) },
      },
    ],
    tr({
      p: anim([
        [0, [-10, 30], 'hold'],
        [10, [-10, 30], ease(0.4, 0, 0.2, 1)],
        [70, [60, 30], 'hold'],
        [T, [60, 30]],
      ]),
      r: anim([[0, 20]]),
    }),
  );
  const shine = shapeLayer('parıltı', [band], ks, T, { tt: 1 });
  const kanki = shapeLayer('kanki', rigShapes(code), ks, T);
  return {
    name: 'parilti',
    title: 'Maskeli parıltı',
    lottie: doc(`parıltı ${code}`, W, H, T, [matte, shine, kanki]),
  };
}

// Time remap for a looping precomp started `offset` frames in: its own time runs 0…loop again
// and again (hold keyframes make the jump back).
function loopRemap(offset: number, loop: number, total: number): J {
  const keys: K[] = [];
  let t = 0;
  let v = offset % loop;
  while (t < total) {
    const left = loop - v;
    keys.push([t, round(v / FPS), LINEAR]);
    if (t + left - 1 >= total) break;
    keys.push([t + left - 1, round((loop - 1) / FPS), 'hold']);
    t += left;
    v = 0;
  }
  const last = keys[keys.length - 1];
  const lastT = last?.[0] ?? 0;
  const lastV = (last?.[1] as number) ?? 0;
  keys.push([total, round(lastV + (total - lastT) / FPS)]);
  return anim(keys);
}

// `kalabalik`: every ready look (content/capsule-catalog.json) in one file, each its idle loop as
// a precomp, out of step with the others through time remap; with confetti in the capsule colours
// falling over them (many animated shapes: the heaviest file of the set).
export function kalabalik(looks: string[], confetti = 90): Piece {
  const { loop } = timing();
  const T = loop * 2;
  const cols = 7;
  const cell = { w: 64 * 1.5, h: 84 * 1.5 };
  const rows = Math.ceil(looks.length / cols);
  const w = cols * cell.w + 48;
  const h = rows * cell.h + 48;
  const assets = looks.map((code, n) => ({
    id: `k${n}`,
    nm: code,
    layers: kankiLottie(code, code).layers,
  }));
  const layers: J[] = looks.map((code, n) => ({
    ddd: 0,
    ty: 0,
    nm: code,
    refId: `k${n}`,
    sr: 1,
    ks: layerKs({
      p: anim([[0, [24 + (n % cols) * cell.w, 24 + Math.floor(n / cols) * cell.h, 0]]]),
      s: anim([[0, [37.5, 37.5, 100]]]),
    }),
    ao: 0,
    w: 256,
    h: 336,
    ip: 0,
    op: T,
    st: 0,
    bm: 0,
    tm: loopRemap((n * 37) % loop, loop, T),
  }));
  // The capsule colours, read off the drawing library's bodies.
  const colors = ['mor', 'pembe', 'mercan', 'hardal', 'limon', 'nane', 'gok', 'turkuaz'].map(
    (c) =>
      LOOK.svg({ c }, 'fig').match(/<rect x="10" y="8"[^>]*fill="(#[0-9A-Fa-f]{6})"/)?.[1] ??
      '#8C6CFF',
  );
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bits: LottieShape[] = [];
  for (let n = 0; n < confetti; n++) {
    const x = rnd() * w;
    const t0 = Math.floor(rnd() * T);
    const fall = 90 + rnd() * 60;
    const spin = (rnd() < 0.5 ? -1 : 1) * (180 + rnd() * 360);
    const sway = 12 + rnd() * 18;
    const pos: K[] = [];
    const rot: K[] = [];
    // Two falls a loop apart, so that the file loops.
    for (const start of [t0 - T, t0]) {
      for (let k = 0; k <= 4; k++) {
        const t = start + (fall * k) / 4;
        if (t < 0 || t > T) continue;
        pos.push([
          Math.round(t),
          [round(x + (k % 2 ? sway : -sway)), round(-20 + ((h + 40) * k) / 4)],
          SINE,
        ]);
      }
      if (start + fall >= 0 && start <= T) {
        rot.push([
          Math.max(0, Math.round(start)),
          round(start < 0 ? (spin * -start) / fall : 0),
          LINEAR,
        ]);
        rot.push([
          Math.min(T, Math.round(start + fall)),
          round(start + fall > T ? (spin * (T - start)) / fall : spin),
          'hold',
        ]);
      }
    }
    pos.sort((a, b) => a[0] - b[0]);
    rot.sort((a, b) => a[0] - b[0]);
    if (pos.length < 2) continue;
    bits.push(
      group(
        `konfeti ${n}`,
        [rect(-5, -3, 10, 6, 1.5), fill(colors[n % colors.length] ?? '#8C6CFF')],
        tr({ p: anim(pos), r: anim(rot.length > 1 ? rot : [[0, 0]]) }),
      ),
    );
  }
  const conf = shapeLayer('konfeti', bits, layerKs(), T);
  return {
    name: 'kalabalik',
    title: `${looks.length} kanki ve konfeti`,
    lottie: doc(`kalabalık`, Math.round(w), Math.round(h), T, [conf, ...layers], { assets }),
  };
}

export function gosteri(code: string, looks: string[]): Piece[] {
  return [duygular(code), zipla(code), kalp(code), parilti(code), kalabalik(looks)];
}

// The idle buddy unchanged (for the probes' comparison).
export const idle = (code: string) => kankiLottie(code, code);
