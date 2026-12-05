// A line of text as SVG path data, read straight from a TrueType file (glyf outlines, no kerning):
// react-native-svg cannot find a font registered at run time (expo-font), so the sign-up scenes'
// own words are drawn as shapes. Pure, no dependency; the kayit scenes' generator uses it
// (signupScenes.ts). Simple and composite glyphs, cmap formats 4 and 12.

type Point = { x: number; y: number; on: boolean };
type Glyph = { contours: Point[][] };

export type Font = {
  unitsPerEm: number;
  advance: (glyph: number) => number;
  glyphOf: (code: number) => number;
  outline: (glyph: number) => Glyph;
};

export function readFont(buffer: Uint8Array): Font {
  const v = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const tables = new Map<string, number>();
  const count = v.getUint16(4);
  for (let i = 0; i < count; i++) {
    const at = 12 + i * 16;
    const tag = String.fromCharCode(
      v.getUint8(at),
      v.getUint8(at + 1),
      v.getUint8(at + 2),
      v.getUint8(at + 3),
    );
    tables.set(tag, v.getUint32(at + 8));
  }
  const table = (tag: string): number => {
    const at = tables.get(tag);
    if (at === undefined) throw new Error(`glyphPath: no ${tag} table`);
    return at;
  };
  const head = table('head');
  const unitsPerEm = v.getUint16(head + 18);
  const longLoca = v.getInt16(head + 50) === 1;
  const numGlyphs = v.getUint16(table('maxp') + 4);
  const hmtx = table('hmtx');
  const metrics = v.getUint16(table('hhea') + 34);
  const loca = table('loca');
  const glyf = table('glyf');

  const advance = (g: number): number => v.getUint16(hmtx + Math.min(g, metrics - 1) * 4);
  const glyphOffset = (g: number): [number, number] => {
    const a = longLoca ? v.getUint32(loca + g * 4) : v.getUint16(loca + g * 2) * 2;
    const b = longLoca ? v.getUint32(loca + g * 4 + 4) : v.getUint16(loca + g * 2 + 2) * 2;
    return [glyf + a, glyf + b];
  };

  // cmap: the Unicode subtable.
  const cmap = table('cmap');
  const subtables = v.getUint16(cmap + 2);
  let sub = -1;
  let rank = 0;
  for (let i = 0; i < subtables; i++) {
    const platform = v.getUint16(cmap + 4 + i * 8);
    const encoding = v.getUint16(cmap + 6 + i * 8);
    const offset = cmap + v.getUint32(cmap + 8 + i * 8);
    const kind = v.getUint16(offset);
    // The full Unicode table, then the basic one.
    const here =
      platform === 3 && encoding === 10 && kind === 12
        ? 3
        : platform === 3 && encoding === 1 && kind === 4
          ? 2
          : platform === 0 && (kind === 4 || kind === 12)
            ? 1
            : 0;
    if (here > rank) {
      rank = here;
      sub = offset;
    }
  }
  if (sub < 0) throw new Error('glyphPath: no cmap');
  const format = v.getUint16(sub);
  const glyphOf = (code: number): number => {
    if (format === 12) {
      const groups = v.getUint32(sub + 12);
      for (let i = 0; i < groups; i++) {
        const at = sub + 16 + i * 12;
        const start = v.getUint32(at);
        const end = v.getUint32(at + 4);
        if (code >= start && code <= end) return v.getUint32(at + 8) + (code - start);
      }
      return 0;
    }
    if (format !== 4) throw new Error(`glyphPath: cmap format ${format}`);
    const segX2 = v.getUint16(sub + 6);
    const ends = sub + 14;
    const starts = ends + segX2 + 2;
    const deltas = starts + segX2;
    const ranges = deltas + segX2;
    for (let i = 0; i < segX2; i += 2) {
      if (code > v.getUint16(ends + i)) continue;
      const start = v.getUint16(starts + i);
      if (code < start) return 0;
      const range = v.getUint16(ranges + i);
      if (range === 0) return (code + v.getInt16(deltas + i)) & 0xffff;
      const g = v.getUint16(ranges + i + range + (code - start) * 2);
      return g === 0 ? 0 : (g + v.getInt16(deltas + i)) & 0xffff;
    }
    return 0;
  };

  const outline = (g: number, depth = 0): Glyph => {
    if (g >= numGlyphs || depth > 6) return { contours: [] };
    const [from, to] = glyphOffset(g);
    if (from === to) return { contours: [] };
    const n = v.getInt16(from);
    if (n >= 0) return simple(from, n);
    // Composite: the components moved (and scaled) into place.
    const contours: Point[][] = [];
    let at = from + 10;
    for (;;) {
      const flags = v.getUint16(at);
      const index = v.getUint16(at + 2);
      at += 4;
      let dx: number;
      let dy: number;
      if (flags & 1) {
        dx = v.getInt16(at);
        dy = v.getInt16(at + 2);
        at += 4;
      } else {
        dx = v.getInt8(at);
        dy = v.getInt8(at + 1);
        at += 2;
      }
      if (!(flags & 2)) {
        dx = 0;
        dy = 0;
      }
      let a = 1;
      let b = 0;
      let c = 0;
      let d = 1;
      const f2 = (o: number) => v.getInt16(o) / 16384;
      if (flags & 8) {
        a = d = f2(at);
        at += 2;
      } else if (flags & 0x40) {
        a = f2(at);
        d = f2(at + 2);
        at += 4;
      } else if (flags & 0x80) {
        a = f2(at);
        b = f2(at + 2);
        c = f2(at + 4);
        d = f2(at + 6);
        at += 8;
      }
      for (const contour of outline(index, depth + 1).contours) {
        contours.push(
          contour.map((p) => ({
            x: a * p.x + c * p.y + dx,
            y: b * p.x + d * p.y + dy,
            on: p.on,
          })),
        );
      }
      if (!(flags & 0x20)) break;
    }
    return { contours };
  };

  const simple = (from: number, n: number): Glyph => {
    let at = from + 10;
    const ends: number[] = [];
    for (let i = 0; i < n; i++) {
      ends.push(v.getUint16(at));
      at += 2;
    }
    const points = (ends[n - 1] ?? -1) + 1;
    at += 2 + v.getUint16(at);
    const flags: number[] = [];
    while (flags.length < points) {
      const f = v.getUint8(at++);
      flags.push(f);
      if (f & 8) {
        let repeat = v.getUint8(at++);
        while (repeat-- > 0) flags.push(f);
      }
    }
    const coords = (short: number, same: number): number[] => {
      const out: number[] = [];
      let value = 0;
      for (let i = 0; i < points; i++) {
        const f = flags[i] ?? 0;
        if (f & short) {
          const d = v.getUint8(at++);
          value += f & same ? d : -d;
        } else if (!(f & same)) {
          value += v.getInt16(at);
          at += 2;
        }
        out.push(value);
      }
      return out;
    };
    const xs = coords(2, 16);
    const ys = coords(4, 32);
    const contours: Point[][] = [];
    let start = 0;
    for (const end of ends) {
      const contour: Point[] = [];
      for (let i = start; i <= end; i++) {
        contour.push({ x: xs[i] ?? 0, y: ys[i] ?? 0, on: ((flags[i] ?? 0) & 1) === 1 });
      }
      contours.push(contour);
      start = end + 1;
    }
    return { contours };
  };

  return { unitsPerEm, advance, glyphOf, outline: (g) => outline(g) };
}

const r2 = (n: number) => String(Math.round(n * 100) / 100);

// One contour as path data: quadratic curves between the points, an off-curve pair meeting at its
// middle.
function contourPath(points: Point[], at: (p: Point) => [number, number]): string {
  const n = points.length;
  if (n === 0) return '';
  const first = points.findIndex((p) => p.on);
  let start: Point;
  let order: Point[];
  if (first >= 0) {
    start = points[first] as Point;
    order = [...points.slice(first + 1), ...points.slice(0, first)];
  } else {
    const a = points[0] as Point;
    const b = points[n - 1] as Point;
    start = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: true };
    order = points;
  }
  const pt = (p: Point) => at(p).map(r2).join(' ');
  let d = `M${pt(start)}`;
  let i = 0;
  while (i < order.length) {
    const p = order[i] as Point;
    if (p.on) {
      d += `L${pt(p)}`;
      i += 1;
      continue;
    }
    const next = order[i + 1] ?? start;
    if (next.on || i + 1 >= order.length) {
      d += `Q${pt(p)} ${pt(next)}`;
      i += 2;
    } else {
      d += `Q${pt(p)} ${pt({ x: (p.x + next.x) / 2, y: (p.y + next.y) / 2, on: true })}`;
      i += 1;
    }
  }
  return `${d}Z`;
}

export type TextRun = {
  text: string;
  x: number;
  y: number;
  size: number;
  letterSpacing: number;
  anchor: 'start' | 'middle' | 'end';
};

// The text's outlines at `size`, its baseline at `y`; `middle` and `end` as the browser sets them
// (the spacing after the last letter counts in the width).
export function textPath(font: Font, run: TextRun): string {
  const scale = run.size / font.unitsPerEm;
  const glyphs = [...run.text].map((ch) => font.glyphOf(ch.codePointAt(0) ?? 0));
  const width = glyphs.reduce((sum, g) => sum + font.advance(g) * scale + run.letterSpacing, 0);
  let pen =
    run.anchor === 'middle' ? run.x - width / 2 : run.anchor === 'end' ? run.x - width : run.x;
  let d = '';
  for (const g of glyphs) {
    const ox = pen;
    for (const contour of font.outline(g).contours) {
      d += contourPath(contour, (p) => [ox + p.x * scale, run.y - p.y * scale]);
    }
    pen += font.advance(g) * scale + run.letterSpacing;
  }
  return d;
}
