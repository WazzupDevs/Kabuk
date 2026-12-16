// SVG text → Lottie shape groups (the Lottie trial, 16 Aralık; docs/decisions/lottie-deneme.md).
// Reads only the small SVG the capsule drawing library writes (rect, circle, ellipse, path, line,
// polygon, polyline and g, with fill, stroke, opacity, fill-rule and transform) and turns each shape
// into a Lottie group whose path holds the shape's points with every transform already applied:
// nothing is redrawn by hand, the numbers come from the drawing. Anything else throws, so a new
// kind of drawing cannot slip into a file half drawn. Circles and ellipses become four cubic arcs
// (the usual 0.5523 handle), which is how Lottie players draw them too.

export type Pt = [number, number];
// An affine transform [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f.
export type Mat = [number, number, number, number, number, number];
const ID: Mat = [1, 0, 0, 1, 0, 0];

export function mul(m: Mat, n: Mat): Mat {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

function apply(m: Mat, [x, y]: Pt): Pt {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

function nums(s: string): number[] {
  return (s.match(/[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/gi) ?? []).map(Number);
}

export function parseTransform(s: string | undefined): Mat {
  let m = ID;
  if (!s) return m;
  const re = /(\w+)\s*\(([^)]*)\)/g;
  let hit: RegExpExecArray | null;
  while ((hit = re.exec(s))) {
    const [name, args] = [hit[1] ?? '', nums(hit[2] ?? '')];
    let t: Mat;
    if (name === 'translate') t = [1, 0, 0, 1, args[0] ?? 0, args[1] ?? 0];
    else if (name === 'scale') t = [args[0] ?? 1, 0, 0, args[1] ?? args[0] ?? 1, 0, 0];
    else if (name === 'rotate') {
      const r = ((args[0] ?? 0) * Math.PI) / 180;
      const [cx, cy] = [args[1] ?? 0, args[2] ?? 0];
      const rot: Mat = [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0];
      t = mul(mul([1, 0, 0, 1, cx, cy], rot), [1, 0, 0, 1, -cx, -cy]);
    } else if (name === 'matrix' && args.length === 6) t = args as Mat;
    else throw new Error(`transform not handled: ${hit[0]}`);
    m = mul(m, t);
  }
  return m;
}

// A sub-path: its start and cubic segments [c1, c2, end]; closed or open.
export type Sub = { start: Pt; segs: [Pt, Pt, Pt][]; closed: boolean };

const K = 0.5522847498307936;

function line(a: Pt, b: Pt): [Pt, Pt, Pt] {
  return [a, b, b];
}

// An SVG elliptical arc (endpoint form) as cubic segments, each at most a quarter turn.
function arc(
  p0: Pt,
  rxIn: number,
  ryIn: number,
  phiDeg: number,
  large: boolean,
  sweep: boolean,
  p1: Pt,
): [Pt, Pt, Pt][] {
  let rx = Math.abs(rxIn);
  let ry = Math.abs(ryIn);
  if (rx === 0 || ry === 0 || (p0[0] === p1[0] && p0[1] === p1[1])) return [line(p0, p1)];
  const phi = (phiDeg * Math.PI) / 180;
  const [cos, sin] = [Math.cos(phi), Math.sin(phi)];
  const dx = (p0[0] - p1[0]) / 2;
  const dy = (p0[1] - p1[1]) / 2;
  const x1 = cos * dx + sin * dy;
  const y1 = -sin * dx + cos * dy;
  const lam = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (lam > 1) {
    rx *= Math.sqrt(lam);
    ry *= Math.sqrt(lam);
  }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const co = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cx1 = (co * rx * y1) / ry;
  const cy1 = (-co * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (p0[0] + p1[0]) / 2;
  const cy = sin * cx1 + cos * cy1 + (p0[1] + p1[1]) / 2;
  const ang = (ux: number, uy: number, vx: number, vy: number) =>
    Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry);
  let dt = ang((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry);
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  const n = Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9);
  const step = dt / n;
  const h = (4 / 3) * Math.tan(step / 4);
  const at = (t: number): Pt => [
    cx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin,
    cy + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos,
  ];
  const d = (t: number): Pt => [
    -rx * Math.sin(t) * cos - ry * Math.cos(t) * sin,
    -rx * Math.sin(t) * sin + ry * Math.cos(t) * cos,
  ];
  const out: [Pt, Pt, Pt][] = [];
  for (let i = 0; i < n; i++) {
    const a = t1 + i * step;
    const b = a + step;
    const [pa, pb, da, db] = [at(a), at(b), d(a), d(b)];
    out.push([
      [pa[0] + h * da[0], pa[1] + h * da[1]],
      [pb[0] - h * db[0], pb[1] - h * db[1]],
      i === n - 1 ? p1 : pb,
    ]);
  }
  return out;
}

// The tokens of a path's `d`: commands and numbers; an arc's two flags may be written run together
// ("a2 2 0 014 0"), so they are read one digit each.
function tokens(d: string): (string | number)[] {
  const out: (string | number)[] = [];
  const re = /([MmLlHhVvCcSsQqTtAaZz])|([-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?)/gi;
  let cmd = '';
  let argIndex = 0;
  let pos = 0;
  while (pos < d.length) {
    const ch = d[pos] ?? '';
    if (/[\s,]/.test(ch)) {
      pos++;
      continue;
    }
    if (/[a-z]/i.test(ch) && !/e/i.test(ch)) {
      cmd = ch;
      argIndex = 0;
      out.push(ch);
      pos++;
      continue;
    }
    if (/[Aa]/.test(cmd) && (argIndex % 7 === 3 || argIndex % 7 === 4) && /[01]/.test(ch)) {
      out.push(Number(ch));
      argIndex++;
      pos++;
      continue;
    }
    re.lastIndex = pos;
    const hit = re.exec(d);
    if (!hit || hit.index !== pos) throw new Error(`path not read at ${pos}: ${d}`);
    out.push(Number(hit[0]));
    argIndex++;
    pos += hit[0].length;
  }
  return out;
}

export function parsePath(d: string): Sub[] {
  const toks = tokens(d);
  const subs: Sub[] = [];
  let sub: Sub | null = null;
  let cur: Pt = [0, 0];
  let start: Pt = [0, 0];
  let lastC: Pt | null = null; // the last cubic's second handle (for S)
  let lastQ: Pt | null = null; // the last quadratic's handle (for T)
  let i = 0;
  let cmd = '';
  const num = () => {
    const v = toks[i++];
    if (typeof v !== 'number') throw new Error(`number expected in ${d}`);
    return v;
  };
  const begin = () => {
    if (!sub) {
      sub = { start: cur, segs: [], closed: false };
      subs.push(sub);
    }
    return sub;
  };
  while (i < toks.length) {
    const t = toks[i];
    if (typeof t === 'string') {
      cmd = t;
      i++;
      if (cmd === 'Z' || cmd === 'z') {
        if (sub) {
          sub.closed = true;
          cur = start;
          sub = null;
        }
        lastC = lastQ = null;
        continue;
      }
    } else if (!cmd) throw new Error(`path starts without a command: ${d}`);
    const rel = cmd === cmd.toLowerCase();
    const P = (x: number, y: number): Pt => (rel ? [cur[0] + x, cur[1] + y] : [x, y]);
    const up = cmd.toUpperCase();
    if (up === 'M') {
      cur = P(num(), num());
      start = cur;
      sub = { start: cur, segs: [], closed: false };
      subs.push(sub);
      cmd = rel ? 'l' : 'L'; // further pairs are line-tos
      lastC = lastQ = null;
      continue;
    }
    const s = begin();
    let seg: [Pt, Pt, Pt];
    let nc: Pt | null = null;
    let nq: Pt | null = null;
    if (up === 'L') seg = line(cur, P(num(), num()));
    else if (up === 'H') {
      const x = num();
      seg = line(cur, [rel ? cur[0] + x : x, cur[1]]);
    } else if (up === 'V') {
      const y = num();
      seg = line(cur, [cur[0], rel ? cur[1] + y : y]);
    } else if (up === 'C') {
      seg = [P(num(), num()), P(num(), num()), P(num(), num())];
      nc = seg[1];
    } else if (up === 'S') {
      const c1: Pt = lastC ? [2 * cur[0] - lastC[0], 2 * cur[1] - lastC[1]] : cur;
      seg = [c1, P(num(), num()), P(num(), num())];
      nc = seg[1];
    } else if (up === 'Q' || up === 'T') {
      const q: Pt =
        up === 'Q' ? P(num(), num()) : lastQ ? [2 * cur[0] - lastQ[0], 2 * cur[1] - lastQ[1]] : cur;
      const end = P(num(), num());
      seg = [
        [cur[0] + (2 / 3) * (q[0] - cur[0]), cur[1] + (2 / 3) * (q[1] - cur[1])],
        [end[0] + (2 / 3) * (q[0] - end[0]), end[1] + (2 / 3) * (q[1] - end[1])],
        end,
      ];
      nq = q;
    } else if (up === 'A') {
      const [rx, ry, rot, large, sweep] = [num(), num(), num(), num(), num()];
      const end = P(num(), num());
      const segs = arc(cur, rx, ry, rot, large !== 0, sweep !== 0, end);
      s.segs.push(...segs);
      cur = end;
      lastC = lastQ = null;
      continue;
    } else throw new Error(`path command not handled: ${cmd}`);
    s.segs.push(seg);
    cur = seg[2];
    lastC = nc;
    lastQ = nq;
  }
  return subs;
}

function ellipseSub(cx: number, cy: number, rx: number, ry: number): Sub {
  // From the top, clockwise on screen (as Lottie's own ellipse runs).
  const [kx, ky] = [rx * K, ry * K];
  return {
    start: [cx, cy - ry],
    closed: true,
    segs: [
      [
        [cx + kx, cy - ry],
        [cx + rx, cy - ky],
        [cx + rx, cy],
      ],
      [
        [cx + rx, cy + ky],
        [cx + kx, cy + ry],
        [cx, cy + ry],
      ],
      [
        [cx - kx, cy + ry],
        [cx - rx, cy + ky],
        [cx - rx, cy],
      ],
      [
        [cx - rx, cy - ky],
        [cx - kx, cy - ry],
        [cx, cy - ry],
      ],
    ],
  };
}

function rectSub(x: number, y: number, w: number, h: number, rxIn?: number, ryIn?: number): Sub {
  let rx = rxIn ?? ryIn ?? 0;
  let ry = ryIn ?? rxIn ?? 0;
  rx = Math.min(Math.max(rx, 0), w / 2);
  ry = Math.min(Math.max(ry, 0), h / 2);
  if (rx === 0 || ry === 0) {
    return {
      start: [x, y],
      closed: true,
      segs: [
        line([x, y], [x + w, y]),
        line([x + w, y], [x + w, y + h]),
        line([x + w, y + h], [x, y + h]),
      ],
    };
  }
  const [kx, ky] = [rx * K, ry * K];
  const r = x + w;
  const b = y + h;
  return {
    start: [x + rx, y],
    closed: true,
    segs: [
      line([x + rx, y], [r - rx, y]),
      [
        [r - rx + kx, y],
        [r, y + ry - ky],
        [r, y + ry],
      ],
      line([r, y + ry], [r, b - ry]),
      [
        [r, b - ry + ky],
        [r - rx + kx, b],
        [r - rx, b],
      ],
      line([r - rx, b], [x + rx, b]),
      [
        [x + rx - kx, b],
        [x, b - ry + ky],
        [x, b - ry],
      ],
      line([x, b - ry], [x, y + ry]),
      [
        [x, y + ry - ky],
        [x + rx - kx, y],
        [x + rx, y],
      ],
    ],
  };
}

// One drawn shape: its sub-paths in the drawing's units with every transform applied, its paint,
// and the class it carried (the drawing marks the eyes `class="eye"`).
export type Shape = {
  tag: string;
  subs: Sub[];
  fill: string | null;
  fillOpacity: number;
  evenOdd: boolean;
  stroke: string | null;
  strokeOpacity: number;
  strokeWidth: number;
  cap: 'butt' | 'round' | 'square';
  join: 'miter' | 'round' | 'bevel';
  miter: number;
  opacity: number;
  cls: string;
};

type Attrs = Record<string, string>;

function attrs(s: string): Attrs {
  const out: Attrs = {};
  const re = /([\w:-]+)\s*=\s*"([^"]*)"/g;
  let hit: RegExpExecArray | null;
  while ((hit = re.exec(s))) out[hit[1] ?? ''] = hit[2] ?? '';
  return out;
}

const NAMED: Record<string, string> = { white: '#FFFFFF', black: '#000000' };

function color(v: string | undefined): string | null | undefined {
  if (v === undefined) return undefined;
  if (v === 'none') return null;
  const c = NAMED[v] ?? v;
  if (/^#[0-9a-f]{3}$/i.test(c)) return `#${[...c.slice(1)].map((h) => h + h).join('')}`;
  if (/^#[0-9a-f]{6}$/i.test(c)) return c;
  throw new Error(`colour not handled: ${v}`);
}

// Paint SVG passes down from a <g> to its shapes.
type Inherit = {
  m: Mat;
  opacity: number;
  fill: string | null;
  fillOpacity: number;
  evenOdd: boolean;
  stroke: string | null;
  strokeOpacity: number;
  strokeWidth: number;
  cap: Shape['cap'];
  join: Shape['join'];
  miter: number;
  cls: string;
};

const ROOT: Inherit = {
  m: ID,
  opacity: 1,
  fill: '#000000',
  fillOpacity: 1,
  evenOdd: false,
  stroke: null,
  strokeOpacity: 1,
  strokeWidth: 1,
  cap: 'butt',
  join: 'miter',
  miter: 4,
  cls: '',
};

const SKIP = [
  'defs',
  'clipPath',
  'mask',
  'use',
  'image',
  'text',
  'linearGradient',
  'radialGradient',
];

function inherit(p: Inherit, a: Attrs): Inherit {
  const fill = color(a.fill);
  const stroke = color(a.stroke);
  if (a.style) throw new Error('style attribute not handled');
  if (a['clip-path'] || a.mask || a.filter) throw new Error('clip, mask and filter not handled');
  const num = (v: string | undefined, d: number) => (v === undefined ? d : Number(v));
  return {
    m: mul(p.m, parseTransform(a.transform)),
    opacity: p.opacity * num(a.opacity, 1),
    fill: fill === undefined ? p.fill : fill,
    fillOpacity: num(a['fill-opacity'], p.fillOpacity),
    evenOdd: a['fill-rule'] ? a['fill-rule'] === 'evenodd' : p.evenOdd,
    stroke: stroke === undefined ? p.stroke : stroke,
    strokeOpacity: num(a['stroke-opacity'], p.strokeOpacity),
    strokeWidth: num(a['stroke-width'], p.strokeWidth),
    cap: (a['stroke-linecap'] as Shape['cap'] | undefined) ?? p.cap,
    join: (a['stroke-linejoin'] as Shape['join'] | undefined) ?? p.join,
    miter: num(a['stroke-miterlimit'], p.miter),
    cls: [p.cls, a.class ?? ''].filter(Boolean).join(' '),
  };
}

function mapSub(m: Mat, s: Sub): Sub {
  return {
    start: apply(m, s.start),
    closed: s.closed,
    segs: s.segs.map(([a, b, c]) => [apply(m, a), apply(m, b), apply(m, c)]),
  };
}

function geometry(tag: string, a: Attrs): Sub[] {
  const n = (k: string, d = 0) => (a[k] === undefined ? d : Number(a[k]));
  if (tag === 'rect') {
    const rx = a.rx === undefined ? undefined : n('rx');
    const ry = a.ry === undefined ? undefined : n('ry');
    return [rectSub(n('x'), n('y'), n('width'), n('height'), rx, ry)];
  }
  if (tag === 'circle') return [ellipseSub(n('cx'), n('cy'), n('r'), n('r'))];
  if (tag === 'ellipse') return [ellipseSub(n('cx'), n('cy'), n('rx'), n('ry'))];
  if (tag === 'path') return parsePath(a.d ?? '');
  if (tag === 'line')
    return [
      {
        start: [n('x1'), n('y1')],
        closed: false,
        segs: [line([n('x1'), n('y1')], [n('x2'), n('y2')])],
      },
    ];
  if (tag === 'polygon' || tag === 'polyline') {
    const v = nums(a.points ?? '');
    const pts: Pt[] = [];
    for (let i = 0; i + 1 < v.length; i += 2) pts.push([v[i] ?? 0, v[i + 1] ?? 0]);
    const first = pts[0];
    if (!first) return [];
    return [
      {
        start: first,
        closed: tag === 'polygon',
        segs: pts.slice(1).map((p, i) => line(pts[i] ?? first, p)),
      },
    ];
  }
  throw new Error(`element not handled: <${tag}>`);
}

// The shapes of an SVG fragment, in drawing order (first drawn first).
export function shapesOf(svg: string, base: Mat = ID): Shape[] {
  const out: Shape[] = [];
  const stack: Inherit[] = [{ ...ROOT, m: base }];
  const re = /<(\/?)([a-zA-Z]+)\b([^>]*?)(\/?)>/g;
  let skipDepth = 0;
  let hit: RegExpExecArray | null;
  while ((hit = re.exec(svg))) {
    const [, close, tag = '', rest = '', self] = hit;
    if (skipDepth > 0) {
      if (SKIP.includes(tag) && !self) skipDepth += close ? -1 : 1;
      continue;
    }
    if (SKIP.includes(tag)) {
      if (tag !== 'defs' || self) {
        if (!self) skipDepth = 1;
        continue;
      }
      skipDepth = 1;
      continue;
    }
    const top = stack[stack.length - 1] ?? ROOT;
    if (tag === 'svg') {
      if (!close) stack.push(top);
      else stack.pop();
      continue;
    }
    if (tag === 'g') {
      if (close) stack.pop();
      else if (!self) stack.push(inherit(top, attrs(rest)));
      continue;
    }
    if (close) continue;
    const a = attrs(rest);
    const p = inherit(top, a);
    const det = p.m[0] * p.m[3] - p.m[1] * p.m[2];
    const sx = Math.hypot(p.m[0], p.m[1]);
    const sy = Math.hypot(p.m[2], p.m[3]);
    if (p.stroke && Math.abs(sx - sy) > 1e-6) {
      throw new Error(`a stroke under an uneven scale cannot be baked: <${tag}>`);
    }
    out.push({
      tag,
      subs: geometry(tag, a).map((s) => mapSub(p.m, s)),
      fill: p.fill,
      fillOpacity: p.fillOpacity,
      evenOdd: p.evenOdd,
      stroke: p.stroke,
      strokeOpacity: p.strokeOpacity,
      strokeWidth: p.strokeWidth * Math.sqrt(Math.abs(det)),
      cap: p.cap,
      join: p.join,
      miter: p.miter,
      opacity: p.opacity,
      cls: p.cls,
    });
    if (!self) stack.push(p); // a shape with children (none in the drawing): keep the stack even
  }
  return out;
}

// ---- Lottie ----

const r4 = (v: number) => Math.round(v * 1e4) / 1e4;
const rgb = (hex: string): [number, number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [r4((n >> 16) / 255), r4(((n >> 8) & 255) / 255), r4((n & 255) / 255), 1];
};

export type LottieShape = Record<string, unknown>;

export function bezier(s: Sub): LottieShape {
  const v: Pt[] = [s.start];
  const o: Pt[] = [];
  const i: Pt[] = [[0, 0]];
  for (const [c1, c2, end] of s.segs) {
    const prev = v[v.length - 1] ?? s.start;
    o.push([c1[0] - prev[0], c1[1] - prev[1]]);
    v.push(end);
    i.push([c2[0] - end[0], c2[1] - end[1]]);
  }
  o.push([0, 0]);
  // A closed path that came back to its start ends on the start: one vertex, its in-handle kept.
  const last = v[v.length - 1] ?? s.start;
  if (s.closed && v.length > 1 && Math.hypot(last[0] - s.start[0], last[1] - s.start[1]) < 1e-9) {
    v.pop();
    o.pop();
    i[0] = i.pop() ?? [0, 0];
  }
  const p = (a: Pt[]) => a.map(([x, y]) => [r4(x), r4(y)]);
  return { ty: 'sh', ks: { a: 0, k: { i: p(i), o: p(o), v: p(v), c: s.closed } } };
}

const CAP = { butt: 1, round: 2, square: 3 } as const;
const JOIN = { miter: 1, round: 2, bevel: 3 } as const;

export function staticTransform(opacity = 100): LottieShape {
  return {
    ty: 'tr',
    p: { a: 0, k: [0, 0] },
    a: { a: 0, k: [0, 0] },
    s: { a: 0, k: [100, 100] },
    r: { a: 0, k: 0 },
    o: { a: 0, k: opacity },
    sk: { a: 0, k: 0 },
    sa: { a: 0, k: 0 },
  };
}

// One shape as a Lottie group: its paths, then stroke over fill (Lottie paints the item listed
// first on top), then its opacity.
export function shapeGroup(s: Shape, name: string): LottieShape {
  const it: LottieShape[] = s.subs.map(bezier);
  if (s.stroke && s.strokeWidth > 0) {
    it.push({
      ty: 'st',
      c: { a: 0, k: rgb(s.stroke) },
      o: { a: 0, k: r4(s.strokeOpacity * 100) },
      w: { a: 0, k: r4(s.strokeWidth) },
      lc: CAP[s.cap],
      lj: JOIN[s.join],
      ml: s.miter,
    });
  }
  if (s.fill) {
    it.push({
      ty: 'fl',
      c: { a: 0, k: rgb(s.fill) },
      o: { a: 0, k: r4(s.fillOpacity * 100) },
      r: s.evenOdd ? 2 : 1,
    });
  }
  it.push(staticTransform(r4(s.opacity * 100)));
  return { ty: 'gr', nm: name, it };
}
