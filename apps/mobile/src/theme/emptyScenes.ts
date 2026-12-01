import LOOK, { type LookParts } from './capsuleDrawing';
import type { ColorScheme } from './tokens';

// The empty, error and offline states' drawn scenes (the owner's approved board BosHepsi, 30 Kasım;
// the error and offline scenes from OrtHepsi: "Hata hâli" A, the spilt coffee, and "Bağlantı yok
// sayfa" C, the buddy looking for a signal): flat colour, no outlines, a two-tone shade, a capsule
// buddy with its accessory and a small motion. They take the riso pictures' place. Pure: each scene
// is built here as SVG text in a 260 × 190 box (emptyScenes.test.ts); src/aura/EmptyScene.tsx draws
// its layers with react-native-svg and moves the moving ones.

export const SCENE_W = 260;
export const SCENE_H = 190;
// A scene inside a card (the venue chat's first message): 120 across, its own shape.
export const SCENE_IN_CARD = { width: 120, height: Math.round((120 * SCENE_H) / SCENE_W) } as const;

// The scenes' own palette, as the board drew it.
const C = {
  mor: '#8C6CFF',
  mor2: '#7556E8',
  mor3: '#B9A6FF',
  morInk: '#3B2F78',
  pem: '#FF5C93',
  pem2: '#E8457C',
  pem3: '#FF8FB4',
  pemSoft: '#FFD9E6',
  har: '#F2B53A',
  har2: '#E09A1F',
  har3: '#FFE7A8',
  gok: '#3BA9FF',
  gok2: '#2E8FE0',
  gok3: '#BFE3FF',
  mer: '#FF7A59',
  mer2: '#E8603F',
  wood: '#8A6A4A',
  wood2: '#6E523A',
  wood3: '#B08860',
  woodLight: '#C9A275',
  cork: '#D9B98C',
  kom: '#3B3458',
  kom2: '#2A2440',
  komSoft: '#6B6585',
  leaf: '#3FAE5A',
  leaf2: '#2F9A4C',
  leaf3: '#4FC06A',
  coffee: '#7A4A2A',
  steel: '#9AA4B2',
  paperLine: '#C9D6E3',
  glow: '#FFD66B',
  white: '#FFFFFF',
} as const;

// A buddy's arms in its body's two tones (the drawing library's colours).
const BODY: Record<string, readonly [string, string]> = {
  mor: ['#8C6CFF', '#7556E8'],
  pembe: ['#FF5C93', '#E8457C'],
  mercan: ['#FF7A59', '#E8603F'],
  hardal: ['#F2B53A', '#E09A1F'],
  nane: ['#4FD1A5', '#36B88C'],
  gok: ['#3BA9FF', '#2E8FE0'],
  turkuaz: ['#00B8A9', '#009A8D'],
  lacivert: ['#4152D8', '#3341B8'],
  seftali: ['#FFB08F', '#F0956F'],
  limon: ['#D7E35A', '#BCC83F'],
  yesil: ['#3FAE5A', '#329548'],
  toz: ['#F5A3C7', '#E487B0'],
};

type Pal = {
  ink: string;
  muted: string;
  wall: string;
  wall2: string;
  paper: string;
  paperShade: string;
  shade: string;
  sky: string;
  sky2: string;
  hill: string;
  hill2: string;
  night: string;
  night2: string;
  dim: string;
  // The sleeping buddy's z's.
  zz: string;
};

const PAL: Record<ColorScheme, Pal> = {
  light: {
    ink: '#031B0B',
    muted: '#4A6550',
    wall: '#DDEFE3',
    wall2: '#CBE6D3',
    paper: '#FFFFFF',
    paperShade: '#E3EDE6',
    shade: 'rgba(3,27,11,0.08)',
    sky: '#DCEBFF',
    sky2: '#C9DFFB',
    hill: '#A9DCB8',
    hill2: '#86CB9C',
    night: '#2B2F6E',
    night2: '#3A3F86',
    dim: '#C3D8C9',
    zz: '#FFFFFF',
  },
  dark: {
    ink: '#E8F2EA',
    muted: '#9DB5A3',
    wall: '#18261C',
    wall2: '#203226',
    paper: '#2B3B31',
    paperShade: '#22302A',
    shade: 'rgba(0,0,0,0.35)',
    sky: '#1A2440',
    sky2: '#222E52',
    hill: '#24402E',
    hill2: '#2E5239',
    night: '#151838',
    night2: '#1F2350',
    dim: '#34473A',
    zz: '#E8F2EA',
  },
};

// ——— motion ———

// The board's small motions (its CSS keyframes): each a loop over `ms`, after `delay` the first
// time. `bob` up and down, `hop` a jump, `jolt` a start, `fly` a drift up and right, `up` a rise
// that fades, `sway` a swing round `origin` (scene units), `steam` a rise in and out of sight,
// `pulse` in and out of sight, `twinkle` a sparkle shrinking and fading, `peek` a lean to the left.
export type MoveKind =
  'bob' | 'hop' | 'jolt' | 'fly' | 'up' | 'sway' | 'steam' | 'pulse' | 'twinkle' | 'peek';

export type SceneMove = {
  kind: MoveKind;
  ms: number;
  delay?: number;
  // Where a sway or a twinkle turns round, in scene units (a twinkle: its box's middle).
  origin?: readonly [number, number];
};

// A motion's keyframes: the times (0 … 1, the first 0 and the last 1) and each channel's value at
// them; a channel's first and last values are the same (the loop starts again where it ended), and
// the first is where it rests with reduce motion. x, y in scene units, rotate in degrees.
export type Frames = {
  times: readonly number[];
  x?: readonly number[];
  y?: readonly number[];
  rotate?: readonly number[];
  scale?: readonly number[];
  opacity?: readonly number[];
};

export const FRAMES: Record<MoveKind, Frames> = {
  bob: { times: [0, 0.5, 1], y: [0, -3, 0] },
  hop: { times: [0, 0.4, 1], y: [0, -6, 0] },
  jolt: {
    times: [0, 0.7, 0.75, 0.8, 0.85, 1],
    x: [0, 0, -2, 2, -1, 0],
    y: [0, 0, 0, -2, 0, 0],
  },
  fly: { times: [0, 0.5, 1], x: [0, 5, 0], y: [0, -4, 0] },
  up: { times: [0, 0.5, 1], y: [0, -5, 0], opacity: [1, 0.6, 1] },
  sway: { times: [0, 0.25, 0.5, 0.75, 1], rotate: [0, 4, 0, -4, 0] },
  steam: { times: [0, 0.5, 1], y: [-2, 1, -2], opacity: [0.75, 0.25, 0.75] },
  pulse: { times: [0, 0.5, 1], opacity: [1, 0.3, 1] },
  twinkle: { times: [0, 0.5, 1], opacity: [1, 0.45, 1], scale: [1, 0.7, 1] },
  peek: { times: [0, 0.5, 1], x: [0, -4, 0] },
};

// ——— layers ———

// A box in scene units: x, y, width, height.
export type Box = readonly [number, number, number, number];

// One picture of a scene: drawn once, the moving ones moved whole. `box` is the part of the scene
// it covers (its picture is only that big); without one, the whole scene.
export type SceneLayer = { svg: string; box: Box; move?: SceneMove };

// What a scene is made of, in drawing order: still SVG text, or a moving or boxed part.
type Part = string | { svg: string; box?: Box; move?: SceneMove } | readonly Part[];

const FULL: Box = [0, 0, SCENE_W, SCENE_H];

function moving(svg: string, box: Box, move: SceneMove): Part {
  return { svg, box, move };
}

// A still part over a moving one, in its own small box (the table over the buddy behind it).
function over(svg: string, box: Box): Part {
  return { svg, box };
}

const r2 = (v: number) => Math.round(v * 100) / 100;

function boxAround(x: number, y: number, r: number): Box {
  return [r2(x - r - 1), r2(y - r - 1), r2(2 * r + 2), r2(2 * r + 2)];
}

function centre([x, y, w, h]: Box): readonly [number, number] {
  return [x + w / 2, y + h / 2];
}

// ——— the board's pieces ———

// A four-pointed sparkle; `delay` its twinkle's (the board's tw, tw2, tw3: 0, 800, 1500).
function spark(x: number, y: number, r: number, col: string, delay = 0): Part {
  const box = boxAround(x, y, r);
  return moving(sparkPath(x, y, r, col), box, {
    kind: 'twinkle',
    ms: 2400,
    delay,
    origin: centre(box),
  });
}

function sparkPath(x: number, y: number, r: number, col: string): string {
  return `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z" fill="${col}"/>`;
}

// A round light (a sun, a moon's glow) twinkling as the sparkles do.
function glowDisc(x: number, y: number, r: number, col: string): Part {
  const box = boxAround(x, y, r);
  return moving(`<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/>`, box, {
    kind: 'twinkle',
    ms: 2400,
    origin: centre(box),
  });
}

function cloudPath(x: number, y: number, s: number, col: string): string {
  return `<path transform="translate(${x} ${y}) scale(${s})" d="M0 14a8 8 0 0 1 8-8a11 11 0 0 1 21-2a8 8 0 0 1 9 10z" fill="${col}"/>`;
}

function cloudBox(x: number, y: number, s: number): Box {
  return [r2(x - 1), r2(y - 8 * s), r2(40 * s + 2), r2(24 * s)];
}

// Three dots, one after the other (the board's dotty: 1.2 s, 0.2 s apart).
function dots3(x: number, y: number, col: string, r = 2.6, gap = 9): Part {
  return [0, 1, 2].map((i) =>
    moving(
      `<circle cx="${x + i * gap}" cy="${y}" r="${r}" fill="${col}"/>`,
      boxAround(x + i * gap, y, r),
      { kind: 'pulse', ms: 1200, delay: i * 200 },
    ),
  );
}

function tufts(t: Pal, xs: readonly number[]): string {
  return xs
    .map(
      (x, i) =>
        `<path d="M${x} 172q${i % 2 ? 1 : -1}-9 ${i % 2 ? 6 : 4}-14M${x + 6} 172q0-7 4-11" stroke="${t.hill2}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    )
    .join('');
}

const sh = (t: Pal, cx = 130, rx = 104) =>
  `<ellipse cx="${cx}" cy="172" rx="${rx}" ry="7" fill="${t.shade}"/>`;
// The arch's top at the scene's top edge (its round at y 0): one 4 higher was cut off (the
// owner's report, 1 Aralık: the stage looked clipped).
const arch = (t: Pal, sky?: string) =>
  `<path d="M30 172V100a100 100 0 0 1 200 0v72z" fill="${sky ?? t.wall}"/>`;
const archHill = (t: Pal) => `<path d="M14 172q60-14 116-6t116 6z" fill="${t.hill}"/>`;
const room = (t: Pal) =>
  `<rect x="16" y="16" width="228" height="158" rx="30" fill="${t.wall}"/><path d="M16 140h228v4a30 30 0 0 1-30 30H46a30 30 0 0 1-30-30z" fill="${t.wall2}"/>`;
const bubble = (x: number, y: number, w: number, t: Pal) =>
  `<path d="M${x + 12} ${y}h${w - 24}a12 12 0 0 1 0 24h-${w - 34}l-8 7v-7.4A12 12 0 0 1 ${x + 12} ${y}z" fill="${t.paper}"/>`;
const plant = (x: number, y: number) =>
  `<rect x="${x}" y="${y}" width="22" height="24" rx="5" fill="${C.mer}"/><rect x="${x}" y="${y}" width="22" height="6" rx="3" fill="${C.mer2}"/><ellipse cx="${x + 4}" cy="${y - 16}" rx="6" ry="16" transform="rotate(-24 ${x + 4} ${y - 16})" fill="${C.leaf}"/><ellipse cx="${x + 18}" cy="${y - 20}" rx="6" ry="18" transform="rotate(18 ${x + 18} ${y - 20})" fill="${C.leaf2}"/><ellipse cx="${x + 11}" cy="${y - 24}" rx="5" ry="18" fill="${C.leaf3}"/>`;
const mag = (x: number, y: number, r: number, rot: number) =>
  `<g transform="rotate(${rot} ${x} ${y})"><rect x="${x - 3}" y="${y + r - 2}" width="6" height="${r * 1.3}" rx="3" fill="${C.kom}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${C.gok3}" fill-opacity="0.55" stroke="${C.kom}" stroke-width="5"/><path d="M${x - r * 0.5} ${y - r * 0.3}a${r * 0.6} ${r * 0.6} 0 0 1 ${r * 0.4}-${r * 0.3}" stroke="${C.white}" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
// A question mark drawn (no font in a drawing): its middle at x, y, `s` its size (1: 14 high).
const ask = (x: number, y: number, s: number, col: string, w = 3) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-4-3a4.5 4.5 0 1 1 6 4c-1.5.7-2 1.6-2 3" stroke="${col}" stroke-width="${w}" fill="none" stroke-linecap="round"/><circle cy="9" r="1.8" fill="${col}"/></g>`;

// ——— the buddy ———

type Arm = readonly [number, number, number, number, number, number, boolean?];
type BodyBox = { x: number; y: number; w: number; h: number; k: number };

// The capsule's figure (the drawing library's 48 × 66) placed at x, y, `k` times its size.
function figure(look: LookParts, x: number, y: number, k: number): string {
  const inner = LOOK.svg(look, 'fig')
    .replace(/^<svg\b[^>]*>/, '')
    .replace(/<\/svg>$/, '');
  return `<g transform="translate(${r2(x)} ${r2(y)}) scale(${r2(k)})">${inner}</g>`;
}

// The buddy's motions by the board's class: `bob` (2.8 s), `slow` (4.4 s), `wave` (1.6 s), `hop`,
// `jolt`, `peek`, `sway` (round its feet) or none.
type BuddyMove = 'bob' | 'slow' | 'wave' | 'hop' | 'jolt' | 'peek' | 'sway' | 'still';

// A buddy standing with its feet at `feetY`, its middle at `cx`, `w` wide; its arms are curves from
// its body box (the board's bud). `extra` is drawn with it and moves with it (what it holds).
function bud(
  look: LookParts,
  cx: number,
  feetY: number,
  w: number,
  arms: (b: BodyBox) => readonly Arm[] = () => [],
  move: BuddyMove = 'bob',
  extra = '',
): Part {
  const k = w / 48;
  const x = cx - 24 * k;
  const y = feetY - 64 * k;
  const b: BodyBox = { x: x + 10 * k, y: y + 8 * k, w: 28 * k, h: 56 * k, k };
  const col = BODY[look.c ?? ''] ?? [C.gok, C.gok2];
  const list = arms(b);
  const stroke = r2(5 * k);
  const arm = ([x1, y1, qx, qy, x2, y2, back]: Arm) =>
    `<path d="M${r2(x1)} ${r2(y1)}Q${r2(qx)} ${r2(qy)} ${r2(x2)} ${r2(y2)}" fill="none" stroke="${back ? col[1] : col[0]}" stroke-width="${stroke}" stroke-linecap="round"/>`;
  const svg =
    list
      .filter((a) => a[6])
      .map(arm)
      .join('') +
    figure(look, x, y, k) +
    list
      .filter((a) => !a[6])
      .map(arm)
      .join('') +
    extra;
  // Its box: the figure with room for a hat over it, and the arms' curves.
  let x0 = x;
  let y0 = y - 8 * k;
  let x1 = x + w;
  let y1 = y + 66 * k;
  for (const a of list)
    for (const [px, py] of [
      [a[0], a[1]],
      [a[2], a[3]],
      [a[4], a[5]],
    ] as const) {
      x0 = Math.min(x0, px - stroke);
      y0 = Math.min(y0, py - stroke);
      x1 = Math.max(x1, px + stroke);
      y1 = Math.max(y1, py + stroke);
    }
  const box: Box = [r2(x0 - 2), r2(y0 - 2), r2(x1 - x0 + 4), r2(y1 - y0 + 4)];
  if (move === 'still') return over(svg, box);
  const motion: Record<Exclude<BuddyMove, 'still'>, SceneMove> = {
    bob: { kind: 'bob', ms: 2800 },
    slow: { kind: 'bob', ms: 4400 },
    wave: { kind: 'bob', ms: 1600 },
    hop: { kind: 'hop', ms: 1800 },
    jolt: { kind: 'jolt', ms: 2400 },
    peek: { kind: 'peek', ms: 3400 },
    sway: { kind: 'sway', ms: 3000, origin: [box[0] + box[2] / 2, feetY] },
  };
  return moving(svg, box, motion[move]);
}

// ——— the scenes ———

// The sleeping buddy's z's (the board's text, as strokes: no font in a drawing): path, stroke, box.
const Z_MARKS: readonly (readonly [string, number, Box])[] = [
  ['M118.5 62.5h6.5l-6.5 7h6.5', 2.2, [116, 60, 12, 12]],
  ['M128.4 50.1h5.1l-5.1 5.5h5.1', 1.8, [126, 48, 10, 10]],
  ['M136.3 39.6h3.7l-3.7 4h3.7', 1.4, [134, 37, 8, 9]],
];
// The watering can's drops.
const DRIPS: readonly (readonly [number, number])[] = [
  [102, 128],
  [98, 138],
  [104, 146],
];

type Scene = (t: Pal) => Part;

const SCENES = {
  // Mesajlar boş: a buddy in a beret reaching into the empty mailbox.
  mailbox: (t) => [
    arch(t),
    cloudPath(58, 50, 1.1, t.paper),
    cloudPath(150, 92, 0.8, t.paper),
    archHill(t),
    sh(t),
    `<rect x="158" y="110" width="9" height="62" rx="3" fill="${C.wood}"/><rect x="163" y="110" width="4" height="62" rx="2" fill="${C.wood2}"/>`,
    `<path d="M132 116V94a20 20 0 0 1 20-20h24a20 20 0 0 1 20 20v22z" fill="${C.mor}"/><path d="M176 74a20 20 0 0 1 20 20v22h-12V94a20 20 0 0 0-8-16z" fill="${C.mor2}"/>`,
    `<ellipse cx="142" cy="98" rx="7" ry="16" fill="${C.morInk}"/><rect x="196" y="96" width="4" height="20" rx="2" fill="${C.pem}"/><path d="M200 108h12l-3 4 3 4h-12z" fill="${C.pem}"/>`,
    tufts(t, [24, 206]),
    glowDisc(186, 62, 15, C.har3),
    bud({ c: 'nane', e: 'saskin', h: 'bere' }, 87, 172, 70, (b) => [
      [b.x + b.w - 3, b.y + 44, b.x + b.w + 12, b.y + 34, 136, 100],
    ]),
    spark(106, 52, 5, C.har),
    spark(214, 132, 4, C.pem, 800),
    dots3(148, 58, C.mor),
  ],

  // Sohbet aramasında sonuç yok: a magnifier over the bushes, a question mark beside it.
  search: (t) => [
    arch(t),
    cloudPath(150, 54, 1, t.paper),
    archHill(t),
    sh(t),
    `<ellipse cx="176" cy="160" rx="34" ry="16" fill="${C.leaf2}"/><ellipse cx="160" cy="150" rx="20" ry="18" fill="${C.leaf}"/><ellipse cx="190" cy="148" rx="18" ry="16" fill="${C.leaf3}"/><circle cx="168" cy="142" r="3" fill="${C.pem3}"/><circle cx="196" cy="150" r="3" fill="${C.har}"/>`,
    `<circle cx="196" cy="74" r="14" fill="${t.paper}"/>`,
    ask(196, 74, 1, C.mor),
    tufts(t, [36, 216]),
    bud({ c: 'gok', e: 'parilti', h: 'kasket' }, 90, 172, 66, (b) => [
      [b.x + b.w - 3, b.y + 42, b.x + b.w + 14, b.y + 40, b.x + b.w + 22, b.y + 30],
    ]),
    moving(mag(140, 112, 15, -20), [118, 92, 46, 58], {
      kind: 'sway',
      ms: 3000,
      origin: [141, 94],
    }),
    spark(60, 70, 4, C.har),
  ],

  // DM, ilk mesaj: a buddy with a flower throwing a paper plane.
  dm: (t) => [
    arch(t, t.sky),
    `<circle cx="190" cy="58" r="22" fill="${t.sky2}"/>`,
    cloudPath(44, 60, 1, t.paper),
    cloudPath(176, 98, 0.8, t.paper),
    archHill(t),
    sh(t),
    `<path d="M206 40q14-6 24 2" stroke="${t.muted}" stroke-width="2" stroke-dasharray="3 5" fill="none" stroke-linecap="round" opacity="0.6"/>`,
    bud({ c: 'pembe', e: 'mutlu', h: 'cicek' }, 96, 172, 68, (b) => [
      [b.x + b.w - 3, b.y + 40, b.x + b.w + 18, b.y + 30, b.x + b.w + 14, b.y + 12],
    ]),
    moving(
      `<g transform="translate(140 40) rotate(-14) scale(1.45)"><path d="M0 0l40 9-40 12 9-12z" fill="${t.paper}"/><path d="M0 0l40 9-31 0z" fill="${t.paperShade}"/><path d="M9 9l-4 13 11-9z" fill="${C.paperLine}"/><path d="M0 0l40 9" stroke="${C.paperLine}" stroke-width="1"/></g>`,
      [134, 18, 74, 60],
      { kind: 'fly', ms: 3200 },
    ),
    spark(70, 40, 4.5, C.har),
    spark(222, 124, 3.6, C.pem, 800),
  ],

  // Arşiv boş: a buddy with cat ears looking into the empty box.
  archive: (t) => [
    room(t),
    `<rect x="40" y="38" width="36" height="28" rx="6" fill="${t.paper}"/><rect x="45" y="43" width="26" height="18" rx="3" fill="${C.gok3}"/>`,
    sh(t, 140, 90),
    `<path d="M110 112h96v58h-96z" fill="${C.wood3}"/><path d="M172 112h34v58h-34z" fill="${C.wood}"/>`,
    `<path d="M110 112l-16-18h96l16 18z" fill="${C.woodLight}"/><path d="M206 112l16-18-30 0-20 18z" fill="${C.wood3}"/>`,
    `<rect x="148" y="132" width="24" height="10" rx="3" fill="${t.paper}" opacity="0.8"/>`,
    bud({ c: 'hardal', e: 'saskin', h: 'kedi' }, 72, 172, 64, (b) => [
      [b.x + b.w - 3, b.y + 40, b.x + b.w + 14, b.y + 30, 116, 104],
    ]),
    moving(sparkPath(150, 82, 3.5, t.muted) + sparkPath(170, 74, 2.6, t.muted), [144, 68, 32, 22], {
      kind: 'up',
      ms: 2600,
    }),
    spark(214, 46, 4.5, C.har),
  ],

  // İstekler boş: a buddy waiting on the mat before the door.
  door: (t) => [
    room(t),
    `<rect x="120" y="30" width="78" height="114" rx="10" fill="${C.wood2}"/><rect x="126" y="36" width="66" height="108" rx="7" fill="${C.mer}"/><rect x="134" y="46" width="50" height="34" rx="6" fill="${C.mer2}"/><rect x="134" y="88" width="50" height="44" rx="6" fill="${C.mer2}"/><circle cx="180" cy="104" r="4" fill="${C.har}"/>`,
    `<rect x="148" y="54" width="22" height="16" rx="3" fill="${t.paper}"/><path d="M148 54l11 8 11-8" stroke="${C.mer2}" stroke-width="1.6" fill="none"/>`,
    `<path d="M108 168l8-18h86l8 18z" fill="${C.har}"/><path d="M122 160h74" stroke="${C.har2}" stroke-width="3" stroke-dasharray="6 5"/>`,
    plant(212, 146),
    bud({ c: 'lacivert', e: 'klasik', h: 'kulakpelus' }, 66, 172, 62, (b) => [
      [b.x + b.w - 4, b.y + 42, b.x + b.w + 6, b.y + 52, b.x + b.w + 2, b.y + 60],
    ]),
    spark(84, 44, 4.5, C.har),
    spark(104, 70, 3, C.pem, 800),
  ],

  // Bildirimler boş: night; a buddy dozing by the sleeping bell.
  bell: (t) => [
    arch(t, t.night),
    `<circle cx="70" cy="70" r="12" fill="${C.har3}"/><circle cx="76" cy="65" r="11" fill="${t.night}"/>`,
    `<path d="M14 172q60-14 116-6t116 6z" fill="${t.night2}"/>`,
    sh(t),
    spark(190, 54, 4, C.white),
    spark(150, 40, 3, C.har3, 800),
    spark(110, 60, 2.4, C.white, 1500),
    moving(
      `<path d="M152 150c0-34 10-52 30-52s30 18 30 52z" fill="${C.har}"/><path d="M182 98c20 0 30 18 30 52h-14c0-30-6-46-16-52z" fill="${C.har2}"/><rect x="144" y="146" width="76" height="10" rx="5" fill="${C.har2}"/><circle cx="182" cy="162" r="7" fill="${C.har2}"/><circle cx="182" cy="96" r="5" fill="${C.har2}"/>`,
      [140, 88, 84, 84],
      { kind: 'sway', ms: 4000, origin: [182, 91] },
    ),
    bud(
      { c: 'lavanta', e: 'uykulu', h: 'noel' },
      104,
      172,
      64,
      (b) => [[b.x + b.w - 3, b.y + 42, b.x + b.w + 10, b.y + 40, b.x + b.w + 16, b.y + 30]],
      'slow',
    ),
    // The z's, a stroke each (no font in a drawing), coming and going one after the other.
    Z_MARKS.map(([d, w, box], i) =>
      moving(
        `<path d="${d}" stroke="${t.zz}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
        box,
        { kind: 'pulse', ms: 2600, delay: i * 500 },
      ),
    ),
  ],

  // Bugün etkinlik yok: a buddy with a pencil by the calendar's empty day.
  calendar: (t) => [
    room(t),
    sh(t, 140, 90),
    `<path d="M140 168l12-52M196 168l-12-52M168 120v48" stroke="${C.wood}" stroke-width="5" stroke-linecap="round"/>`,
    `<rect x="124" y="42" width="88" height="80" rx="10" fill="${t.paper}"/><path d="M124 52a10 10 0 0 1 10-10h68a10 10 0 0 1 10 10v12h-88z" fill="${C.mer}"/>`,
    `<rect x="142" y="34" width="5" height="14" rx="2.5" fill="${C.kom}"/><rect x="189" y="34" width="5" height="14" rx="2.5" fill="${C.kom}"/>`,
    [0, 1, 2, 3]
      .map((c) =>
        [0, 1]
          .map((r) =>
            r === 0 && c === 1
              ? `<rect x="${134 + c * 18}" y="${74 + r * 18}" width="12" height="12" rx="3" fill="none" stroke="${C.mer}" stroke-width="2.4" stroke-dasharray="3 3"/>`
              : `<rect x="${134 + c * 18}" y="${74 + r * 18}" width="12" height="12" rx="3" fill="${t.paperShade}"/>`,
          )
          .join(''),
      )
      .join(''),
    bud({ c: 'turkuaz', e: 'kirp', h: 'kalem' }, 76, 172, 64, (b) => [
      [b.x + b.w - 3, b.y + 40, b.x + b.w + 18, b.y + 32, b.x + b.w + 26, b.y + 20],
    ]),
    spark(222, 36, 4.5, C.har),
    spark(46, 56, 3.4, C.pem, 800),
  ],

  // Oyun geçmişi yok: a party buddy at the table, a die and cards on it.
  games: (t) => [
    room(t),
    sh(t, 130, 96),
    `<ellipse cx="150" cy="128" rx="72" ry="16" fill="${C.wood}"/><ellipse cx="150" cy="124" rx="72" ry="16" fill="${C.wood3}"/><rect x="146" y="136" width="8" height="34" rx="3" fill="${C.wood2}"/>`,
    `<rect x="190" y="110" width="16" height="22" rx="3" fill="${C.pem}" transform="rotate(-14 198 121)"/><rect x="196" y="108" width="16" height="22" rx="3" fill="${t.paper}" transform="rotate(8 204 119)"/><path d="M204 116l3 4-3 4-3-4z" fill="${C.pem}" transform="rotate(8 204 119)"/>`,
    `<rect x="118" y="108" width="28" height="16" rx="3" fill="${C.mor}"/><rect x="118" y="108" width="28" height="5" rx="2" fill="${C.mor3}"/>`,
    moving(
      `<g transform="rotate(12 177 105)"><rect x="168" y="96" width="18" height="18" rx="4" fill="${t.paper}"/><circle cx="173" cy="101" r="1.8" fill="${C.kom}"/><circle cx="181" cy="109" r="1.8" fill="${C.kom}"/><circle cx="177" cy="105" r="1.8" fill="${C.kom}"/></g>`,
      [162, 90, 30, 30],
      { kind: 'up', ms: 2600 },
    ),
    bud({ c: 'mercan', e: 'mutlu', h: 'parti' }, 70, 172, 64, (b) => [
      [b.x + b.w - 3, b.y + 42, b.x + b.w + 12, b.y + 46, b.x + b.w + 22, b.y + 40],
    ]),
    spark(220, 46, 4.5, C.har),
    spark(116, 62, 3.4, C.gok, 800),
  ],

  // Arkadaş yok: a buddy on a bench, the place beside it empty.
  bench: (t) => [
    arch(t),
    cloudPath(150, 50, 1, t.paper),
    archHill(t),
    sh(t),
    `<ellipse cx="206" cy="94" rx="26" ry="30" fill="${C.leaf}"/><ellipse cx="190" cy="108" rx="18" ry="20" fill="${C.leaf2}"/><rect x="202" y="110" width="8" height="62" rx="3" fill="${C.wood2}"/>`,
    `<rect x="66" y="112" width="128" height="10" rx="5" fill="${C.wood}"/><rect x="66" y="126" width="128" height="10" rx="5" fill="${C.wood3}"/><rect x="66" y="142" width="128" height="10" rx="5" fill="${C.wood3}"/>`,
    `<rect x="76" y="150" width="6" height="22" rx="2" fill="${C.kom}"/><rect x="178" y="150" width="6" height="22" rx="2" fill="${C.kom}"/>`,
    tufts(t, [24, 224]),
    glowDisc(70, 64, 13, C.har3),
    bud({ c: 'yesil', e: 'klasik', h: 'terssapka' }, 104, 150, 58, (b) => [
      [b.x + b.w - 3, b.y + 40, b.x + b.w + 16, b.y + 44, b.x + b.w + 30, b.y + 40],
    ]),
    moving(
      `<path d="M158 128c-3-4-9-1-7 3l7 7 7-7c2-4-4-7-7-3z" fill="${C.pem3}"/>`,
      [149, 123, 18, 17],
      { kind: 'twinkle', ms: 2400, delay: 800, origin: [158, 131.5] },
    ),
    spark(122, 48, 4, C.har),
  ],

  // Arkadaş aramasında sonuç yok: a buddy in a cowboy hat looking through binoculars.
  binoc: (t) => {
    const k = 66 / 48;
    const yb = 172 - 64 * k + 8 * k + 6;
    return [
      arch(t, t.sky),
      cloudPath(60, 44, 0.8, t.paper),
      `<path d="M14 172c30-30 80-40 130-28s76 18 102 28z" fill="${t.hill2}"/>`,
      `<path d="M14 172q60-14 116-6t116 6z" fill="${t.hill}"/>`,
      sh(t),
      moving(cloudPath(150, 60, 1, t.paper), cloudBox(150, 60, 1), { kind: 'peek', ms: 6000 }),
      bud(
        { c: 'seftali', e: 'klasik', h: 'kovboy' },
        112,
        172,
        66,
        (b) => [
          [b.x + 4, b.y + 40, b.x - 2, b.y + 26, b.x + 8, b.y + 16],
          [b.x + b.w - 4, b.y + 40, b.x + b.w + 2, b.y + 26, b.x + b.w - 8, b.y + 16],
        ],
        'bob',
        `<rect x="96" y="${r2(yb)}" width="15" height="18" rx="6" fill="${C.kom}"/><rect x="113" y="${r2(yb)}" width="15" height="18" rx="6" fill="${C.kom}"/><rect x="108" y="${r2(yb + 4)}" width="8" height="6" rx="2" fill="${C.kom2}"/><circle cx="103.5" cy="${r2(yb + 18)}" r="5" fill="${C.gok3}"/><circle cx="120.5" cy="${r2(yb + 18)}" r="5" fill="${C.gok3}"/>`,
      ),
      spark(196, 100, 4.5, C.har),
      spark(56, 96, 3.4, C.pem, 800),
    ];
  },

  // Engellenenler boş: the garden gate open, a buddy in a straw hat watering the flowers.
  gate: (t) => {
    // The fallen pickets: skewY(-8) then translate(0 18), as one matrix.
    const tan = Math.tan((-8 * Math.PI) / 180);
    return [
      arch(t),
      cloudPath(54, 56, 0.9, t.paper),
      archHill(t),
      sh(t),
      [40, 58, 76, 96]
        .map((x) => `<path d="M${x} 172v-44l5-7 5 7v44z" fill="${t.paper}"/>`)
        .join(''),
      `<rect x="36" y="140" width="56" height="6" rx="3" fill="${t.paper}"/>`,
      `<g transform="matrix(1 ${r2(tan * 1000) / 1000} 0 1 0 18)"><path d="M108 172v-40l5-6 5 6v40zM124 172v-40l5-6 5 6v40z" fill="${t.paperShade}"/></g>`,
      `<circle cx="196" cy="150" r="6" fill="${C.pem}"/><circle cx="196" cy="150" r="2.4" fill="${C.har}"/><rect x="195" y="154" width="2" height="18" fill="${C.leaf2}"/><circle cx="212" cy="156" r="5" fill="${C.mor3}"/><circle cx="212" cy="156" r="2" fill="${C.har}"/><rect x="211" y="160" width="2" height="12" fill="${C.leaf2}"/>`,
      glowDisc(188, 60, 14, C.har3),
      bud(
        { c: 'toz', e: 'mutlu', h: 'hasir' },
        158,
        172,
        62,
        (b) => [[b.x + 3, b.y + 40, b.x - 12, b.y + 44, b.x - 18, b.y + 34]],
        'bob',
        `<g transform="translate(118 116) rotate(-20)"><path d="M0 0h18l6 14H-4z" fill="${C.gok}"/><path d="M-4 14q-10-2-14-10" stroke="${C.gok}" stroke-width="4" fill="none" stroke-linecap="round"/></g>`,
      ),
      DRIPS.map(([x, y], i) =>
        moving(`<circle cx="${x}" cy="${y}" r="2" fill="${C.gok3}"/>`, boxAround(x, y, 2), {
          kind: 'pulse',
          ms: 1200,
          delay: i * 300,
        }),
      ),
      spark(126, 50, 4, C.har),
    ];
  },

  // Sessize alınanlar boş: the radio playing, a buddy in a headset swaying.
  radio: (t) => [
    room(t),
    sh(t, 140, 90),
    `<rect x="136" y="96" width="78" height="52" rx="10" fill="${C.mor}"/><rect x="136" y="96" width="78" height="12" rx="6" fill="${C.mor2}"/><circle cx="160" cy="128" r="13" fill="${C.mor2}"/><circle cx="160" cy="128" r="6" fill="${C.mor3}"/><rect x="182" y="116" width="22" height="6" rx="3" fill="${C.mor3}"/><rect x="182" y="128" width="22" height="6" rx="3" fill="${C.mor3}"/>`,
    `<path d="M150 96l-14-26" stroke="${C.kom}" stroke-width="3" stroke-linecap="round"/><circle cx="135" cy="68" r="3.5" fill="${C.kom}"/>`,
    `<rect x="128" y="148" width="94" height="22" rx="6" fill="${C.wood3}"/>`,
    moving(
      `<path d="M220 70v18a5 5 0 1 1-3-4.6V74l12-3v14a5 5 0 1 1-3-4.6V70z" fill="${C.pem}"/><path d="M196 54v14a4 4 0 1 1-2.6-3.7V54z" fill="${C.gok}"/>`,
      [186, 50, 46, 46],
      { kind: 'up', ms: 2000 },
    ),
    bud(
      { c: 'nane', e: 'mutlu', h: 'headset' },
      76,
      172,
      64,
      (b) => [[b.x + b.w - 3, b.y + 40, b.x + b.w + 10, b.y + 50, b.x + b.w + 20, b.y + 46]],
      'sway',
    ),
    spark(46, 50, 4.5, C.har),
  ],

  // Aksesuarda sonuç yok: the empty rack, one hanger swinging; a puzzled buddy.
  rack: (t) => [
    room(t),
    sh(t, 140, 90),
    `<path d="M120 60h96M124 60v110M212 60v110" stroke="${C.kom}" stroke-width="5" stroke-linecap="round"/><path d="M116 170h16M204 170h16" stroke="${C.kom}" stroke-width="5" stroke-linecap="round"/>`,
    [140, 196]
      .map(
        (x) =>
          `<path d="M${x} 60v6m0 0l-14 12h28z" stroke="${t.muted}" stroke-width="2.6" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`,
      )
      .join(''),
    `<circle cx="78" cy="54" r="12" fill="${t.paper}"/>`,
    ask(78, 54, 0.86, C.mor, 3.25),
    moving(
      `<path d="M168 60v6m0 0l-14 12h28z" stroke="${t.muted}" stroke-width="2.6" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`,
      [151, 57, 34, 24],
      { kind: 'sway', ms: 3000, origin: [168, 59] },
    ),
    bud({ c: 'gok', e: 'saskin', h: 'bere' }, 74, 172, 64, (b) => [
      [b.x + b.w - 3, b.y + 40, b.x + b.w + 10, b.y + 34, b.x + b.w + 6, b.y + 22],
    ]),
    spark(228, 48, 4.5, C.har),
  ],

  // Kapsülde set yok: a crowned buddy showing the empty shelves.
  shelf: (t) => [
    room(t),
    sh(t, 140, 90),
    `<rect x="112" y="72" width="112" height="8" rx="4" fill="${C.wood}"/><rect x="112" y="118" width="112" height="8" rx="4" fill="${C.wood}"/>`,
    [130, 168, 206]
      .map(
        (x) =>
          `<ellipse cx="${x}" cy="70" rx="12" ry="3" fill="${t.dim}"/><ellipse cx="${x}" cy="116" rx="12" ry="3" fill="${t.dim}"/>`,
      )
      .join(''),
    moving(
      `<g transform="translate(168 98)"><path d="M-12 18h24l-3-10h-18z" fill="${C.har}"/><path d="M-9 8h18l2-14h-22z" fill="${C.har}" opacity="0.35"/></g>`,
      [154, 90, 28, 28],
      { kind: 'twinkle', ms: 2400, origin: [168, 104] },
    ),
    bud({ c: 'mor', e: 'kirp', h: 'kraltac' }, 72, 172, 64, (b) => [
      [b.x + b.w - 3, b.y + 40, b.x + b.w + 14, b.y + 30, b.x + b.w + 30, b.y + 32],
    ]),
    spark(206, 40, 4.5, C.har),
    spark(130, 98, 3, C.pem, 800),
  ],

  // Aksesuar kataloğu boş: the gift box opened, only sparkles coming out.
  giftbox: (t) => [
    room(t),
    sh(t, 140, 90),
    `<rect x="130" y="110" width="80" height="60" rx="6" fill="${C.pem}"/><rect x="180" y="110" width="30" height="60" rx="6" fill="${C.pem2}"/><rect x="164" y="110" width="12" height="60" fill="${C.har}"/>`,
    moving(
      `<g transform="rotate(-14 122 104)"><rect x="122" y="86" width="96" height="18" rx="6" fill="${C.pem}"/><rect x="162" y="78" width="12" height="20" fill="${C.har}"/></g>`,
      [114, 56, 108, 52],
      { kind: 'up', ms: 3000 },
    ),
    moving(
      sparkPath(176, 98, 4, C.har) +
        sparkPath(156, 92, 3, t.muted) +
        sparkPath(196, 90, 2.6, t.muted),
      [150, 84, 52, 20],
      { kind: 'up', ms: 2600 },
    ),
    bud({ c: 'limon', e: 'saskin', h: 'parti' }, 76, 172, 62, (b) => [
      [b.x + b.w - 3, b.y + 40, b.x + b.w + 12, b.y + 46, 132, 118],
    ]),
    spark(44, 50, 4.5, C.gok),
  ],

  // Lobi, açık masa yok: the empty table and two stools; a buddy hopping behind it.
  table: (t) => [
    room(t),
    `<circle cx="200" cy="56" r="22" fill="${C.har3}" opacity="0.5"/><path d="M200 16v22" stroke="${C.kom}" stroke-width="2"/><path d="M186 40h28l-6 14h-16z" fill="${C.har}"/>`,
    sh(t, 134, 104),
    `<ellipse cx="38" cy="150" rx="16" ry="6" fill="${C.mor}"/><ellipse cx="38" cy="147" rx="16" ry="6" fill="${C.mor3}"/><rect x="35" y="152" width="6" height="20" rx="2" fill="${C.mor2}"/>`,
    `<ellipse cx="228" cy="150" rx="16" ry="6" fill="${C.gok2}"/><ellipse cx="228" cy="147" rx="16" ry="6" fill="${C.gok}"/><rect x="225" y="152" width="6" height="20" rx="2" fill="${C.gok2}"/>`,
    bud(
      { c: 'hardal', e: 'mutlu', h: 'fotr' },
      134,
      150,
      56,
      (b) => [
        [b.x + 3, b.y + 30, b.x - 10, b.y + 24, b.x - 14, b.y + 10],
        [b.x + b.w - 3, b.y + 30, b.x + b.w + 10, b.y + 24, b.x + b.w + 14, b.y + 10],
      ],
      'hop',
    ),
    over(
      `<ellipse cx="134" cy="132" rx="72" ry="15" fill="${C.wood}"/><ellipse cx="134" cy="128" rx="72" ry="15" fill="${C.wood3}"/><rect x="130" y="140" width="8" height="32" rx="3" fill="${C.wood2}"/><rect x="112" y="112" width="40" height="14" rx="3" fill="${C.mer}"/><rect x="112" y="112" width="40" height="5" rx="2" fill="${C.mer2}"/><rect x="160" y="114" width="14" height="14" rx="3" fill="${t.paper}" transform="rotate(10 167 121)"/><circle cx="167" cy="121" r="1.8" fill="${C.kom}"/>`,
      [60, 108, 150, 66],
    ),
    spark(54, 50, 4.5, C.pem),
    spark(96, 36, 3, C.har, 800),
  ],

  // Keşfet, mekan yok: a buddy over the open map, its pin hopping.
  map: (t) => [
    arch(t),
    cloudPath(150, 50, 0.9, t.paper),
    archHill(t),
    sh(t),
    `<path d="M108 98l30-10 30 10 30-10v70l-30 10-30-10-30 10z" fill="${t.paper}"/><path d="M138 88l30 10v70l-30-10z" fill="${t.paperShade}"/><path d="M168 98l30-10v70l-30 10z" fill="${t.paper}"/>`,
    `<path d="M118 140q14-20 32-10t30-14" stroke="${C.mer}" stroke-width="2.6" stroke-dasharray="4 5" fill="none" stroke-linecap="round"/>`,
    tufts(t, [30, 220]),
    moving(
      `<path d="M186 90c0-9 6-15 13-15s13 6 13 15c0 10-13 22-13 22s-13-12-13-22z" fill="${C.pem}"/><circle cx="199" cy="90" r="5" fill="${t.paper}"/>`,
      [184, 72, 30, 42],
      { kind: 'hop', ms: 1600 },
    ),
    bud({ c: 'turkuaz', e: 'saskin', h: 'kask' }, 70, 172, 62, (b) => [
      [b.x + b.w - 3, b.y + 40, b.x + b.w + 10, b.y + 44, 112, 128],
    ]),
    spark(110, 50, 4, C.har),
  ],

  // Mekan sayfası, bu hafta etkinlik yok: the empty stage and microphone; a buddy peeking.
  stage: (t) => [
    sh(t),
    arch(t, t.night),
    `<path d="M118 20L84 150h92L142 20z" fill="${C.glow}" opacity="0.14"/>`,
    `<path d="M30 172V100a100 100 0 0 1 4-28q24 40 18 100z" fill="${C.pem2}"/><path d="M230 172V100a100 100 0 0 0-4-28q-24 40-18 100z" fill="${C.pem2}"/>`,
    `<path d="M44 70q86-34 172 0v12q-86-26-172 0z" fill="${C.pem}"/>`,
    `<path d="M58 150h144v22H58z" fill="${C.wood3}"/><path d="M58 150h144v6H58z" fill="${C.wood}"/>`,
    `<rect x="124" y="114" width="4" height="36" rx="2" fill="${C.kom}"/><ellipse cx="126" cy="150" rx="12" ry="3" fill="${C.kom}"/><rect x="120" y="104" width="12" height="16" rx="6" fill="${C.kom}"/><rect x="122" y="106" width="8" height="6" rx="3" fill="${C.komSoft}"/>`,
    bud(
      { c: 'pembe', e: 'kirpik', h: 'mikrofon' },
      176,
      150,
      50,
      (b) => [[b.x + 3, b.y + 36, b.x - 6, b.y + 44, b.x - 8, b.y + 34]],
      'peek',
    ),
    spark(78, 106, 3.5, C.har3),
    spark(200, 100, 3, C.white, 800),
    spark(110, 84, 2.4, C.white, 1500),
  ],

  // Masa sohbeti boş: two cups steaming on the table, "…" over them.
  cups: (t) => [
    room(t),
    `<rect x="40" y="38" width="36" height="28" rx="6" fill="${t.paper}"/><rect x="45" y="43" width="26" height="18" rx="3" fill="${C.pemSoft}"/><path d="M45 61l9-10 6 6 5-5 6 9z" fill="${C.pem}"/>`,
    sh(t, 130, 96),
    `<ellipse cx="130" cy="132" rx="84" ry="16" fill="${C.wood}"/><ellipse cx="130" cy="128" rx="84" ry="16" fill="${C.wood3}"/><rect x="126" y="140" width="8" height="32" rx="3" fill="${C.wood2}"/>`,
    `<g transform="translate(88 104)"><rect width="22" height="22" rx="6" fill="${C.gok}"/><path d="M22 6a5 5 0 0 1 0 10" stroke="${C.gok}" stroke-width="3" fill="none"/></g>`,
    `<g transform="translate(150 104)"><rect width="22" height="22" rx="6" fill="${C.mer}"/><path d="M0 6a5 5 0 0 0 0 10" stroke="${C.mer}" stroke-width="3" fill="none"/></g>`,
    `<rect x="118" y="114" width="20" height="12" rx="3" fill="${C.har}"/>`,
    bubble(104, 40, 56, t),
    [88, 150].map((x) =>
      moving(
        `<path d="M${x + 6} 100q-3-5 0-9M${x + 14} 100q3-5 0-9" stroke="${t.muted}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
        [x, 88, 20, 15],
        { kind: 'steam', ms: 2200 },
      ),
    ),
    dots3(122, 52, C.mor),
    spark(206, 46, 4.5, C.har),
    spark(60, 96, 3, C.pem, 800),
  ],

  // Mekan sohbeti: a barista buddy waving from the counter.
  counter: (t) => [
    room(t),
    `<rect x="30" y="40" width="70" height="8" rx="4" fill="${C.wood}"/><rect x="38" y="24" width="12" height="16" rx="3" fill="${C.pem}"/><rect x="58" y="28" width="12" height="12" rx="3" fill="${C.har}"/><rect x="78" y="22" width="14" height="18" rx="3" fill="${C.gok}"/>`,
    sh(t),
    `<rect x="30" y="118" width="200" height="54" rx="10" fill="${C.wood3}"/><rect x="30" y="118" width="200" height="10" rx="5" fill="${C.wood}"/>`,
    `<rect x="164" y="76" width="44" height="42" rx="8" fill="${C.kom}"/><rect x="170" y="84" width="32" height="12" rx="4" fill="${C.komSoft}"/><rect x="180" y="100" width="12" height="8" rx="2" fill="${C.kom2}"/>`,
    bubble(130, 30, 52, t),
    moving(
      `<path d="M182 70q-3-5 0-10M190 70q3-5 0-10" stroke="${t.muted}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
      [176, 57, 18, 15],
      { kind: 'steam', ms: 2200 },
    ),
    bud(
      { c: 'mercan', e: 'klasik', h: 'barista' },
      104,
      130,
      56,
      (b) => [[b.x + b.w - 3, b.y + 36, b.x + b.w + 10, b.y + 30, b.x + b.w + 16, b.y + 16]],
      'wave',
    ),
    dots3(146, 42, C.mer),
  ],

  // Semt sohbeti boş: night, the street lamp; a buddy in a scarf waving from the bench.
  lamp: (t) => [
    arch(t, t.night),
    `<circle cx="186" cy="56" r="11" fill="${C.har3}"/><circle cx="192" cy="51" r="10" fill="${t.night}"/>`,
    `<path d="M14 172q60-14 116-6t116 6z" fill="${t.night2}"/><path d="M58 84L36 172h68L82 84z" fill="${C.glow}" opacity="0.16"/><circle cx="70" cy="84" r="16" fill="${C.glow}" opacity="0.25"/>`,
    `<rect x="66" y="78" width="7" height="94" rx="3" fill="${C.kom}"/><path d="M56 70h28l-4 12h-20z" fill="${C.kom}"/><circle cx="70" cy="84" r="6" fill="${C.har3}"/>`,
    sh(t),
    `<rect x="104" y="138" width="100" height="9" rx="4.5" fill="${C.wood}"/><rect x="104" y="150" width="100" height="9" rx="4.5" fill="${C.wood3}"/><rect x="112" y="156" width="5" height="16" rx="2" fill="${C.kom}"/><rect x="190" y="156" width="5" height="16" rx="2" fill="${C.kom}"/>`,
    `<rect x="166" y="160" width="16" height="12" rx="3" fill="${C.har}"/>`,
    spark(70, 60, 3.6, C.white),
    spark(120, 40, 2.6, C.har3, 800),
    bud(
      { c: 'gok', e: 'mutlu', h: 'bere', n: 'atki' },
      136,
      150,
      54,
      (b) => [[b.x + b.w - 3, b.y + 34, b.x + b.w + 10, b.y + 26, b.x + b.w + 14, b.y + 10]],
      'wave',
    ),
    spark(214, 124, 3.6, C.pem3, 1500),
  ],

  // Odadakiler, yalnızsın: a buddy holding the balloons.
  alone: (t) => [
    arch(t),
    cloudPath(146, 48, 0.9, t.paper),
    archHill(t),
    sh(t),
    tufts(t, [36, 222]),
    glowDisc(70, 60, 13, C.har3),
    moving(
      `<path d="M176 98v40" stroke="${t.muted}" stroke-width="1.6"/><ellipse cx="176" cy="80" rx="16" ry="19" fill="${C.pem}"/><path d="M168 72a8 9 0 0 1 6-6" stroke="${C.white}" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.6"/><path d="M173 98h6l-3 4z" fill="${C.pem2}"/>`,
      [158, 59, 36, 82],
      { kind: 'fly', ms: 3600 },
    ),
    moving(
      `<path d="M200 108v30" stroke="${t.muted}" stroke-width="1.6"/><ellipse cx="200" cy="94" rx="12" ry="14" fill="${C.har}"/>`,
      [186, 78, 28, 62],
      { kind: 'fly', ms: 3600, delay: 1000 },
    ),
    bud({ c: 'yesil', e: 'mutlu', h: 'tacband' }, 130, 172, 64, (b) => [
      [b.x + b.w - 3, b.y + 40, b.x + b.w + 12, b.y + 40, 176, 138],
    ]),
    spark(96, 50, 4, C.har),
  ],

  // Akış boş: the empty cork board; a buddy pinning the first note.
  board: (t) => [
    room(t),
    sh(t, 140, 90),
    `<rect x="108" y="34" width="116" height="88" rx="10" fill="${C.wood}"/><rect x="114" y="40" width="104" height="76" rx="6" fill="${C.cork}"/>`,
    [
      [124, 52],
      [166, 60],
      [196, 48],
      [138, 88],
      [186, 92],
    ]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="${C.wood2}" opacity="0.5"/>`)
      .join(''),
    `<circle cx="150" cy="70" r="4" fill="${C.pem}"/><circle cx="200" cy="80" r="4" fill="${C.gok}"/>`,
    `<path d="M120 122l-6 48M212 122l6 48" stroke="${C.wood2}" stroke-width="5" stroke-linecap="round"/>`,
    bud({ c: 'nane', e: 'mutlu', h: 'kulaklik' }, 72, 172, 64, (b) => [
      [b.x + b.w - 3, b.y + 40, b.x + b.w + 16, b.y + 30, b.x + b.w + 26, b.y + 14],
    ]),
    moving(
      `<g transform="translate(110 56) rotate(8)"><rect width="26" height="26" rx="3" fill="${C.har3}"/><path d="M5 9h16M5 15h12" stroke="${C.har2}" stroke-width="2.4" stroke-linecap="round"/><circle cx="13" cy="2" r="3" fill="${C.pem}"/></g>`,
      [100, 50, 40, 38],
      { kind: 'sway', ms: 2400, origin: [122, 56] },
    ),
    spark(232, 132, 4, C.har),
    spark(48, 50, 3.4, C.pem, 800),
  ],

  // Akış, gönderin yok: a buddy in a chef's hat at the empty notebook, the pencil ready.
  notebook: (t) => [
    room(t),
    sh(t, 140, 90),
    `<rect x="96" y="132" width="140" height="10" rx="5" fill="${C.wood}"/><rect x="104" y="142" width="6" height="30" rx="2" fill="${C.wood2}"/><rect x="222" y="142" width="6" height="30" rx="2" fill="${C.wood2}"/>`,
    `<g transform="rotate(-6 166 112)"><rect x="132" y="90" width="68" height="44" rx="5" fill="${t.paper}"/><path d="M166 90v44" stroke="${t.paperShade}" stroke-width="2"/><path d="M140 104h18M140 114h14M174 104h18" stroke="${t.dim}" stroke-width="2.4" stroke-linecap="round"/></g>`,
    moving(
      `<rect x="186" y="80" width="7" height="40" rx="3" fill="${C.har}" transform="rotate(30 189 100)"/><path d="M176 118l6 3 1-7z" fill="${C.kom}"/>`,
      [170, 76, 36, 50],
      { kind: 'fly', ms: 1400 },
    ),
    bud({ c: 'mor', e: 'kirp', h: 'ascisapka' }, 70, 172, 62, (b) => [
      [b.x + b.w - 3, b.y + 40, b.x + b.w + 12, b.y + 50, b.x + b.w + 22, b.y + 48],
    ]),
    spark(210, 50, 4.5, C.har),
    spark(122, 60, 3, C.gok, 800),
  ],

  // Bir sorun oldu (OrtHepsi, Hata hâli A): a barista buddy has knocked the cup over, the coffee
  // dripping off the shelf; the buddy starts.
  error: (t) => [
    room(t),
    sh(t, 130, 96),
    `<rect x="118" y="132" width="116" height="9" rx="4" fill="${C.wood}"/><rect x="126" y="141" width="8" height="31" rx="3" fill="${C.wood2}"/><rect x="216" y="141" width="8" height="31" rx="3" fill="${C.wood2}"/>`,
    `<g transform="rotate(-78 178 120)"><path d="M160 98h34l-4 30h-26z" fill="${C.gok}"/><path d="M186 98h8l-4 30h-6z" fill="${C.gok2}"/><path d="M194 106a8 8 0 0 1 0 14" stroke="${C.gok2}" stroke-width="5" fill="none"/></g>`,
    `<path d="M150 131q10-4 22 0t30 1q8 2 4 5h-58q-6-3 2-6z" fill="${C.coffee}"/><path d="M196 140q4 12 2 20" stroke="${C.coffee}" stroke-width="5" stroke-linecap="round" fill="none"/>`,
    `<ellipse cx="200" cy="171" rx="12" ry="3" fill="${C.coffee}" opacity="0.8"/>`,
    moving(`<circle cx="198" cy="166" r="3" fill="${C.coffee}"/>`, boxAround(198, 166, 3), {
      kind: 'pulse',
      ms: 1200,
    }),
    moving(
      `<path d="M150 112q-4-8 2-14M160 110q-4-8 2-14" stroke="${t.paper}" stroke-width="3" stroke-linecap="round" fill="none"/>`,
      [143, 94, 22, 21],
      { kind: 'steam', ms: 2200 },
    ),
    bud(
      { c: 'hardal', e: 'saskin', h: 'barista' },
      72,
      172,
      72,
      (b) => [
        [b.x + 3, b.y + 34, b.x - 14, b.y + 22, b.x - 10, b.y + 6],
        [b.x + b.w - 3, b.y + 34, b.x + b.w + 14, b.y + 22, b.x + b.w + 10, b.y + 6],
      ],
      'jolt',
    ),
    spark(36, 40, 5, C.pem),
    spark(226, 44, 4, C.har, 800),
    moving(ask(116, 41, 0.85, C.mor, 3.5), [106, 30, 20, 24], { kind: 'pulse', ms: 1600 }),
  ],

  // Bağlantı yok (OrtHepsi, Bağlantı yok sayfa C): night on a hill; a buddy with an antenna
  // hopping, only one of the signal's bars blinking.
  offline: (t) => [
    arch(t, t.night),
    `<circle cx="70" cy="60" r="12" fill="${C.har3}"/>`,
    `<path d="M14 172q50-52 116-52t116 52z" fill="${t.hill}"/><path d="M60 172q40-30 70-30" stroke="${t.hill2}" stroke-width="3" fill="none"/>`,
    sh(t, 130, 70),
    `<rect x="192" y="98" width="5" height="14" rx="2" fill="${t.dim}"/><rect x="200" y="92" width="5" height="20" rx="2" fill="${t.dim}"/>`,
    spark(190, 46, 3.4, C.white),
    spark(214, 82, 2.6, C.white, 800),
    spark(120, 40, 2.8, C.white, 1500),
    bud(
      { c: 'turkuaz', e: 'kirp', h: 'anten' },
      128,
      132,
      64,
      (b) => [[b.x + b.w - 3, b.y + 34, b.x + b.w + 16, b.y + 24, b.x + b.w + 18, b.y + 4]],
      'hop',
    ),
    moving(
      `<rect x="184" y="104" width="5" height="8" rx="2" fill="${C.har}"/>`,
      [183, 103, 7, 10],
      { kind: 'pulse', ms: 1600 },
    ),
  ],

  // Profil görünmüyor: a buddy peeking from behind the screen.
  hidden: (t) => {
    const tan = Math.tan((6 * Math.PI) / 180);
    return [
      room(t),
      sh(t, 130, 96),
      [0, 1, 2]
        .map((i) => {
          const s = i % 2 ? -tan : tan;
          const ox = 90 + i * 42;
          return `<path d="M${70 + i * 42} 52h40v118h-40z" fill="${i === 1 ? C.mor2 : C.mor}" transform="matrix(1 ${r2(s * 1000) / 1000} 0 1 0 ${r2(-s * ox)})"/>`;
        })
        .join(''),
      [0, 1, 2]
        .map(
          (i) =>
            `<rect x="${78 + i * 42}" y="66" width="24" height="30" rx="4" fill="${C.mor3}" opacity="0.5"/>`,
        )
        .join(''),
      bud(
        { c: 'pembe', e: 'kirp', h: 'kedi' },
        214,
        172,
        52,
        (b) => [[b.x + 3, b.y + 36, b.x - 6, b.y + 30, b.x - 10, b.y + 24]],
        'peek',
      ),
      spark(52, 50, 4.5, C.har),
    ];
  },

  // Mekan bulunamadı: the signpost with two question marks; a buddy with a suitcase.
  sign: (t) => [
    arch(t),
    cloudPath(48, 60, 0.9, t.paper),
    cloudPath(176, 96, 0.7, t.paper),
    archHill(t),
    sh(t),
    `<rect x="164" y="52" width="8" height="120" rx="3" fill="${C.wood2}"/>`,
    `<path d="M134 62h66l10 10-10 10h-66z" fill="${C.mer}"/><path d="M204 92h-66l-10 10 10 10h66z" fill="${C.gok}"/><path d="M134 62h66l10 10h-76z" fill="${C.mer2}" opacity="0.35"/>`,
    ask(162, 71, 0.6, C.white, 4),
    ask(168, 101, 0.6, C.white, 4),
    `<g transform="translate(116 150)"><rect width="26" height="20" rx="5" fill="${C.mor}"/><rect x="8" y="-6" width="10" height="8" rx="3" fill="none" stroke="${C.mor2}" stroke-width="3"/></g>`,
    tufts(t, [30, 218]),
    bud({ c: 'seftali', e: 'saskin', h: 'kovboy' }, 90, 172, 64, (b) => [
      [b.x + 3, b.y + 40, b.x - 10, b.y + 34, b.x - 4, b.y + 22],
    ]),
    spark(120, 46, 4, C.har),
  ],
} as const satisfies Record<string, Scene>;

export type EmptySceneId = keyof typeof SCENES;
export const EMPTY_SCENE_IDS = Object.keys(SCENES) as EmptySceneId[];

function flat(part: Part, out: Exclude<Part, readonly Part[]>[] = []) {
  if (Array.isArray(part)) for (const p of part as readonly Part[]) flat(p, out);
  else out.push(part as Exclude<Part, readonly Part[]>);
  return out;
}

const svgOf = ([x, y, w, h]: Box, inner: string) =>
  `<svg viewBox="${x} ${y} ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;

// A scene's layers in drawing order: the still text in a row is one picture of the whole scene;
// a moving or boxed part is its own, as small as its box.
function build(id: EmptySceneId, scheme: ColorScheme): readonly SceneLayer[] {
  const layers: SceneLayer[] = [];
  let still = '';
  const flush = () => {
    if (still) layers.push({ svg: svgOf(FULL, still), box: FULL });
    still = '';
  };
  for (const part of flat(SCENES[id](PAL[scheme]))) {
    if (typeof part === 'string') {
      still += part;
      continue;
    }
    flush();
    const box = part.box ?? FULL;
    layers.push(
      part.move
        ? { svg: svgOf(box, part.svg), box, move: part.move }
        : { svg: svgOf(box, part.svg), box },
    );
  }
  flush();
  return layers;
}

// Built once a scene and scheme for the app's life.
const built = new Map<string, readonly SceneLayer[]>();
export function sceneLayers(id: EmptySceneId, scheme: ColorScheme): readonly SceneLayer[] {
  const key = `${id}|${scheme}`;
  let hit = built.get(key);
  if (!hit) {
    hit = build(id, scheme);
    built.set(key, hit);
  }
  return hit;
}
