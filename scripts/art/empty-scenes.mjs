// Usage: pnpm art:empty → apps/mobile/assets/empty/<scene>.json, every empty, error and offline
// state's scene (theme/pastelArt.ts). Generated files: change this, never the JSON.
import fs from 'node:fs';
const out = new URL('../../apps/mobile/assets/empty/', import.meta.url);
const N = '211B40',
  I = '14112B',
  P = '8C6CFF',
  V = '6246CC',
  K = 'FF5C93',
  M = '4FD1A5',
  A = 'FFB32C',
  B = '3BA9FF',
  O = 'FF7A59',
  C = 'FFFFFF',
  Y = 'FFF4D6',
  G = '40B473',
  D = '704535',
  TQ = '00B8A9',
  L = 'B9A6FF',
  PE = 'FFAC88',
  R = 'F14B41',
  LM = 'C9D94B',
  TZ = 'F591B9',
  HR = 'F2B53A',
  SL = '9AA4B2';
const hex = (s) => [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
const mix = (a, b, f) =>
  hex(a)
    .map((x, i) =>
      Math.round(x + (hex(b)[i] - x) * f)
        .toString(16)
        .padStart(2, '0')
        .toUpperCase(),
    )
    .join('');
const hi = (a, f = 0.32) => mix(a, C, f);
const lo = (a, f = 0.23) => mix(a, N, f);
const grad = (a, b, x1, y1, x2, y2) => [a, b, x1, y1, x2, y2];
const DEF = { x: 0, y: 0, r: 0, s: 1, sx: 1, sy: 1, o: 1, ax: 0, ay: 0, name: '' };
function g(items, o = {}) {
  const d = { g: items.flat(9).filter(Boolean) };
  for (const k of Object.keys(DEF))
    if (o[k] !== undefined && (Array.isArray(o[k]) || o[k] !== DEF[k])) d[k] = o[k];
  return d;
}
const r3 = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
function loop(v, ...kv) {
  const seq = [0, v, ...kv, 120, v].map(r3);
  for (let i = 2; i < seq.length; i += 2)
    if (!(seq[i - 2] < seq[i])) throw new Error('keys ' + seq);
  return seq;
}
const bob = (y, d = 5) => loop(y, 30, y - d, 90, y + d);
const wig = (a = 0, d = 6) => loop(a, 32, a - d, 86, a + d);
const pop = (at, d = 0.2) => loop(1, at - 10, 1, at, 1 + d, at + 12, 1);
const glow = (a, b) => loop(0, a, 0, a + 6, 1, b - 6, 1, b, 0);
const shp = (z, c, w = 0, o = 1) =>
  Object.assign({ p: z, c }, w ? { w } : {}, o !== 1 ? { o } : {});
const rect = (x, y, w, h, rad, c, o = 1) => shp([x, y, w, h, rad], c, 0, o);
const oval = (x, y, rx, ry, c, o = 1, w = 0) => shp([x, y, rx, ry], c, w, o);
const dot = (x, y, r, c, o = 1) => oval(x, y, r, r, c, o);
const ring = (x, y, r, c, w = 3) => oval(x, y, r, r, c, 1, w);
const line = (d, c, w = 3, o = 1) => shp(d, c, w, o);
const at = (x, y, items, o = {}) => g(items, { ...o, x, y });
const STAR = 'M0 -12Q1 -1 11 0Q1 1 0 12Q-1 1 -11 0Q-1 -1 0 -12Z';
const gleam = (x, y, r, col, t = 48) =>
  at(x, y, [shp(STAR, col)], {
    s: loop(r * 0.08, t - 16, r * 0.05, t, r * 0.13, t + 19, r * 0.068),
    r: wig(0, 14),
  });
const ticks = (x, y, deg, col, t) =>
  at(x, y, [line('M0 -7V-18 M-10 -5L-17 -13 M10 -5L17 -13', col, 4)], {
    r: deg,
    o: glow(t, t + 24),
    s: pop(t + 10),
  });
const blobs = [
  'M56 180C36 130 23 89 84 65C126 49 193 25 241 40C287 53 311 80 313 139C315 207 278 232 197 235C119 238 73 229 56 180Z',
  'M42 162C21 132 84 60 133 39C193 14 212 40 253 71C305 111 343 125 307 176C284 210 218 243 144 232C91 224 74 206 42 162Z',
  'M46 164C46 108 90 68 158 32C200 10 226 40 268 75C318 113 333 122 302 180C283 214 271 232 224 234L136 234C77 234 46 217 46 164Z',
  'M44 111C40 72 99 45 156 36C219 25 283 49 310 108C350 187 270 195 215 221C161 249 86 242 72 198Z',
  'M53 129C37 68 60 38 138 33C199 27 217 48 280 84C347 123 322 165 281 211C246 250 148 239 100 219C58 201 62 170 53 129Z',
];
function leaves(x, y, b, mirror, scale = 1) {
  const v = [
    [-63, 32, 7],
    [-40, 47, 9],
    [-17, 55, 10],
    [9, 48, 9],
    [38, 41, 8],
    [61, 29, 7],
  ].map(([r, h, w], j) => {
    const co = [hi(b, 0.27), b, hi(b, 0.33), lo(b, 0.03), hi(b, 0.24), b][j];
    return g(
      [
        shp(
          `M0 1Q${-w * 2} ${r3(-h * 0.52)} -2 ${-h + 2}Q0 ${-h - 1} 2 ${-h + 2}Q${w * 2} ${r3(-h * 0.47)} 0 1Z`,
          grad(hi(co, 0.18), lo(co, 0.08), 0, -h, 0, 1),
        ),
        line(`M0 -2L0 ${r3(-h * 0.67)}`, C, 2.1, 0.6),
      ],
      { r },
    );
  });
  return at(x, y, v, {
    s: scale,
    sx: mirror ? -1 : 1,
    r: wig(0, mirror ? 3 : -4),
    name: 'Yapraklar',
  });
}
function backdrop(i, col) {
  const parts = [
    shp(blobs[(i - 1) % 5], grad(hi(col, 0.715), hi(col, 0.9), 111, 42, 242, 216)),
    shp(
      'M96 142C90 100 132 116 177 79C226 39 272 74 278 123C285 172 245 168 202 193C152 223 105 195 96 142Z',
      C,
      0,
      0.35,
    ),
    oval(180, 241, 128, 10, hi(col, 0.69)),
    oval(180, 240, 93, 5.5, col, 0.095),
  ];
  [
    [28, 106, 3, M],
    [86, 31, 3, A],
    [284, 26, 3.2, K],
    [315, 49, 3, B],
    [48, 151, 2.7, M],
  ].forEach(([x, y, r, c], j) => parts.push(dot(x, y + ((j * i) % 10) - 4, r, c)));
  parts.push(
    gleam(54, 64, 7, col, 30 + (i % 20)),
    gleam(331, 91, 7, A, 86 - (i % 20)),
    gleam(313, 140, 6, B, 58 + (i % 20)),
  );
  const co = hi(col, 0.43);
  return [
    g(parts, { name: 'Pastel leke' }),
    leaves(68, 240, co, false, 0.85),
    i % 3 === 1 ? leaves(40, 241, co, false, 0.49) : null,
    leaves(298, 240, co, true, 0.8),
  ];
}
// A shadow is still while what stands on it is still; under something that rises it narrows with
// the height, on the same keys (`lift`), so the two never drift apart.
const lift = (y, ground, k) =>
  y.map((v, i) => (i % 2 ? r3(Math.max(0.3, 1 - Math.max(0, ground - v) * k)) : v));
const shadow = (x, w = 49, sx) =>
  at(x, 240, [oval(0, 0, w, 6, N, 0.115)], sx ? { sx } : {});
// A steady turn round the loop: read in a straight line, it ends a whole number of turns on.
const spin = (to) => ({ l: [0, 0, 120, to] });
const flower = (x, y, c, s = 1) =>
  at(
    x,
    y,
    [
      ...[0, 1, 2, 3, 4].map((j) =>
        dot(r3(7 * Math.cos((j * 2 * Math.PI) / 5)), r3(7 * Math.sin((j * 2 * Math.PI) / 5)), 5, c),
      ),
      dot(0, 0, 5, Y),
    ],
    { s },
  );
function hat(tag) {
  if (['music', 'radio', 'phones'].includes(tag)) {
    const co = { music: A, radio: N, phones: 'FFADBA' }[tag];
    const a = [line('M-52 -154 C-57 -224 57 -224 52 -154', tag !== 'phones' ? N : 'FFD1D8', 10)];
    for (const x of [-52, 52])
      a.push(
        rect(x - 11, -174, 22, 40, 11, lo(co)),
        rect(x - 11, -174, 22, 35, 11, co),
        rect(x - 6, -168, 6, 17, 3, tag !== 'radio' ? hi(co, 0.6) : M),
      );
    if (tag === 'radio')
      a.push(line('M-53 -141 Q-47 -125 -27 -129', N, 4), rect(-33, -134, 18, 10, 5, N));
    return a;
  }
  if (tag === 'cap')
    return [
      shp(
        'M-51 -177Q-53 -215 -8 -215Q36 -217 48 -183Z',
        grad('B5A2BB', '746789', -14, -217, 17, -179),
      ),
      line('M-13 -211Q-36 -204 -38 -189', 'D9BFC4', 3),
      shp('M-66 -177Q-56 -189 -10 -188L48 -184Q34 -176 -17 -175Z', '544667'),
      line('M-36 -179L-15 -181', A, 4),
    ];
  if (tag === 'knit' || tag === 'helm') {
    const a = [
      shp(
        'M-52 -180Q-48 -216 -7 -219Q42 -221 52 -180Z',
        grad('67C9FF', '298BE5', -26, -218, 24, -185),
      ),
      line('M-21 -211L-17 -185M0 -215V-185M21 -211L17 -185', '196BBC', 4),
      rect(-56, -187, 112, 11, 5, '237FD4'),
      rect(-56, -187, 112, 6, 3, '77D7FF'),
    ];
    if (tag === 'knit') a.push(dot(0, -218, 7, '268ADD'));
    return a;
  }
  if (tag === 'bunny')
    return [
      [-1, -17],
      [1, 17],
    ].map(([j, x]) =>
      at(x, -192, [rect(-11, -48, 22, 57, 11, K), rect(-6, -42, 12, 42, 6, 'FFBED7')], {
        r: wig(12 * j, 6 * j),
      }),
    );
  if (tag === 'flowers')
    return [
      [-43, -174, K],
      [-31, -189, A],
      [-16, -198, TQ],
      [0, -202, K],
      [16, -198, P],
      [31, -189, A],
      [43, -174, K],
    ].map(([x, y, c]) => flower(x, y, c, 0.79));
  if (tag === 'sleep')
    return [
      shp('M-49 -182Q-47 -221 -7 -221Q42 -224 55 -185L34 -180Z', R),
      rect(-51, -189, 102, 14, 7, Y),
      line('M-29 -201Q-22 -211 -6 -211', 'FF9885', 4),
      at(49, bob(-184, 3), [dot(0, 0, 10, Y)]),
    ];
  if (tag === 'pencil')
    return [
      g(
        [
          rect(-32, -208, 67, 11, 4, A),
          rect(-33, -208, 14, 11, 3, K),
          shp('M35 -208L53 -202L35 -197Z', 'F4C796'),
          shp('M46 -205L55 -202L46 -200Z', N),
        ],
        { x: 6, y: -196, ay: -202, r: -18 },
      ),
    ];
  if (tag === 'bow')
    return [
      ...hat('cap'),
      shp('M-21 -119L0 -109L21 -119V-94L0 -104L-21 -94Z', R),
      dot(0, -107, 7, 'C23C42'),
    ];
  if (tag === 'safari' || tag === 'country') {
    const co = tag === 'safari' ? '89543B' : 'C77836';
    return [
      shp('M-36 -185L-31 -207Q-29 -217 -16 -214Q0 -209 16 -214Q29 -217 31 -207L36 -185Z', co),
      rect(-36, -194, 72, 9, 4, D),
      oval(0, -182, 66, 7, lo(co, 0.32)),
      oval(-1, -186, 65, 5, co),
      line('M-28 -201L-26 -206', hi(co), 4),
    ];
  }
  if (tag === 'crown' || tag === 'tiara')
    return [
      shp(
        'M-38 -180L-43 -206L-21 -193L0 -218L21 -193L43 -206L38 -180Z',
        grad('FFDF64', 'EF8D22', -5, -216, 14, -179),
      ),
      rect(-41, -185, 82, 8, 4, 'FFDB65'),
      dot(0, -218, 6, K),
      dot(-42, -206, 4, A),
      dot(42, -206, 4, A),
      dot(0, -194, 6, K),
      dot(-22, -191, 4, TQ),
      dot(22, -191, 4, TQ),
    ];
  if (tag === 'party')
    return [
      shp('M-34 -183L-3 -226Q0 -230 3 -226L34 -183Z', K),
      line('M-19 -201H18M-8 -215H8', Y, 6),
      rect(-37, -190, 74, 9, 4, A),
      dot(0, -227, 7, A),
    ];
  if (tag === 'chef')
    return [
      rect(-40, -209, 80, 29, 7, 'D4CFDF'),
      oval(-30, -211, 21, 18, 'D4CFDF'),
      oval(0, -220, 25, 19, 'D4CFDF'),
      oval(30, -211, 21, 18, 'D4CFDF'),
      rect(-38, -210, 76, 26, 5, C),
      dot(-30, -212, 18, C),
      oval(0, -219, 23, 18, C),
      dot(30, -212, 18, C),
      line('M-34 -192H34', 'DFE6F8', 4),
    ];
  if (tag === 'barista')
    return [
      shp('M-48 -184Q-46 -218 0 -218Q45 -215 45 -184Z', D),
      rect(-55, -191, 110, 12, 6, '54302D'),
      dot(24, -199, 4, 'E6A975'),
    ];
  if (tag === 'cat')
    return [
      shp(
        'M-45 -168L-47 -207Q-45 -214 -39 -210L-12 -193L14 -193L39 -210Q45 -214 47 -207L45 -168Z',
        'ED83AA',
      ),
      shp('M-39 -186V-201L-24 -190M39 -186V-201L24 -190', 'FFCEE2'),
    ];
  if (tag === 'beanie')
    return [
      shp(
        'M-50 -178Q-50 -222 0 -222Q50 -222 50 -178Z',
        grad('FF9DBE', 'E8457C', -20, -220, 20, -180),
      ),
      rect(-54, -186, 108, 13, 6, 'C9356A'),
      line('M-40 -181H40', 'FF9DBE', 3),
      dot(0, -224, 9, Y),
    ];
  if (tag === 'bandana')
    return [
      shp(
        'M-50 -176Q-48 -214 0 -216Q48 -214 50 -176Z',
        grad('FFC266', 'F29922', -20, -214, 20, -178),
      ),
      dot(-24, -196, 4, Y),
      dot(4, -204, 4, Y),
      dot(26, -190, 4, Y),
      shp('M44 -184L66 -196L62 -176Z', 'F29922'),
    ];
  return [];
}
function face(look, kind, blink, cheer, extra) {
  const style = (m) => {
    if (m === 'happy') return [line('M-22 2Q-15 -11 -7 2 M7 2Q15 -11 22 2', I, 6)];
    if (m === 'sleep') return [line('M-22 -2Q-15 9 -7 -2 M7 -2Q15 9 22 -2', I, 5)];
    if (m === 'dizzy') return [line('M-21 -7L-7 7M-21 7L-7 -7M7 -7L21 7M7 7L21 -7', I, 5)];
    if (m === 'sad')
      return [dot(-14, 2, 6.6, I), dot(14, 2, 6.6, I), line('M-24 -8L-7 -13M7 -13L24 -8', I, 3.4)];
    if (m === 'wow')
      return [dot(-14, 0, 8.4, I), dot(14, 0, 8.4, I), dot(-11, -3, 2.4, C), dot(17, -3, 2.4, C)];
    return [dot(-14, 0, 7.4, I), dot(14, 0, 7.4, I)];
  };
  let q = style(kind);
  if (cheer) {
    const [t, end] = cheer;
    const op = glow(t, end);
    q = [
      g(q, { o: op.map((v, j) => (j % 2 ? r3(1 - v) : v)) }),
      g(style(kind !== 'happy' ? 'happy' : 'dots'), { o: op }),
    ];
  }
  const sy =
    kind === 'sleep' || kind === 'dizzy'
      ? 1
      : loop(
          1,
          blink - 3,
          1,
          blink,
          0.1,
          blink + 3,
          1,
          blink + 52,
          1,
          blink + 55,
          0.12,
          blink + 58,
          1,
        );
  return at(look, 0, [q, extra], { sy });
}
const LOOK = loop(3, 37, 5, 73, -2, 100, 3);
// The capsule kanki: no arms, the body says it (lean, hop, look, blink, cheer).
function actor(x, w, col, tag, o = {}) {
  const look = o.look ?? LOOK;
  const blink = o.blink ?? 29;
  const caps = [
    rect(-50, -200, 100, 200, 50, grad(hi(col, 0.11), col, -18, -195, 25, -83)),
    shp('M16.7 -197.1C36.1 -190.4 50 -171.9 50 -150V-50C50 -28.1 36.1 -9.6 16.7 -2.9Z', I, 0, 0.12),
    rect(-36, -173, 72, 40, 20, I, 0.06),
    rect(-36, -175, 72, 40, 20, C),
    at(0, -155, [
      face(
        look,
        o.kind ?? 'dots',
        blink,
        o.cheer,
        o.blush ? [dot(-27, 12, 5, K, 0.32), dot(27, 12, 5, K, 0.32)] : null,
      ),
    ]),
    ...hat(tag),
  ];
  if (tag === 'crown' || tag === 'flowers' || tag === 'tiara')
    caps.push(
      at(look, -155, [line('M-18 -4L-24 -10 M18 -4L24 -10', I, 3.6)], {
        sy: loop(
          1,
          blink - 3,
          1,
          blink,
          0.1,
          blink + 3,
          1,
          blink + 52,
          1,
          blink + 55,
          0.12,
          blink + 58,
          1,
        ),
      }),
    );
  return at(x, o.y ?? 238, [caps, o.front], {
    r: o.rot ?? wig(0, 2),
    s: w / 100,
    sy: o.sy,
    name: tag,
  });
}
function bubble(x, y, col, r, small = false) {
  const b = [
    shp('M-26 13L-35 40Q-33 42 -11 24Z', lo(col, 0.08)),
    rect(-45, -30, 90, 58, 20, lo(col, 0.12)),
    rect(-45, -33, 90, 56, 20, grad(hi(col, 0.24), col, 0, -30, 0, 4)),
    rect(-33, -25, 33, 4, 2, C, 0.51),
  ];
  if (small) b.push(rect(-28, -12, 53, 6, 3, C), rect(-28, 1, 31, 6, 3, C));
  else
    for (let j = 0; j < 3; j++) {
      const a = 7 + j * 7;
      b.push(
        at(-21 + 21 * j, loop(0, a, 0, a + 7, -8, a + 15, 0, a + 60, 0, a + 67, -8, a + 75, 0), [
          dot(0, 0, 5.8, C),
        ]),
      );
    }
  return at(x, bob(y, small ? -5 : 5), b, {
    s: small ? wig(0.76, 0.05) : wig(0.96, -0.05),
    r: wig(r, 4),
    sx: small ? -1 : 1,
    name: 'Balon',
  });
}
const plane = (c) => [
  shp('M-38 -2L36 -24L13 26L-4 9L-16 21L-18 8Z', hi(c, 0.4)),
  shp('M-18 8L36 -24L-6 11L-16 21Z', lo(c)),
  shp('M-6 11L36 -24L13 26Z', c),
];
const lens = () => [
  line('M29 29L64 64', N, 15),
  line('M46 46L65 65', I, 17),
  line('M39 36L36 39', A, 10),
  dot(0, 0, 39, grad('E0FAFF', '89DEEC', -18, -22, 20, 30), 0.84),
  ring(0, 0, 40, N, 9),
  line('M-26 -3Q-23 -24 -5 -26', C, 5),
];
const board_legs = (x) =>
  at(x, 172, [
    line('M0 -7L-40 66M0 -7L40 66M0 -7V66', '996345', 7),
    line('M-39 66H-36M36 66H39', D, 8),
  ]);
const question = (c) => [line('M-7 -6C-7 -16 8 -16 7 -6Q7 -2 0 1V3', c, 4.5), dot(0, 10, 2.7, c)];
const steam = (x, y, c) =>
  [0, 1].map((j) =>
    at(
      x + 11 * j,
      loop(y, 26 + 15 * j, y - 12, 57 + 15 * j, y - 20, 61 + 15 * j, y),
      [line('M0 0C-10 -10 9 -14 0 -25', c, 3)],
      { o: glow(2 + j * 16, 59 + j * 16), sx: 1 - 2 * j },
    ),
  );
const zz = (x, y, j, s = 1) =>
  at(x, bob(y - 25 * j, 6), [line('M-6 -7H6L-6 7H6', '6498F4', 4)], {
    s: wig((0.85 + j * 0.15) * s, 0.18),
  });
const pin = (c) => [
  shp('M0 21C-3 21 -18 3 -18 -6A18 18 0 1 1 18 -6C18 3 3 21 0 21Z', c),
  dot(0, -6, 7, C),
];
const cup = (c) => [
  rect(-14, -25, 28, 25, 6, c),
  rect(-14, -25, 28, 5, 2, hi(c, 0.3)),
  ring(14, -13, 7, lo(c, 0.1), 4),
];
const card = (w, h, c, lines = 2) => [
  rect(-w / 2 + 2, -h / 2 + 4, w, h, 12, lo(c, 0.35), 0.18),
  rect(-w / 2, -h / 2, w, h, 12, C),
  rect(-w / 2, -h / 2, w, 9, 4, c),
  ...Array.from({ length: lines }, (_, k) =>
    rect(-w / 2 + 12, -h / 2 + 22 + k * 13, (w - 24) * (k % 2 ? 0.62 : 1), 6, 3, hi(c, 0.62)),
  ),
];
const lock = (c) => [
  line('M-11 -6V-16Q-11 -29 0 -29Q11 -29 11 -16V-6', lo(c, 0.3), 7),
  rect(-19, -8, 38, 31, 9, grad(hi(c, 0.2), c, 0, -8, 0, 23)),
  dot(0, 4, 4.5, lo(c, 0.45)),
  rect(-2, 4, 4, 9, 2, lo(c, 0.45)),
];

// [id, colour, build(put)]
const scenes = [];
const scene = (id, col, f) => scenes.push([id, col, f]);

scene('mailbox', P, (put) =>
  put(
    shadow(160),
    actor(160, 70, P, 'music', {
      look: loop(3, 39, 6, 62, -6, 82, -6, 103, 3),
      cheer: [83, 113],
      rot: wig(0, 3),
    }),
    bubble(258, 69, K, 3),
    bubble(81, 109, TQ, -4, true),
    gleam(253, 158, 12, A),
  ),
);
scene('search', O, (put) => {
  [
    [214, 160],
    [222, 136],
    [232, 114],
    [246, 96],
  ].forEach(([x, y], j) => put(at(x, y, [dot(0, 0, 4, 'F0A270')], { s: pop(36 - j * 6, 0.5) })));
  put(
    shadow(130),
    actor(130, 68, O, 'cap', { look: loop(3, 29, 6, 55, 2, 89, 5), rot: wig(0, 3) }),
    at(loop(262, 30, 250, 60, 270, 90, 252), bob(78, 7), lens(), { s: 0.86, r: wig(-8, 10) }),
    gleam(318, 178, 10, A, 70),
  );
});
scene('dm', B, (put) => {
  put(shadow(125), actor(125, 67, B, 'knit', { kind: 'happy', cheer: [20, 80], rot: wig(0, 2) }));
  [
    [183, 137],
    [181, 120],
    [183, 103],
    [190, 88],
    [203, 76],
    [218, 70],
    [235, 67],
    [251, 70],
    [264, 77],
  ].forEach(([x, y], j) =>
    put(
      at(x, y, [dot(0, 0, 3.1, hi(B, 0.27))], {
        o: loop(0.46, 8 + j * 4, 0.46, 15 + j * 4, 1, 48 + j * 4, 0.46),
      }),
    ),
  );
  put(
    at(
      loop(275, 17, 183, 33, 192, 58, 267, 86, 290),
      loop(65, 17, 133, 33, 86, 58, 74, 86, 48),
      plane('789EFF'),
      {
        s: loop(0.96, 12, 0.05, 18, 0.08, 32, 0.62, 54, 0.89, 74, 1),
        o: loop(1, 12, 0, 18, 0, 29, 1),
        r: loop(-3, 15, -55, 35, -22, 58, 20, 84, -6),
      },
    ),
    gleam(231, 161, 11, A, 78),
  );
});
scene('archive', P, (put) =>
  put(
    shadow(174, 88),
    rect(93, 124, 170, 92, 12, '503499'),
    rect(85, 121, 183, 21, 4, 'B6A1FF'),
    actor(174, 56, K, 'bunny', {
      y: loop(188, 21, 235, 41, 235, 60, 177, 72, 192, 94, 186),
      kind: 'happy',
      cheer: [11, 59],
      rot: wig(-1, 3),
    }),
    at(
      loop(267, 23, 224, 49, 224, 70, 274),
      loop(74, 23, 171, 49, 171, 70, 65),
      [
        shp(
          'M-20 -27Q-20 -32 -14 -32H14Q20 -32 20 -27V27Q20 33 14 29L0 18L-14 29Q-20 33 -20 27Z',
          grad('FFD979', 'EE9926', -12, -28, 14, 26),
        ),
        line('M-10 -20H8', Y, 4),
      ],
      { r: wig(14, 12) },
    ),
    shp('M90 131H266L249 237H106Z', grad('9C82FE', '6243CB', 174, 132, 174, 237)),
    rect(91, 126, 175, 14, 6, 'B9A2FF'),
    shp('M92 140L52 116L75 111L109 126Z', 'A48AF4'),
    shp('M265 140L296 112L281 107L249 126Z', 'A48AF4'),
    rect(140, 170, 76, 25, 12, 'EFEDFF'),
    rect(154, 179, 48, 7, 3.5, L),
  ),
);
scene('door', M, (put) => {
  put(
    shadow(122),
    actor(122, 68, M, 'flowers', {
      cheer: [52, 86],
      look: loop(4, 40, 7, 80, 7, 100, 4),
      rot: loop(0, 40, 3, 80, 3, 100, 0),
    }),
    rect(206, 42, 94, 198, 11, D),
    rect(215, 51, 76, 187, 4, grad('FFF5B2', 'FFBF58', 282, 87, 214, 176)),
    rect(214, 232, 87, 8, 4, 'DC973C'),
    gleam(277, 128, 10, C, 60),
  );
  put(
    at(
      213,
      51,
      [
        shp('M0 0L75 9V191L0 187Z', grad('C3915C', '8B5437', -1, 0, 75, 87)),
        line('M10 77H64V172H10Z', '7F5036', 4),
        dot(62, 99, 6, A),
        rect(13, 22, 45, 32, 4, C),
        line('M15 26L35 40L56 26', TQ, 4),
      ],
      { sx: loop(0.71, 26, 1, 42, 1, 66, 0.4, 84, 0.45), name: 'Kapı' },
    ),
  );
});
scene('bell', B, (put) => {
  put(
    shadow(129),
    actor(129, 69, B, 'sleep', { kind: 'sleep', rot: wig(-3, 3), y: bob(238, -3) }),
    at(66, 76, [shp('M0 -17Q-3 6 22 5C16 23 -13 22 -15 1Q-16 -11 0 -17Z', A)], { r: wig(0, 9) }),
  );
  put(
    at(
      255,
      44,
      [
        rect(-4, -12, 8, 17, 4, N),
        dot(0, 4, 9, 'DB9029'),
        at(0, 75, [line('M0 8V28', D, 6), dot(0, 31, 12, 'DC8B27')], { r: wig(0, 13) }),
        shp(
          'M-42 54C-42 -1 42 -1 42 54V74L55 91Q58 97 48 97H-48Q-58 97 -55 91L-42 74Z',
          grad('FFDE72', 'F39B22', -26, 12, 34, 93),
        ),
        line('M-27 55V44Q-27 33 -17 28', 'FFF0AA', 8),
        rect(-56, 90, 112, 9, 4, 'F5A328'),
      ],
      { r: wig(-1, 6) },
    ),
  );
  put(zz(161, 79, 0), zz(180, 79, 1));
});
scene('calendar', O, (put) => {
  put(
    shadow(108),
    actor(108, 65, TQ, 'pencil', { kind: 'happy', cheer: [47, 83], look: 5, rot: wig(2, 3) }),
    board_legs(242),
  );
  const cells = [
    rect(-70, 0, 140, 140, 16, 'E7B290'),
    rect(-70, -6, 140, 140, 16, C),
    rect(-70, -6, 140, 37, 15, O),
    rect(-70, 14, 140, 18, 0, O),
  ];
  for (const k of [-1, 1]) cells.push(rect(k * 39 - 5, -17, 10, 27, 5, N));
  for (let j = 0; j < 12; j++) {
    const x = -45 + (j % 4) * 30,
      y = 56 + Math.floor(j / 4) * 28;
    cells.push(
      at(x, y, [
        rect(-10, -10, 20, 20, 5, 'FFE1D2'),
        rect(-10, -10, 20, 20, 5, O, glow(10 + 6 * j, 41 + 6 * j)),
      ]),
    );
  }
  put(at(242, 49, cells, { r: wig(-1, 3), name: 'Takvim' }));
});
scene('bench', K, (put) => {
  put(
    shadow(129),
    actor(129, 67, HR, 'bow', { look: loop(4, 46, 2, 77, 6), rot: wig(1, 2), cheer: [69, 102] }),
  );
  const wing = at(-2, 0, [shp('M4 4Q-22 12 -31 -9Q-20 -15 2 -5Z', M)], {
    r: loop(-12, 19, 12, 32, 52, 40, -14, 46, 52, 53, -6, 62, 52, 72, -16),
  });
  put(
    at(
      224,
      loop(161, 20, 163, 39, 127, 51, 136, 63, 120, 82, 162),
      [
        shp('M-12 2L-42 -12Q-36 6 -22 11Z', TQ),
        oval(0, 0, 25, 17, TQ),
        dot(16, -15, 16, M),
        dot(21, -18, 3, I),
        shp('M30 -17L43 -12L30 -10Z', A),
        wing,
      ],
      { r: wig(-3, 6) },
    ),
    at(269, bob(67, 10), plane(P), { r: wig(-7, 15) }),
    gleam(183, 68, 6, K, 57),
  );
});
scene('gate', M, (put) =>
  put(
    shadow(121),
    actor(121, 67, G, 'helm', { kind: 'happy', cheer: [40, 66], rot: wig(0, 2) }),
    at(
      247,
      bob(108, 6),
      [
        shp('M0 -65L61 -43V-2Q60 49 0 72Q-60 49 -61 -2V-43Z', lo(M, 0.36)),
        shp(
          'M0 -65L54 -43V-5Q52 42 0 63Q-56 41 -61 -4V-43Z',
          grad('66DCB2', '24A580', -12, -64, 38, 72),
        ),
        shp('M2 -52L47 -36V-4Q46 29 2 51Z', C, 0, 0.17),
        g([line('M-25 -1L-7 17L27 -19', C, 11)], { s: pop(48, 0.27) }),
      ],
      { r: wig(1, 4) },
    ),
    ticks(299, 49, 48, G, 37),
  ),
);
scene('radio', P, (put) =>
  put(
    shadow(117),
    actor(117, 67, L, 'radio', { kind: 'sleep', rot: wig(0, 4) }),
    at(
      248,
      bob(141, 5),
      [
        line('M-37 -41L-57 -90', N, 6),
        dot(-57, -90, 7, N),
        rect(-63, -43, 126, 93, 20, V),
        rect(-63, -48, 126, 91, 20, grad('AA93FF', '7A59EF', -28, -47, 26, 35)),
        dot(-24, 0, 24, '493788'),
        at(-24, 0, [dot(0, 0, 13, L)], {
          s: loop(1, 19, 1.3, 33, 0.82, 46, 1.28, 58, 0.91, 93, 0.87),
        }),
        rect(15, -22, 33, 8, 4, C),
        rect(15, -5, 26, 8, 4, C),
        rect(15, 12, 20, 8, 4, C),
        rect(-46, -39, 42, 6, 3, 'D1C6FF'),
      ],
      { r: wig(-2, 3) },
    ),
    at(
      295,
      55,
      [dot(0, 0, 23, K), shp('M-14 -5H-7L3 -13V13L-7 5H-14Z', C), line('M-13 -15L14 14', C, 4)],
      { s: pop(52) },
    ),
  ),
);
scene('rack', A, (put) => {
  put(
    shadow(119),
    actor(119, 64, B, 'safari', { look: loop(5, 20, 4, 40, -5, 63, -5, 83, 5), rot: wig(0, 3) }),
    line('M183 239H213 M284 239H314 M198 238V47H299V238 M185 47H312', N, 7),
    line('M198 57V71 M299 57V71', hi(N), 3),
  );
  [225, 272].forEach((x, j) =>
    put(
      at(
        x,
        47,
        [
          line(
            'M-4 1C-4 -7 6 -7 6 0C6 7 0 5 0 13L-21 29Q-24 33 -18 33H18Q24 33 21 29L0 13',
            '89839C',
            3,
          ),
        ],
        {
          r: loop(
            1,
            12 + j * 9,
            -17,
            29 + j * 9,
            14,
            46 + j * 9,
            -10,
            63 + j * 9,
            8,
            80 + j * 9,
            -3,
            102 + j * 9,
            1,
          ),
        },
      ),
    ),
  );
  put(
    at(78, bob(65, 6), [dot(0, 0, 23, C), ...question(A)], { r: wig(-9, 8), s: pop(45) }),
    gleam(266, 166, 9, A),
  );
});
scene('shelf', P, (put) => {
  put(shadow(113), actor(113, 65, P, 'crown', { cheer: [62, 95], look: loop(5, 40, 7, 80, 3) }));
  for (const y of [88, 180])
    put(rect(186, y, 131, 12, 6, '936147'), rect(186, y, 131, 6, 3, 'CCA073'));
  put(
    g(
      [
        rect(205, 54, 12, 34, 2, C),
        rect(220, 46, 11, 42, 2, C),
        shp('M233 54L244 49L257 84L245 88Z', C),
        dot(284, 73, 15, 'C5B5FF'),
      ],
      { o: 0.49 },
    ),
    at(
      249,
      180,
      [
        rect(-4, -48, 8, 22, 4, 'A96034'),
        dot(0, -48, 6, 'E18D19'),
        shp('M-26 -4Q-22 -40 0 -40Q22 -40 26 -4Z', grad('FFDF80', 'F29922', -13, -41, 6, 0)),
        line('M-15 -19Q-12 -27 -8 -28', Y, 4),
        rect(-31, -8, 62, 8, 4, 'EC951F'),
      ],
      {
        sy: loop(1, 32, 1, 40, 0.76, 47, 1.2, 53, 0.94, 61, 1),
        r: loop(0, 34, 0, 49, 9, 58, -6, 66, 2, 76, 0),
      },
    ),
    ticks(283, 130, 35, A, 43),
    gleam(214, 135, 8, A, 59),
  );
});
const GIFT_HOP = loop(238, 40, 238, 48, 226, 56, 238);
scene('giftbox', K, (put) => {
  put(
    shadow(111, 49, lift(GIFT_HOP, 238, 0.02)),
    actor(111, 63, LM, 'party', { cheer: [48, 88], y: GIFT_HOP }),
    shadow(241, 67),
    rect(184, 121, 114, 117, 10, grad('FF8EAD', 'F14479', 189, 118, 277, 221)),
    rect(268, 121, 30, 117, 10, 'CE3263', 0.27),
    rect(230, 122, 21, 116, 0, A),
    rect(184, 122, 114, 10, 5, N, 0.09),
  );
  [
    [196, 64, P],
    [215, 44, A],
    [258, 40, K],
    [310, 69, TQ],
    [274, 100, A],
    [171, 103, B],
  ].forEach(([x, y, co], j) =>
    put(
      at(
        loop(240, 24, 240, 55, x, 86, x + 8),
        loop(133, 24, 133, 53, y, 91, y + 65),
        [rect(-3, -6, 6, 12, 2, co)],
        { r: loop(28, 24, 28, 76, 243), o: glow(26 + j, 80 + j) },
      ),
    ),
  );
  put(
    at(
      240,
      loop(98, 15, 109, 22, 104, 27, 112, 45, 71, 53, 82, 76, 74, 96, 112, 104, 108),
      [
        shp('M0 -13C-82 -27 -38 -81 0 -19C35 -86 80 -28 0 -13Z', 'FFBB30'),
        line('M-13 -24Q-19 -35 -28 -34M13 -24Q19 -35 28 -34', 'E18022', 5),
        dot(0, -16, 11, 'FFDC6A'),
        rect(-65, -15, 130, 34, 8, 'D84472'),
        rect(-65, -18, 130, 32, 8, grad('FFA0BB', K, -51, -20, 0, 12)),
        rect(-11, -18, 22, 32, 0, 'FFCA4F'),
      ],
      { r: loop(-9, 14, 0, 22, -3, 27, 0, 48, -18, 73, -11, 96, 0, 104, -3) },
    ),
  );
});
scene('table', M, (put) =>
  put(
    g(
      [
        line('M-21 -58L-29 0M21 -58L29 0', N, 7),
        rect(-24, -122, 48, 62, 17, 'FF82AD'),
        rect(-24, -78, 48, 22, 6, K),
        rect(-33, -68, 66, 14, 7, 'ED4177'),
      ],
      { x: loop(281, 22, 299, 39, 296, 86, 296), y: 238 },
    ),
    actor(132, 58, M, 'chef', { y: 164, cheer: [31, 70] }),
    line('M86 158L74 238M225 158L237 238M111 158V220M203 158V220', D, 8),
    rect(63, 151, 187, 17, 8, 'AB7048'),
    rect(63, 151, 187, 9, 4, 'E0A565'),
    at(182, 151, [
      ring(12, -13, 8, V, 5),
      rect(-14, -25, 28, 25, 6, '4E59CE'),
      rect(-14, -25, 28, 5, 2, '728FFA'),
    ]),
    line('M208 12V49', N, 3),
    at(
      208,
      42,
      [
        shp('M0 2L-48 105H48Z', 'FFEBA6', 0, wig(0.22, 0.11)),
        dot(0, 24, 26, 'FFE996', wig(0.35, 0.23)),
        dot(0, 22, 11, 'FFE287'),
        shp('M-23 22Q-21 1 0 1Q21 1 23 22Z', A),
        rect(-24, 19, 48, 5, 2, 'FFCE6B'),
      ],
      { r: wig(2, 7) },
    ),
    ...steam(178, 116, TQ),
  ),
);
scene('counter', O, (put) => {
  put(
    actor(130, 63, PE, 'barista', { y: 182, kind: 'happy', cheer: [75, 108] }),
    rect(51, 155, 257, 84, 9, grad('D9A66E', '966241', 66, 149, 95, 235)),
    rect(51, 156, 257, 18, 5, D, 0.26),
  );
  for (let x = 77; x < 306; x += 29) put(rect(x, 174, 3, 64, 1.5, D, 0.25));
  put(
    rect(44, 146, 271, 16, 8, D),
    rect(44, 146, 271, 7, 3, 'B67B50'),
    at(245, 146, [
      rect(-30, -53, 60, 53, 10, N),
      rect(-23, -45, 45, 17, 6, '4E446B'),
      dot(14, -37, 4, M),
      line('M-15 -37H-4', L, 4),
      ring(8, -10, 5, Y),
      rect(-12, -19, 21, 19, 5, C),
    ]),
    ...steam(241, 86, O),
    at(293, 49, [bubble(0, 0, O, -2, true)], { s: 0.95, sx: -1 }),
  );
});
scene('alone', K, (put) => {
  put(
    shadow(133),
    actor(133, 65, G, 'tiara', { kind: 'happy', cheer: [22, 62], rot: wig(0, 2), look: 5 }),
    rect(208, 226, 24, 14, 4, SL),
    rect(208, 226, 24, 5, 2, hi(SL, 0.4)),
  );
  [
    [13, -105, K],
    [66, -82, A],
  ].forEach(([x, y, co], j) =>
    put(
      at(
        220,
        228,
        [
          line(`M0 0Q${x / 2 - 9} -56 ${x} ${y + 31}`, N, 2.2),
          at(
            x,
            y,
            [
              shp('M-6 40L0 27L7 40Z', lo(co, 0.21)),
              shp(
                'M0 35C-41 21 -39 -35 0 -35C39 -35 41 21 0 35Z',
                grad(hi(co, 0.4), co, -17, -19, 17, 16),
              ),
              line('M-15 -5Q-15 -15 -9 -19', C, 5, 0.65),
            ],
            { r: wig(-2 + 3 * j, 1.5) },
          ),
        ],
        { r: wig(0, 8 - j * 3), sy: wig(1, -0.07 + j * 0.16) },
      ),
    ),
  );
});
scene('board', A, (put) => {
  put(
    shadow(109),
    actor(109, 63, M, 'phones', { kind: 'happy', cheer: [28, 66], look: 5 }),
    line('M207 104L188 239M294 104L314 239', D, 8),
    rect(178, 30, 144, 133, 12, '996846'),
    rect(187, 39, 126, 115, 7, grad('F4D3A1', 'C99767', 193, 46, 298, 148)),
    dot(231, 132, 3, D),
  );
  [
    [221, 58, 'FFF5B3'],
    [277, 89, 'BDE3FF'],
  ].forEach(([x, y, c], j) =>
    put(
      at(
        x,
        y,
        [
          rect(-20, -4, 42, 47, 3, D, 0.19),
          rect(-22, -8, 44, 48, 3, c),
          rect(-14, 7, 27, 4, 2, N, 0.22),
          rect(-14, 16, 19, 4, 2, N, 0.22),
          shp('M10 40L22 28V40Z', hi(c, 0.65)),
          dot(0, -4, 6, [K, TQ][j]),
        ],
        {
          r: loop(
            -6 + 13 * j,
            28 + 8 * j,
            -4 + 12 * j,
            44 + 8 * j,
            15 + 10 * j,
            59 + 8 * j,
            -15,
            76 + 8 * j,
            2,
            89 + 8 * j,
            -7 + 12 * j,
          ),
        },
      ),
    ),
  );
});
scene('notebook', B, (put) => {
  put(
    shadow(97),
    actor(97, 63, P, 'chef', { cheer: [81, 110], look: 6 }),
    line('M166 209V238 M298 209V238', D, 7),
    rect(148, 205, 171, 10, 5, '966543'),
    shp('M156 107Q199 92 232 106Q266 92 308 107V205H156Z', 'A5CCFD'),
    shp('M160 109Q208 95 232 109V200Q207 188 160 198Z', C),
    shp('M232 109Q267 95 304 109V198Q266 188 232 200Z', grad('EBF1FF', C, 232, 124, 256, 119)),
    line('M232 109V198', 'AACCFF', 3),
    line('M174 127L215 122M174 144L214 139M174 161L204 157', 'B7D6FF', 4),
  );
  for (let j = 0; j < 3; j++) {
    const t = 7 + 25 * j;
    put(
      at(244, 123 + 18 * j, [rect(0, -2, 41 - j * 5, 5, 2, B)], {
        sx: loop(0.01, t, 0.01, t + 16, 1, 96, 1, 109, 0.01),
        o: glow(t - 5, 112),
      }),
    );
  }
  put(
    at(
      loop(244, 7, 244, 23, 285, 32, 244, 48, 280, 57, 244, 73, 275, 92, 297, 106, 244),
      loop(115, 7, 123, 23, 123, 32, 141, 48, 141, 57, 159, 73, 159, 92, 103, 106, 107),
      [
        shp('M0 0L-8 -20H8Z', 'F0B876'),
        shp('M0 0L-3 -8H3Z', N),
        rect(-8, -97, 16, 78, 3, A),
        rect(2, -94, 6, 75, 2, 'F38A2B'),
        rect(-8, -110, 16, 15, 4, K),
        rect(-8, -99, 16, 7, 2, V),
      ],
      { r: loop(39, 21, 27, 40, 36, 68, 29, 92, 18), s: 0.8 },
    ),
  );
});
scene('hidden', P, (put) => {
  put(
    at(loop(271, 22, 182, 43, 182, 70, 271), 240, [oval(0, 0, 44, 6, N, 0.11)]),
    actor(loop(278, 22, 186, 43, 186, 65, 286, 73, 279, 107, 281), 63, TZ, 'cat', {
      kind: 'happy',
      cheer: [16, 58],
      rot: loop(6, 23, -3, 44, 0, 66, 8, 86, 4),
    }),
  );
  [P, V, P].forEach((c, j) => {
    const x = 77 + j * 49,
      v = j % 2;
    put(
      at(x, 0, [
        shp(
          `M0 ${46 - 10 * v}L50 ${36 + 10 * v}V${229 + 10 * v}L0 ${239 - 10 * v}Z`,
          grad(hi(c, 0.29), c, 0, 130, 50, 126),
        ),
        j !== 1 ? rect(12, 62, 26, 39, 6, C, 0.22) : null,
      ]),
    );
  });
  put(
    at(
      150,
      120,
      [
        dot(0, 0, 27, C),
        shp('M-21 0Q0 -21 21 0Q0 21 -21 0Z', V),
        dot(0, 0, 7, C),
        line('M-17 -13L17 13', C, 8),
        line('M-17 -13L17 13', P, 4),
      ],
      { s: pop(46, 0.15) },
    ),
    ticks(309, 87, 50, K, 55),
  );
});
const PIN_HOP = loop(187, 25, 173, 50, 190, 64, 184, 84, 151, 100, 190, 110, 183);
scene('sign', O, (put) => {
  put(
    shadow(117),
    actor(117, 66, PE, 'country', { look: loop(5, 26, -5, 43, -5, 64, 5, 93, 5), rot: wig(0, 4) }),
    rect(239, 21, 11, 220, 5, '8C6349'),
    rect(240, 28, 4, 208, 2, 'BB865E'),
  );
  [O, B].forEach((c, j) =>
    put(
      at(
        245,
        63 + 50 * j,
        [
          g(
            [
              shp('M-55 -17H40L61 0L40 17H-55Z', lo(c, 0.1)),
              shp('M-55 -17H40L57 -3L40 11H-55Z', hi(c, 0.08)),
            ],
            { sx: 1 - 2 * j },
          ),
          ...question(C),
        ],
        {
          r: loop(
            0,
            14 + 30 * j,
            0,
            23 + 30 * j,
            10 - 20 * j,
            35 + 30 * j,
            -6 + 12 * j,
            47 + 30 * j,
            2,
            58 + 30 * j,
            0,
          ),
        },
      ),
    ),
  );
  put(
    at(309, 211, [oval(0, 0, 14, 4, K, 0.35)], { sx: lift(PIN_HOP, 190, 0.012) }),
    at(309, PIN_HOP, pin(K), {
      sy: loop(1, 45, 1, 50, 0.84, 57, 1, 95, 1, 101, 0.82, 109, 1),
    }),
  );
});

// The states that had the old drawing or none.
scene('map', TQ, (put) => {
  put(
    shadow(112),
    actor(112, 64, TQ, 'knit', { look: loop(6, 30, 6, 50, -4, 80, -4, 100, 6), rot: wig(1, 3) }),
    shadow(250, 74),
  );
  const fold = (x, c, d) =>
    shp(
      `M${x} ${d ? 120 : 112}L${x + 42} ${d ? 112 : 120}V${d ? 226 : 234}L${x} ${d ? 234 : 226}Z`,
      c,
    );
  put(fold(187, 'BFEFE6', 0), fold(229, '9BE3D6', 1), fold(271, 'BFEFE6', 0));
  put(line('M196 210Q222 160 246 186Q270 212 300 140', C, 5), dot(300, 140, 5, K, 0.5));
  put(
    at(250, 250, [oval(0, 0, 13, 4, K, 0.35)], { sx: loop(1, 40, 1, 52, 0.6, 64, 1) }),
    at(250, loop(98, 40, 98, 52, 70, 64, 98, 76, 94, 84, 98), pin(K), {
      sy: loop(1, 36, 1, 40, 0.84, 46, 1, 76, 1, 80, 0.9, 84, 1),
    }),
    ticks(222, 72, -30, TQ, 66),
    gleam(318, 182, 9, A, 30),
  );
});
scene('games', K, (put) => {
  put(
    shadow(116),
    actor(116, 66, K, 'beanie', { kind: 'happy', cheer: [50, 96], look: 5, rot: wig(0, 2) }),
    shadow(256, 62),
  );
  const cardG = (c, sym) => [
    rect(-24, -34, 48, 68, 9, lo(c, 0.3), 0.2),
    rect(-26, -36, 52, 70, 9, C),
    rect(-20, -30, 40, 58, 6, hi(c, 0.55)),
    sym,
  ];
  put(
    at(226, 225, cardG(P, dot(0, -1, 9, P)), { r: loop(-14, 40, -18, 80, -12) }),
    at(258, 220, cardG(A, shp('M0 -12L10 0L0 12L-10 0Z', 'F29922')), { r: loop(6, 50, 10, 90, 4) }),
    at(289, 226, cardG(TQ, shp('M0 10C-16 -2 -8 -14 0 -6C8 -14 16 -2 0 10Z', TQ)), {
      r: loop(18, 30, 14, 70, 20),
    }),
  );
  put(
    at(
      222,
      loop(112, 20, 112, 40, 64, 60, 112, 66, 106, 72, 112),
      [
        rect(-18, -18, 36, 36, 9, lo(B, 0.2)),
        rect(-18, -21, 36, 36, 9, B),
        dot(-8, -11, 3.6, C),
        dot(8, 5, 3.6, C),
        dot(0, -3, 3.6, C),
      ],
      { r: [0, 0, 20, 0, 60, 360, 120, 360] },
    ),
    ticks(312, 72, 40, K, 62),
  );
});
scene('binoc', B, (put) => {
  put(
    shadow(140),
    actor(140, 68, B, 'cap', {
      look: loop(-5, 30, -5, 60, 7, 90, 7, 110, -4),
      rot: loop(0, 30, -3, 60, -3, 75, 3, 105, 3),
      front: at(loop(-6, 30, -6, 60, 8, 90, 8, 110, -6), -158, [
        rect(-46, -16, 40, 36, 15, N),
        rect(6, -16, 40, 36, 15, N),
        rect(-8, -8, 16, 16, 5, lo(N, 0.2)),
        dot(-26, 2, 13, grad('E0FAFF', '89DEEC', -10, -10, 10, 12)),
        dot(26, 2, 13, grad('E0FAFF', '89DEEC', -10, -10, 10, 12)),
        line('M-32 -4Q-30 -9 -24 -10M20 -4Q22 -9 28 -10', C, 3),
      ]),
    }),
  );
  put(
    at(268, bob(82, 8), [dot(0, 0, 23, C), ...question(B)], { s: pop(58), r: wig(6, 8) }),
    gleam(236, 160, 10, A, 40),
    gleam(300, 170, 7, K, 90),
  );
  [0, 1, 2].forEach((j) =>
    put(at(222 + j * 20, 128 - j * 6, [dot(0, 0, 3.2, hi(B, 0.3))], { o: glow(60 + j * 8, 110) })),
  );
});
scene('stage', P, (put) => {
  put(
    rect(166, 52, 152, 8, 4, V),
    at(176, 60, [shp('M0 0H44Q30 60 40 168H0Z', grad('B39BFF', '7A59EF', 0, 0, 40, 100))], {
      sx: wig(1, 0.08),
    }),
    at(308, 60, [shp('M0 0H-44Q-30 60 -40 168H0Z', grad('B39BFF', '7A59EF', 0, 0, -40, 100))], {
      sx: wig(1, -0.08),
    }),
  );
  put(
    shp('M242 66L200 214H284Z', 'FFF1B8', 0, glow(20, 100)),
    rect(160, 214, 164, 16, 6, D),
    rect(160, 214, 164, 7, 3, 'B67B50'),
  );
  put(
    at(
      242,
      214,
      [
        line('M0 0V-62', N, 4),
        rect(-7, -80, 14, 22, 7, SL),
        rect(-7, -80, 14, 9, 4, hi(SL, 0.4)),
        oval(0, 0, 16, 4, N),
      ],
      { r: wig(0, 3) },
    ),
  );
  put(
    shadow(100),
    actor(100, 64, A, 'bandana', { look: 6, kind: 'dots', cheer: [40, 80], rot: wig(2, 3) }),
    gleam(242, 52, 9, A, 50),
    at(300, bob(32, 5), [line('M0 0V20M0 0L14 4V20', N, 3), dot(-5, 22, 5, N), dot(9, 22, 5, N)], {
      r: wig(0, 10),
      s: 0.9,
    }),
  );
});
scene('cups', TQ, (put) => {
  put(
    actor(180, 58, TQ, 'beanie', {
      y: 162,
      look: loop(-6, 40, -6, 70, 6, 100, 6),
      cheer: [70, 110],
    }),
    line('M86 158L74 238M274 158L286 238M111 158V220M249 158V220', D, 8),
    rect(63, 151, 234, 17, 8, 'AB7048'),
    rect(63, 151, 234, 9, 4, 'E0A565'),
  );
  put(
    at(118, 151, cup('FF8EAD')),
    at(244, 151, cup('8CCBFF')),
    ...steam(112, 118, K),
    ...steam(238, 118, B),
  );
  put(
    at(
      84,
      bob(66, 6),
      [
        rect(-38, -24, 76, 46, 18, lo(TQ, 0.1)),
        rect(-38, -27, 76, 44, 18, grad(hi(TQ, 0.3), TQ, 0, -26, 0, 14)),
        shp('M-20 14L-28 34L-6 17Z', TQ),
        ...[0, 1, 2].map((j) =>
          at(
            -18 + 18 * j,
            loop(
              -6,
              7 + j * 7,
              -6,
              14 + j * 7,
              -13,
              22 + j * 7,
              -6,
              67 + j * 7,
              -6,
              74 + j * 7,
              -13,
              82 + j * 7,
              -6,
            ),
            [dot(0, 0, 4.8, C)],
          ),
        ),
      ],
      { r: wig(-4, 4) },
    ),
    gleam(318, 76, 9, A, 64),
  );
});
scene('lamp', A, (put) => {
  put(
    rect(244, 56, 10, 184, 5, N),
    rect(232, 232, 34, 9, 4, N),
    shp('M220 62Q249 30 278 62Z', lo(N, 0.2)),
    rect(226, 56, 46, 10, 5, N),
  );
  put(
    at(
      249,
      70,
      [shp('M0 0L-50 160H50Z', 'FFEFB0', 0, loop(0.5, 40, 0.75, 80, 0.5)), dot(0, 3, 13, 'FFE287')],
      { s: 1 },
    ),
    dot(249, 72, 9, 'FFF8D6'),
  );
  put(
    rect(128, 196, 92, 10, 5, '996846'),
    rect(128, 210, 92, 8, 4, 'B67B50'),
    line('M138 218V240M210 218V240', D, 6),
  );
  put(
    shadow(130),
    actor(130, 64, P, 'knit', {
      kind: 'happy',
      cheer: [30, 90],
      look: 6,
      y: bob(238, -2),
      rot: wig(2, 3),
    }),
  );
  put(
    at(300, bob(56, 6), [shp('M0 -18A18 18 0 1 0 14 12A14 14 0 1 1 0 -18Z', 'FFE08A')], {
      r: wig(-8, 6),
    }),
    gleam(190, 60, 9, A, 40),
    gleam(310, 150, 6, B, 90),
  );
});
scene('error', R, (put) => {
  put(
    shadow(140),
    actor(140, 68, O, 'cap', { kind: 'dizzy', rot: loop(0, 20, -6, 50, 6, 80, -5, 110, 0) }),
  );
  put(
    at(
      140,
      58,
      [
        ...[0, 1, 2].map((j) =>
          at(
            r3(30 * Math.cos((j * 2 * Math.PI) / 3)),
            r3(9 * Math.sin((j * 2 * Math.PI) / 3)),
            [shp(STAR, [A, K, B][j])],
            { s: 0.7 },
          ),
        ),
      ],
      { r: spin(360), sy: 0.4 },
    ),
  );
  put(
    at(
      262,
      bob(132, 5),
      [
        rect(-48, -40, 96, 80, 14, lo(SL, 0.3)),
        rect(-48, -44, 96, 80, 14, grad('EEF1F7', 'C9D1DE', 0, -44, 0, 36)),
        rect(-38, -34, 76, 50, 8, '3B3458'),
        at(0, -9, [shp('M0 -19L19 14H-19Z', A), rect(-2, -8, 4, 12, 2, N), dot(0, 9, 2.6, N)], {
          s: pop(40, 0.18),
        }),
        rect(-14, 36, 28, 10, 3, SL),
      ],
      { r: wig(6, 4) },
    ),
    ticks(300, 76, 40, R, 30),
  );
});
scene('offline', B, (put) => {
  put(
    shadow(126),
    actor(126, 67, B, 'knit', { kind: 'sad', look: loop(6, 40, 8, 80, 4), rot: wig(2, 2) }),
  );
  [
    [42, 0.9],
    [28, 0.6],
    [14, 0.35],
  ].forEach(([r, o], j) =>
    put(
      at(
        262,
        118,
        [line(`M${-r} ${-r * 0.2}Q0 ${-r * 1.25} ${r} ${-r * 0.2}`, j ? hi(B, 0.1 * j) : B, 9)],
        { o: loop(o, 20 + j * 10, 0.12, 40 + j * 10, o, 60 + j * 10, o) },
      ),
    ),
  );
  put(
    dot(262, 124, 7, B),
    at(262, 104, [dot(0, 0, 14, K), line('M-6 -6L6 6M6 -6L-6 6', C, 4)], { s: pop(70, 0.25) }),
  );
  put(
    line('M180 240Q200 216 214 214', SL, 6),
    at(
      loop(226, 40, 232, 80, 220),
      212,
      [rect(-10, -10, 22, 20, 5, SL), line('M12 -5H20M12 5H20', N, 4)],
      { r: wig(-6, 8) },
    ),
    line('M318 240Q300 214 284 212', SL, 6),
    at(
      loop(270, 40, 264, 80, 274),
      212,
      [rect(-12, -10, 22, 20, 5, SL), rect(-24, -6, 13, 12, 3, N, 0.15)],
      { r: wig(8, 6) },
    ),
    gleam(206, 170, 7, A, 60),
  );
});
scene('pen', P, (put) => {
  put(
    shadow(120),
    actor(120, 66, P, 'bow', { look: 6, kind: 'dots', cheer: [60, 100], rot: wig(2, 2) }),
  );
  put(
    at(258, bob(176, -3), [
      rect(-58, -36, 116, 72, 10, lo(P, 0.35), 0.18),
      rect(-58, -40, 116, 72, 10, 'E9E2FF'),
      shp('M-58 -40L0 4L58 -40', 'C8BCFF', 5),
      at(
        0,
        loop(-10, 30, -10, 60, -40, 90, -40, 110, -10),
        [
          rect(-38, -40, 76, 54, 6, C),
          line('M-26 -28H20M-26 -16H6', hi(P, 0.55), 5),
          line('M-26 -2H26', P, 3, 0.6),
        ],
        { name: 'Mektup' },
      ),
      shp('M-58 -40V32H58V-40L0 4Z', grad('D7CCFF', 'B8A8FF', 0, -20, 0, 32)),
    ]),
  );
  put(
    at(
      loop(300, 20, 300, 50, 312, 80, 296),
      loop(96, 20, 96, 50, 104, 80, 92),
      [rect(-5, -46, 10, 50, 3, A), shp('M-5 4L0 16L5 4Z', 'F0B876'), rect(-5, -52, 10, 9, 3, K)],
      { r: wig(28, 10) },
    ),
    at(214, bob(84, 6), [dot(0, 0, 18, C), ...question(P)], { s: pop(40) }),
  );
});
scene('locked', O, (put) => {
  put(
    actor(130, 63, PE, 'barista', { y: 182, kind: 'dots', look: 6, rot: wig(0, 2) }),
    rect(51, 155, 257, 84, 9, grad('D9A66E', '966241', 66, 149, 95, 235)),
    rect(51, 156, 257, 18, 5, D, 0.26),
  );
  for (let x = 77; x < 306; x += 29) put(rect(x, 174, 3, 64, 1.5, D, 0.25));
  put(rect(44, 146, 271, 16, 8, D), rect(44, 146, 271, 7, 3, 'B67B50'));
  put(
    at(
      256,
      bob(86, 5),
      [
        rect(-46, -32, 92, 58, 20, lo(O, 0.12)),
        rect(-46, -35, 92, 56, 20, grad(hi(O, 0.3), O, 0, -30, 0, 10)),
        shp('M-24 18L-32 40L-8 22Z', O),
        at(0, -2, lock(A), { r: loop(0, 46, 0, 52, -10, 58, 8, 64, -4, 70, 0) }),
      ],
      { r: wig(-3, 3) },
    ),
    gleam(196, 64, 8, A, 30),
  );
});
scene('postGone', TQ, (put) => {
  put(
    shadow(116),
    actor(116, 66, TQ, 'helm', {
      look: loop(6, 40, 6, 70, 3, 100, 6),
      kind: 'wow',
      rot: wig(1, 2),
    }),
  );
  put(
    at(258, 140, [
      rect(-56, -70, 112, 140, 14, 'B7E4DE', 0.55),
      line(
        'M-56 -56V56Q-56 70 -42 70H42Q56 70 56 56V-56Q56 -70 42 -70H-42Q-56 -70 -56 -56Z',
        hi(TQ, 0.2),
        3.4,
        0.9,
      ),
    ]),
  );
  put(
    at(
      loop(258, 60, 258, 96, 290, 100, 258),
      loop(140, 60, 140, 96, 64, 100, 140),
      card(88, 110, TQ, 3),
      {
        s: loop(1, 60, 1, 96, 0.3, 100, 1),
        o: loop(1, 78, 1, 92, 0, 104, 0, 118, 1),
        r: loop(0, 60, 0, 96, 22, 100, 0),
      },
    ),
    ticks(312, 70, 40, TQ, 68),
    gleam(206, 70, 8, A, 30),
  );
});
scene('replies', A, (put) => {
  put(shadow(114), actor(114, 64, A, 'party', { look: 6, cheer: [70, 110], rot: wig(2, 2) }));
  put(at(256, 92, card(116, 84, A, 3), { r: wig(-3, 2) }));
  put(
    at(
      272,
      bob(180, 4),
      [
        rect(-44, -24, 88, 46, 18, lo(B, 0.1)),
        rect(-44, -27, 88, 44, 18, grad(hi(B, 0.3), B, 0, -26, 0, 14)),
        shp('M18 14L28 32L4 17Z', B),
        ...[0, 1, 2].map((j) =>
          at(
            -18 + 18 * j,
            loop(
              -6,
              7 + j * 7,
              -6,
              14 + j * 7,
              -13,
              22 + j * 7,
              -6,
              67 + j * 7,
              -6,
              74 + j * 7,
              -13,
              82 + j * 7,
              -6,
            ),
            [dot(0, 0, 4.8, C)],
          ),
        ),
      ],
      { r: wig(3, 3) },
    ),
  );
  put(line('M222 138Q206 150 214 162', hi(A, 0.1), 4, 0.7), gleam(318, 52, 9, K, 50));
});

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
scenes.forEach(([id, col, f], i) => {
  const a = backdrop(i + 1, col);
  f((...p) => a.push(...p));
  fs.writeFileSync(new URL(`${id}.json`, out), JSON.stringify(a.filter(Boolean)));
});
console.log(scenes.length, 'scenes');
