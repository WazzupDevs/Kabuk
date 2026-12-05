// A small reader for the kayit scenes' flat SVG: a tree of tags, text back from it, and the box a
// part covers in the scene (rects, circles, ellipses and paths under translate, scale, rotate and
// matrix transforms; curve points count whole, so the box is a little wide, never narrow). The
// scenes generator cuts the moving parts out of a scene with it (signupScenes.ts).

export type Node = { tag: string; attrs: Record<string, string>; children: Node[] };

const TAG = /<(\/?)([A-Za-z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;
const ATTR = /([\w:-]+)="([^"]*)"/g;

export function parseSvg(xml: string): Node {
  const root: Node = { tag: '#root', attrs: {}, children: [] };
  const stack: Node[] = [root];
  for (const m of xml.matchAll(TAG)) {
    const [, closing, tag, rest, selfClosing] = m;
    if (closing) {
      stack.pop();
      continue;
    }
    const attrs: Record<string, string> = {};
    for (const a of (rest ?? '').matchAll(ATTR)) attrs[a[1] as string] = a[2] as string;
    const node: Node = { tag: tag as string, attrs, children: [] };
    (stack[stack.length - 1] as Node).children.push(node);
    if (!selfClosing) stack.push(node);
  }
  const first = root.children[0];
  if (!first) throw new Error('svgDom: empty');
  return first;
}

export function serialize(node: Node): string {
  const attrs = Object.entries(node.attrs)
    .map(([k, v]) => ` ${k}="${v}"`)
    .join('');
  if (node.children.length === 0) return `<${node.tag}${attrs}/>`;
  return `<${node.tag}${attrs}>${node.children.map(serialize).join('')}</${node.tag}>`;
}

export type Box = [number, number, number, number];
export type Matrix = readonly [number, number, number, number, number, number];
export const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

export function multiply(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

function numbers(s: string): number[] {
  return [...s.matchAll(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)].map((m) => Number(m[0]));
}

export function transformOf(attr: string | undefined): Matrix {
  let m = IDENTITY;
  for (const t of (attr ?? '').matchAll(/(\w+)\(([^)]*)\)/g)) {
    const n = numbers(t[2] as string);
    const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = n;
    let next: Matrix = IDENTITY;
    if (t[1] === 'translate') next = [1, 0, 0, 1, a, n.length > 1 ? b : 0];
    else if (t[1] === 'scale') next = [a, 0, 0, n.length > 1 ? b : a, 0, 0];
    else if (t[1] === 'rotate') {
      const r = (a * Math.PI) / 180;
      const rot: Matrix = [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0];
      next = n.length > 2 ? multiply(multiply([1, 0, 0, 1, b, c], rot), [1, 0, 0, 1, -b, -c]) : rot;
    } else if (t[1] === 'matrix') next = [a, b, c, d, e, f];
    m = multiply(m, next);
  }
  return m;
}

// Every point a path passes or steers by, in the path's own coordinates.
function pathPoints(d: string): [number, number][] {
  const out: [number, number][] = [];
  let x = 0;
  let y = 0;
  let sx = 0;
  let sy = 0;
  for (const seg of d.matchAll(/([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g)) {
    const cmd = seg[1] as string;
    const n = numbers(seg[2] as string);
    const rel = cmd === cmd.toLowerCase();
    const up = cmd.toUpperCase();
    const step: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 };
    if (up === 'Z') {
      x = sx;
      y = sy;
      continue;
    }
    const size = step[up] ?? 2;
    for (let i = 0; i + size <= n.length; i += size) {
      const p = n.slice(i, i + size);
      const bx = rel ? x : 0;
      const by = rel ? y : 0;
      if (up === 'H') {
        x = (p[0] ?? 0) + bx;
      } else if (up === 'V') {
        y = (p[0] ?? 0) + by;
      } else if (up === 'A') {
        const rx = Math.abs(p[0] ?? 0);
        const ry = Math.abs(p[1] ?? 0);
        const ex = (p[5] ?? 0) + bx;
        const ey = (p[6] ?? 0) + by;
        const cx = (x + ex) / 2;
        const cy = (y + ey) / 2;
        out.push([cx - rx, cy - ry], [cx + rx, cy + ry]);
        x = ex;
        y = ey;
      } else {
        for (let k = 0; k + 1 < size; k += 2) {
          out.push([(p[k] ?? 0) + bx, (p[k + 1] ?? 0) + by]);
        }
        x = (p[size - 2] ?? 0) + bx;
        y = (p[size - 1] ?? 0) + by;
      }
      if (up === 'M') {
        sx = x;
        sy = y;
      }
      out.push([x, y]);
    }
  }
  return out;
}

function grow(box: Box | null, x: number, y: number): Box {
  return box
    ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)]
    : [x, y, x, y];
}

// The box (x0, y0, x1, y1) of a part, in the coordinates its parents give it; null: draws nothing.
export function boxOf(node: Node, parent: Matrix = IDENTITY): Box | null {
  if (node.tag === 'defs' || node.tag === 'linearGradient' || node.tag === 'pattern') return null;
  const m = multiply(parent, transformOf(node.attrs.transform));
  const num = (k: string) => Number(node.attrs[k] ?? 0);
  const pad = node.attrs.stroke ? num('stroke-width') / 2 : 0;
  const at = (box: Box | null, x: number, y: number): Box =>
    grow(box, m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]);
  let box: Box | null = null;
  let local: [number, number][] = [];
  if (node.tag === 'rect') {
    local = [
      [num('x'), num('y')],
      [num('x') + num('width'), num('y') + num('height')],
    ];
  } else if (node.tag === 'circle') {
    const r = num('r');
    local = [
      [num('cx') - r, num('cy') - r],
      [num('cx') + r, num('cy') + r],
    ];
  } else if (node.tag === 'ellipse') {
    local = [
      [num('cx') - num('rx'), num('cy') - num('ry')],
      [num('cx') + num('rx'), num('cy') + num('ry')],
    ];
  } else if (node.tag === 'path') {
    local = pathPoints(node.attrs.d ?? '');
  }
  for (const [x, y] of local) box = at(box, x, y);
  for (const child of node.children) {
    const b = boxOf(child, m);
    if (b) box = grow(grow(box, b[0], b[1]), b[2], b[3]);
  }
  if (!box) return null;
  const scale = Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
  const edge = pad * scale;
  return [box[0] - edge, box[1] - edge, box[2] + edge, box[3] + edge];
}
