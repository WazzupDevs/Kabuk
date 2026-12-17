// The pastel empty states (proje sahibinin seçimi, 14 Aralık): twenty scenes drawn as data
// (assets/empty/*.json; a shape is a path, an oval [cx, cy, rx, ry] or a rounded box [x, y, w, h, r]
// with a colour or a two-stop gradient; a group places its parts and may move them over one 4 s
// turn of 120 frames, each stretch eased smoothstep). Here they become what the native player
// draws: the still parts in a row one picture each, cut to the box they cover, the moving groups
// moves round their own point (components/capsulePlayer). A scene is read once and kept.

export const PASTEL_W = 360;
export const PASTEL_H = 270;
export const PASTEL_MS = 4000;
const FRAMES = 120;
// The player's samples a turn is cut into, read in a straight line: every frame, so a short moment
// (a blink, a turn's last frame) is drawn as the scene keys it, not lost between two samples.
const STEP = 1;
// Clear room round each picture (scene units): the player keeps a clear rim round what it draws,
// so a turned or scaled picture's edge stays smooth (CapsuleSpriteView → trimmed).
const PAD = 4;

// A number; keys [frame, value, …], each stretch smoothstep; or `{ l: keys }`, read in a straight
// line (a steady turn going on round the loop).
type Track = number | readonly number[] | { readonly l: readonly number[] };
type Paint = string | readonly [string, string, number, number, number, number];
export type PastelShape = { p: string | readonly number[]; c: Paint; w?: number; o?: Track };
export type PastelGroup = {
  g: readonly PastelPart[];
  x?: Track;
  y?: Track;
  r?: Track;
  s?: Track;
  sx?: Track;
  sy?: Track;
  ax?: number;
  ay?: number;
  o?: Track;
  name?: string;
};
export type PastelPart = PastelShape | PastelGroup;

// What the player is given: still pictures and moves, in drawing order, in scene units.
export type PastelImage = { svg: string; box: readonly [number, number, number, number] };
export type PastelMove = {
  // Where it turns and scales round, in scene units.
  origin: readonly [number, number];
  // Samples at 0, STEP, … 120 frames; a channel left out does not move.
  x?: number[];
  y?: number[];
  rotate?: number[];
  scaleX?: number[];
  scaleY?: number[];
  opacity?: number[];
};
export type PastelNode =
  { k: 'img'; image: PastelImage } | { k: 'move'; move: PastelMove; kids: PastelNode[] };

export const PASTEL_TIMES: readonly number[] = Array.from(
  { length: FRAMES / STEP + 1 },
  (_, i) => (i * STEP) / FRAMES,
);

// A track's value at a frame (the scenes' own reading: each stretch smoothstep).
export function sampleTrack(t: Track, frame: number): number {
  if (typeof t === 'number') return t;
  const straight = !Array.isArray(t);
  const a: readonly number[] = 'l' in t ? t.l : t;
  if (frame <= (a[0] ?? 0)) return a[1] ?? 0;
  for (let j = 2; j < a.length; j += 2) {
    const t1 = a[j] ?? 0;
    if (frame <= t1) {
      const t0 = a[j - 2] ?? 0;
      const u = t1 > t0 ? (frame - t0) / (t1 - t0) : 1;
      const v0 = a[j - 1] ?? 0;
      const v1 = a[j + 1] ?? v0;
      return v0 + (v1 - v0) * (straight ? u : u * u * (3 - 2 * u));
    }
  }
  return a[a.length - 1] ?? 0;
}

// ——— affine matrices [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f ———

type M = readonly [number, number, number, number, number, number];
const ID: M = [1, 0, 0, 1, 0, 0];
const mul = (m: M, n: M): M => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const translate = (x: number, y: number): M => [1, 0, 0, 1, x, y];
const rotate = (deg: number): M => {
  const r = (deg * Math.PI) / 180;
  return [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0];
};
const scale = (x: number, y: number): M => [x, 0, 0, y, 0, 0];
const apply = (m: M, x: number, y: number): readonly [number, number] => [
  m[0] * x + m[2] * y + m[4],
  m[1] * x + m[3] * y + m[5],
];
const n4 = (v: number) => Math.round(v * 1e4) / 1e4;
const mStr = (m: M) => `matrix(${m.map(n4).join(' ')})`;

// A group's placement at rest: translate(x, y) rotate(r) scale(s·sx, s·sy) translate(-ax, -ay).
function placement(g: PastelGroup, frame: number): M {
  const s = sampleTrack(g.s ?? 1, frame);
  return [
    translate(sampleTrack(g.x ?? 0, frame), sampleTrack(g.y ?? 0, frame)),
    rotate(sampleTrack(g.r ?? 0, frame)),
    scale(s * sampleTrack(g.sx ?? 1, frame), s * sampleTrack(g.sy ?? 1, frame)),
    translate(-(g.ax ?? 0), -(g.ay ?? 0)),
  ].reduce(mul);
}

const keyed = (t: Track | undefined) => typeof t === 'object';
const moves = (g: PastelGroup) => [g.x, g.y, g.r, g.s, g.sx, g.sy].some(keyed);

// ——— shapes as SVG, and the box they cover ———

const hex = (c: string) => `#${c}`;

// The points a path's commands name (absolute M L H V C Q A Z only): its curve stays inside them.
function pathPoints(d: string): [number, number][] {
  const out: [number, number][] = [];
  const re = /([MLHVCQAZ])([^MLHVCQAZ]*)/g;
  let x = 0;
  let y = 0;
  for (const m of d.matchAll(re)) {
    const cmd = m[1];
    const n = (m[2] ?? '')
      .trim()
      .split(/[\s,]+/)
      .filter(Boolean)
      .map(Number);
    if (cmd === 'H') for (const v of n) out.push([(x = v), y]);
    else if (cmd === 'V') for (const v of n) out.push([x, (y = v)]);
    else if (cmd === 'A')
      for (let i = 0; i + 6 < n.length; i += 7) {
        const r = Math.max(n[i] ?? 0, n[i + 1] ?? 0);
        const [ex, ey] = [n[i + 5] ?? 0, n[i + 6] ?? 0];
        out.push([x - r, y - r], [x + r, y + r], [ex - r, ey - r], [ex + r, ey + r], [ex, ey]);
        [x, y] = [ex, ey];
      }
    else
      for (let i = 0; i + 1 < n.length; i += 2) {
        x = n[i] ?? 0;
        y = n[i + 1] ?? 0;
        out.push([x, y]);
      }
  }
  return out;
}

function shapeBox(s: PastelShape): [number, number, number, number] {
  const p = s.p;
  let pts: [number, number][];
  if (typeof p === 'string') pts = pathPoints(p);
  else if (p.length === 5) {
    const [x, y, w, h] = p as readonly number[];
    pts = [
      [x ?? 0, y ?? 0],
      [(x ?? 0) + (w ?? 0), (y ?? 0) + (h ?? 0)],
    ];
  } else {
    const [cx, cy, rx, ry] = p as readonly number[];
    pts = [
      [(cx ?? 0) - (rx ?? 0), (cy ?? 0) - (ry ?? 0)],
      [(cx ?? 0) + (rx ?? 0), (cy ?? 0) + (ry ?? 0)],
    ];
  }
  const pad = (s.w ?? 0) / 2;
  const xs = pts.map((q) => q[0]);
  const ys = pts.map((q) => q[1]);
  return [
    Math.min(...xs) - pad,
    Math.min(...ys) - pad,
    Math.max(...xs) + pad,
    Math.max(...ys) + pad,
  ];
}

type Ids = { n: number; prefix: string };

function shapeSvg(s: PastelShape, ids: Ids): string {
  let defs = '';
  let paint: string;
  if (typeof s.c === 'string') paint = hex(s.c);
  else {
    const id = `${ids.prefix}${ids.n++}`;
    const [a, b, x1, y1, x2, y2] = s.c;
    defs = `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${hex(a)}"/><stop offset="1" stop-color="${hex(b)}"/></linearGradient></defs>`;
    paint = `url(#${id})`;
  }
  const look = s.w
    ? `fill="none" stroke="${paint}" stroke-width="${s.w}" stroke-linecap="round" stroke-linejoin="round"`
    : `fill="${paint}"`;
  const p = s.p;
  let el: string;
  if (typeof p === 'string') el = `<path d="${p}" ${look}/>`;
  else if (p.length === 5)
    el = `<rect x="${p[0]}" y="${p[1]}" width="${p[2]}" height="${p[3]}" rx="${p[4]}" ${look}/>`;
  else el = `<ellipse cx="${p[0]}" cy="${p[1]}" rx="${p[2]}" ry="${p[3]}" ${look}/>`;
  return defs + el;
}

// ——— the walk ———

type Box = [number, number, number, number]; // x0 y0 x1 y1
const grow = (b: Box | null, c: Box): Box =>
  b ? [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[2]), Math.max(b[3], c[3])] : c;
function mapped(m: M, [x0, y0, x1, y1]: Box): Box {
  const ps = [apply(m, x0, y0), apply(m, x1, y0), apply(m, x0, y1), apply(m, x1, y1)];
  const xs = ps.map((q) => q[0]);
  const ys = ps.map((q) => q[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

// A row of still parts gathering into one picture: SVG text in the current space, and its box.
type Chunk = { svg: string; box: Box | null };

const samples = (f: (frame: number) => number) => PASTEL_TIMES.map((t) => n4(f(t * FRAMES)));

const trackMove = keyed;

// `m`: from the part's own units to the space its picture is drawn in (the scene, or a moving
// group's picture at its unmoved pose). Still groups are drawn into the picture; a moving group
// is drawn unmoved and given a move round where its anchor sits; a fading part, a move of its
// opacity alone.
function walk(parts: readonly PastelPart[], m: M, ids: Ids, opacity: number): PastelNode[] {
  const out: PastelNode[] = [];
  let chunk: Chunk = { svg: '', box: null };
  const flush = () => {
    if (chunk.box) out.push({ k: 'img', image: picture(chunk) });
    chunk = { svg: '', box: null };
  };
  const still = (svg: string, box: Box) => {
    chunk.svg += svg;
    chunk.box = grow(chunk.box, box);
  };
  for (const part of parts) {
    const o = part.o;
    const fade = keyed(o);
    const alpha = typeof o === 'number' ? o : 1;
    if ('g' in part && moves(part)) {
      flush();
      const g = part;
      // Unmoved: its parts at its anchor put where the anchor rests, nothing turned or scaled.
      const x0 = sampleTrack(g.x ?? 0, 0);
      const y0 = sampleTrack(g.y ?? 0, 0);
      const inner = mul(m, mul(translate(x0, y0), translate(-(g.ax ?? 0), -(g.ay ?? 0))));
      const origin = apply(m, x0, y0);
      const lin: M = [m[0], m[1], m[2], m[3], 0, 0];
      const move: PastelMove = { origin: [n4(origin[0]), n4(origin[1])] };
      if (trackMove(g.x) || trackMove(g.y)) {
        const d = (f: number) =>
          apply(lin, sampleTrack(g.x ?? 0, f) - x0, sampleTrack(g.y ?? 0, f) - y0);
        move.x = samples((f) => d(f)[0]);
        move.y = samples((f) => d(f)[1]);
      }
      if (trackMove(g.r)) move.rotate = samples((f) => sampleTrack(g.r ?? 0, f));
      else if (g.r) move.rotate = samples(() => sampleTrack(g.r ?? 0, 0));
      if (trackMove(g.s) || trackMove(g.sx) || trackMove(g.sy) || g.s || g.sx || g.sy) {
        move.scaleX = samples((f) => sampleTrack(g.s ?? 1, f) * sampleTrack(g.sx ?? 1, f));
        move.scaleY = samples((f) => sampleTrack(g.s ?? 1, f) * sampleTrack(g.sy ?? 1, f));
      }
      if (fade) move.opacity = samples((f) => sampleTrack(o, f) * opacity);
      else if (alpha * opacity !== 1) move.opacity = samples(() => alpha * opacity);
      out.push({ k: 'move', move, kids: walk(g.g, inner, ids, 1) });
      continue;
    }
    if (fade || ('g' in part && alpha * opacity !== 1 && hasMoving(part.g))) {
      flush();
      const kids =
        'g' in part ? walk(part.g, mul(m, placement(part, 0)), ids, 1) : [shapeNode(part, m, ids)];
      const at = fade ? (f: number) => sampleTrack(o, f) * opacity : () => alpha * opacity;
      out.push({ k: 'move', move: { origin: [0, 0], opacity: samples(at) }, kids });
      continue;
    }
    if ('g' in part) {
      // A still group with nothing moving inside: drawn into the picture.
      if (!hasMoving(part.g)) {
        const pm = placement(part, 0);
        const inner = stillSvg(part.g, mul(m, pm), ids);
        if (inner.box)
          still(
            `<g transform="${mStr(pm)}"${alpha !== 1 ? ` opacity="${alpha}"` : ''}>${inner.svg}</g>`,
            inner.box,
          );
        continue;
      }
      flush();
      out.push(...walk(part.g, mul(m, placement(part, 0)), ids, alpha * opacity));
      continue;
    }
    const box = mapped(m, shapeBox(part));
    const svg = shapeSvg(part, ids);
    still(alpha !== 1 ? `<g opacity="${alpha}">${svg}</g>` : svg, box);
  }
  flush();
  // A still part's picture is drawn in the current space: wrap the row in the space's matrix.
  function picture(c: Chunk): PastelImage {
    const b = c.box as Box;
    const x = Math.floor(b[0] - PAD);
    const y = Math.floor(b[1] - PAD);
    const w = Math.ceil(b[2] + PAD) - x;
    const h = Math.ceil(b[3] + PAD) - y;
    const body = `<g transform="${mStr(m)}">${c.svg}</g>`;
    return {
      svg: `<svg viewBox="${x} ${y} ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${opacity !== 1 ? `<g opacity="${n4(opacity)}">${body}</g>` : body}</svg>`,
      box: [x, y, w, h],
    };
  }
  return out;
}

function shapeNode(s: PastelShape, m: M, ids: Ids): PastelNode {
  const b = mapped(m, shapeBox(s));
  const x = Math.floor(b[0] - PAD);
  const y = Math.floor(b[1] - PAD);
  const w = Math.ceil(b[2] + PAD) - x;
  const h = Math.ceil(b[3] + PAD) - y;
  return {
    k: 'img',
    image: {
      svg: `<svg viewBox="${x} ${y} ${w} ${h}" xmlns="http://www.w3.org/2000/svg"><g transform="${mStr(m)}">${shapeSvg(s, ids)}</g></svg>`,
      box: [x, y, w, h],
    },
  };
}

function hasMoving(parts: readonly PastelPart[]): boolean {
  return parts.some((p) => keyed(p.o) || ('g' in p && (moves(p) || hasMoving(p.g))));
}

// Parts drawn as they rest, in their own units (`m` only gives the box).
function stillSvg(parts: readonly PastelPart[], m: M, ids: Ids): Chunk {
  let svg = '';
  let box: Box | null = null;
  for (const part of parts) {
    const alpha = typeof part.o === 'number' ? part.o : 1;
    if ('g' in part) {
      const pm = placement(part, 0);
      const inner = stillSvg(part.g, mul(m, pm), ids);
      if (!inner.box) continue;
      svg += `<g transform="${mStr(pm)}"${alpha !== 1 ? ` opacity="${alpha}"` : ''}>${inner.svg}</g>`;
      box = grow(box, inner.box);
    } else {
      const s = shapeSvg(part, ids);
      svg += alpha !== 1 ? `<g opacity="${alpha}">${s}</g>` : s;
      box = grow(box, mapped(m, shapeBox(part)));
    }
  }
  return { svg, box };
}

// The scene as the player draws it.
export function pastelNodes(parts: readonly PastelPart[], prefix = 'p'): PastelNode[] {
  return walk(parts, ID, { n: 0, prefix }, 1);
}

// The scene standing still as one SVG (reduce motion, and where the player is not); `frame` another
// moment of its turn (the tests compare it with the player's moves).
export function pastelStill(parts: readonly PastelPart[], prefix = 'q', frame = 0): string {
  const ids: Ids = { n: 0, prefix };
  const draw = (ps: readonly PastelPart[]): string =>
    ps
      .map((p) => {
        const a = sampleTrack(p.o ?? 1, frame);
        const op = a !== 1 ? ` opacity="${n4(a)}"` : '';
        if ('g' in p) return `<g transform="${mStr(placement(p, frame))}"${op}>${draw(p.g)}</g>`;
        const s = shapeSvg(p, ids);
        return op ? `<g${op}>${s}</g>` : s;
      })
      .join('');
  return `<svg viewBox="0 0 ${PASTEL_W} ${PASTEL_H}" xmlns="http://www.w3.org/2000/svg">${draw(parts)}</svg>`;
}
