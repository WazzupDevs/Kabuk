import { BRAND } from './brand';
import { lookParts, lookSvg } from './capsuleLook';
import type { ColorScheme as Scheme } from './tokens';

// The waits and the shared states (the owner's picks, 1 Aralık; tuval BekHepsi and OrtHepsi,
// `.yerel-goruntu/ifade-yapit/project`): the capsule wave, the buddy on the rope, the sweeping
// button, the typing buddy, the capsule skeleton, the capsule arrow, the capsule dial, the trying
// band, the peeking buddy, the dialog's scene, the rolling count, the capsule-patterned face and
// the three-capsule progress. Durations, curves and colours as the boards draw them; the buddies
// are the capsule drawing library's (capsuleLook.ts), never a riso picture. Pure: the components
// draw these.

// The mark's three colours, in order: the wave's capsules, the dial's ticks, the skeleton's tones,
// the progress capsules.
export const WAIT_COLORS = [BRAND.purple, BRAND.pink, BRAND.orange] as const;

export type Bezier4 = readonly [number, number, number, number];

// ------------------------------------------------------------------ buddies

// A buddy's arm: from (x1, y1) bending through (qx, qy) to (x2, y2), behind the body when `back`.
export type Arm = readonly [number, number, number, number, number, number, boolean?];
// The body's box a buddy's arms are placed by, and its scale (48 wide is 1).
export type BodyBox = { x: number; y: number; w: number; h: number; k: number };

// The arms' colours, a body colour's face and its shade (the boards' kit: BODY).
const ARM_COLORS: Record<string, readonly [string, string]> = {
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
const ARM_DEFAULT = ['#3BA9FF', '#2E8FE0'] as const;

const n2 = (v: number) => +v.toFixed(2);

// A standing buddy (the boards' `bud`): its feet at `feetY`, its middle at `cx`, `w` wide (its
// figure 48 × 66 scaled), with its arms. SVG elements for a drawing's inside.
export function buddy(
  look: string,
  cx: number,
  feetY: number,
  w: number,
  arms: (b: BodyBox) => readonly Arm[] = () => [],
): string {
  const k = w / 48;
  const x = cx - 24 * k;
  const y = feetY - 64 * k;
  const b: BodyBox = { x: x + 10 * k, y: y + 8 * k, w: 28 * k, h: 56 * k, k };
  const col = ARM_COLORS[lookParts(look).c ?? ''] ?? ARM_DEFAULT;
  const fig = lookSvg(look, 'fig')
    .replace(/^<svg\b[^>]*>/, '')
    .replace(/<\/svg>$/, '');
  const rows = arms(b);
  const arm = ([x1, y1, qx, qy, x2, y2, back]: Arm) =>
    `<path d="M${n2(x1)} ${n2(y1)}Q${n2(qx)} ${n2(qy)} ${n2(x2)} ${n2(y2)}" fill="none" stroke="${back ? col[1] : col[0]}" stroke-width="${n2(5 * k)}" stroke-linecap="round"/>`;
  const behind = rows.filter((r) => r[6]).map(arm);
  const front = rows.filter((r) => !r[6]).map(arm);
  return `${behind.join('')}<g transform="translate(${n2(x)} ${n2(y)}) scale(${n2(k)})">${fig}</g>${front.join('')}`;
}

export function svgOf(viewBox: string, inner: string): string {
  return `<svg viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
}

// What the drawings take from the scheme (the boards' TH).
const INK = {
  light: { muted: '#4A6550', paper: '#FFFFFF', shade: 'rgba(3,27,11,.08)', keys: '#F2F7F3' },
  dark: { muted: '#9DB5A3', paper: '#2B3B31', shade: 'rgba(0,0,0,.35)', keys: '#2A3C31' },
} as const satisfies Record<Scheme, Record<string, string>>;

// ------------------------------------------------------------------ 2A · pull to refresh

// "İpte kanki": pulled, a buddy comes down on a rope (`drop` above at the start, in place at the
// lock); while the list refreshes it bounces like a yoyo, `up` and `down` in turn, each `bounceMs`.
export const PULL_KANKI = {
  drop: 60,
  up: -8,
  down: 2,
  bounceMs: 240,
  // The drawing: the buddy 44 high, the rope going `rope` above its head.
  height: 44,
  viewBox: { x: 18, y: -40, w: 44, h: 100 },
  restTop: 6,
  restHeight: 54,
} as const;

export function pullKankiXml(scheme: Scheme): string {
  const v = PULL_KANKI.viewBox;
  const rope = `<line x1="40" y1="${v.y}" x2="40" y2="14" stroke="${INK[scheme].muted}" stroke-width="2"/>`;
  const body = buddy('c:nane e:mutlu h:kask', 40, 56, 32, (b) => [
    [b.x + 2, b.y + b.h * 0.35, b.x - 2, b.y + b.h * 0.1, b.x + b.w * 0.5, b.y - 2],
    [b.x + b.w - 2, b.y + b.h * 0.35, b.x + b.w + 4, b.y + b.h * 0.1, b.x + b.w * 0.5, b.y - 2],
  ]);
  return svgOf(`${v.x} ${v.y} ${v.w} ${v.h}`, rope + body);
}

// ------------------------------------------------------------------ 3B · a button waiting

// "Parıltı ve yazı": a light passes over the button (1.6 s, ease in and out) and its words become
// what it waits for ("Gönderiliyor"). The round button turns a thin ring (0.9 s, linear).
export const BUTTON_WAIT = {
  sweepMs: 1600,
  sweepEase: [0.42, 0, 0.58, 1] as Bezier4,
  sweepAlpha: 0.3,
  ringMs: 900,
  ringTrackAlpha: 0.25,
  ringStroke: 3,
} as const;

// The light's band: clear, the colour at the middle, clear (the board's 100° gradient).
export function sweepCss(color: string): string {
  return `linear-gradient(100deg, transparent 0%, transparent 30%, ${color} 45%, transparent 60%, transparent 100%)`;
}
// A light colour where the words' colour is not a hex (a theme's rgba).
export const SWEEP_FALLBACK = 'rgba(255, 255, 255, 0.35)';

// ------------------------------------------------------------------ 5B · typing

// "Klavyede kanki": beside the DM's typing bubble a buddy types on a keyboard (its keys light up
// pink in turn over `keyMs`, it bobs `bob` every `bobMs`); in the Mesajlar row a pencil wags
// (`penDeg` either way, `penMs`).
export const TYPING_KANKI = {
  width: 44,
  height: 46,
  keyMs: 800,
  bobMs: 400,
  bob: 1.5,
  keys: [0, 1, 2, 3].map((i) => ({ x: 7 + i * 8, y: 36, w: 6, h: 4, r: 1.5 })),
  penBox: { width: 14, height: 16 },
  pen: { x: 5, y: 1, w: 4, h: 13 },
  penDeg: 14,
  penMs: 500,
  penColor: '#F2B53A',
  keyOn: BRAND.pink,
} as const;

export function typingKeyboardXml(scheme: Scheme): string {
  const t = INK[scheme];
  const keys = TYPING_KANKI.keys
    .map(
      (k) =>
        `<rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="${k.r}" fill="${t.muted}"/>`,
    )
    .join('');
  return svgOf(
    '0 0 44 46',
    `<rect x="4" y="34" width="36" height="9" rx="3" fill="${t.keys}"/>${keys}`,
  );
}

export const TYPING_KANKI_XML = svgOf(
  '0 0 44 46',
  buddy('c:mor e:kirp h:kulaklik', 22, 34, 26, (b) => [
    [b.x + 2, b.y + b.h * 0.5, b.x - 2, b.y + b.h * 0.8, b.x + 4, b.y + b.h + 4],
    [b.x + b.w - 2, b.y + b.h * 0.5, b.x + b.w + 2, b.y + b.h * 0.8, b.x + b.w - 4, b.y + b.h + 4],
  ]),
);

// ------------------------------------------------------------------ 6C · skeleton

// "Renkli kapsül kalıp": capsule-shaped blanks in the mark's colours, faint, breathing in turn
// (each `staggerMs` after the one before, over `breathMs`, up to `lift` times as strong).
export const SKELETON = {
  capsuleOpacity: 0.22,
  barOpacity: 0.18,
  breathMs: 1800,
  staggerMs: 250,
  lift: 1.5,
} as const;

// ------------------------------------------------------------------ 7A · refresh icon

// "Kapsüllü ok": a purple and a pink capsule are a circle's two halves, an arrow at each end; it
// turns while it waits (1.2 s on the in-and-out curve).
export const REFRESH_ICON = { spinMs: 1200, ease: [0.65, 0, 0.35, 1] as Bezier4 } as const;

const arcPt = (a: number, r = 7.5): [number, number] => [
  n2(12 + r * Math.cos((a * Math.PI) / 180)),
  n2(12 + r * Math.sin((a * Math.PI) / 180)),
];
function capArc(a0: number, a1: number, color: string): string {
  const [x0, y0] = arcPt(a0);
  const [x1, y1] = arcPt(a1);
  const [hx, hy] = arcPt(a1 + 4);
  const [o1x, o1y] = arcPt(a1 - 14, 11);
  const [o2x, o2y] = arcPt(a1 - 14, 4);
  return (
    `<path d="M${x0} ${y0}A7.5 7.5 0 0 1 ${x1} ${y1}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M${o1x} ${o1y}L${hx} ${hy}L${o2x} ${o2y}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`
  );
}
export const REFRESH_ICON_XML = svgOf(
  '0 0 24 24',
  capArc(200, 320, BRAND.purple) + capArc(20, 140, BRAND.pink),
);

// ------------------------------------------------------------------ 8A · between turns

// "Kapsül kadranı": twelve capsule ticks round the seconds, going out one by one as the time runs
// (the first at the top, clockwise), each `dim` when out. Drawn on a 120 box.
export const DIAL = {
  ticks: 12,
  box: 120,
  tick: { x: 56, y: 6, w: 8, h: 20, r: 4 },
  dim: 0.12,
} as const;

// How many ticks are still lit with `secondsLeft` of `total`: all at the start, none at the end.
export function dialLit(secondsLeft: number, total: number, ticks: number = DIAL.ticks): number {
  if (total <= 0) return 0;
  const share = Math.max(0, Math.min(1, secondsLeft / total));
  return Math.ceil(share * ticks - 1e-9);
}

// Tick `i` (0 at the top, clockwise) is out once the first `ticks - lit` have gone.
export function dialTickOn(i: number, lit: number, ticks: number = DIAL.ticks): boolean {
  return i >= ticks - lit;
}

// ------------------------------------------------------------------ 3A · the connection band

// "Deneyen şerit": a dot that pulses (its ring growing to `pingTo` and fading over `pingMs`),
// "Yeniden deneniyor" with three dots blinking in turn, and a thin line at the band's foot going
// to and fro. Back online it turns green and says "Bağlandı" for `backMs`, then goes.
export const CONNECTION_BAND = {
  dot: 10,
  pingTo: 2.6,
  pingFrom: 0.8,
  pingMs: 1600,
  dotsMs: 1200,
  dotsStagger: 200,
  blink: 5,
  blinkGap: 3,
  blinkFrom: 0.3,
  scan: { height: 3, share: 0.4, opacity: 0.35, ms: 1800, from: -0.1, to: 1.6 },
  backMs: 1500,
  check: 16,
  checkIcon: 10,
} as const;

// ------------------------------------------------------------------ 4C · the top notice

// "Kenardan kanki": a buddy puts its head over the notice's top edge, its hands on the edge:
// surprised on a failure, smiling otherwise. It rises `rise` into place over `inMs`, after the
// notice is in.
export const TOAST_PEEK = {
  width: 44,
  height: 30,
  top: -25,
  right: 22,
  pillRight: 12,
  rise: 22,
  inMs: 420,
  delayMs: 200,
  ease: [0.3, 1.3, 0.5, 1] as Bezier4,
} as const;

const peekXml = (look: string) =>
  svgOf(
    '0 0 48 34',
    buddy(look, 24, 66, 48, (b) => [
      [b.x + 3, b.y + 30, b.x - 4, b.y + 22, b.x - 2, b.y + 26],
      [b.x + b.w - 3, b.y + 30, b.x + b.w + 4, b.y + 22, b.x + b.w + 2, b.y + 26],
    ]),
  );
export const TOAST_PEEK_XML = {
  error: peekXml('c:mercan e:saskin h:bere'),
  ok: peekXml('c:nane e:mutlu h:kasket'),
} as const;

// ------------------------------------------------------------------ 5A · the dialog's scene

// "Sahneli": a small scene in the icon disc's place. Deleting: a buddy throws a paper into a bin,
// its lid lifting (`lidMs`), the paper floating (`paperMs`). 120 × 78 on the board.
export const DIALOG_SCENE = {
  width: 120,
  height: 78,
  lidMs: 3000,
  lidLift: -5,
  lidFade: 0.6,
  paperMs: 3200,
  paperX: 5,
  paperY: -4,
} as const;

const BIN = { face: '#FF7A59', shade: '#E8603F' } as const;
const BIN_BOX = '0 0 150 98';

export function binSceneXml(scheme: Scheme): { still: string; lid: string; paper: string } {
  const t = INK[scheme];
  const still =
    `<ellipse cx="75" cy="94" rx="58" ry="4" fill="${t.shade}"/>` +
    `<path d="M90 54h32l-4 40h-24z" fill="${BIN.face}"/><path d="M114 54h8l-4 40h-6z" fill="${BIN.shade}"/>` +
    `<path d="M100 62v24M108 62v24" stroke="${BIN.shade}" stroke-width="3" stroke-linecap="round"/>` +
    buddy('c:mor e:saskin h:bere', 46, 94, 54, (b) => [
      [b.x + b.w - 3, b.y + 30, b.x + b.w + 14, b.y + 22, b.x + b.w + 28, b.y + 18],
    ]);
  const lid = `<rect x="86" y="44" width="40" height="7" rx="3.5" fill="${BIN.shade}"/><rect x="100" y="39" width="12" height="6" rx="3" fill="${BIN.shade}"/>`;
  const paper = `<g transform="translate(64 14) rotate(-12)"><rect width="30" height="22" rx="7" fill="${t.paper}"/><path d="M6 8h18M6 14h11" stroke="${t.muted}" stroke-width="2.4" stroke-linecap="round" opacity=".5"/></g>`;
  return { still: svgOf(BIN_BOX, still), lid: svgOf(BIN_BOX, lid), paper: svgOf(BIN_BOX, paper) };
}

// ------------------------------------------------------------------ 6B · the unread count

// "Sayı yuvarlanır": a new count rolls up from under the old one; the tab's dot pops in.
export const BADGE_ROLL = { ms: 360, ease: [0.3, 1.3, 0.5, 1] as Bezier4 } as const;
export const DOT_POP = { ms: 450, ease: [0.3, 1.6, 0.5, 1] as Bezier4 } as const;

// ------------------------------------------------------------------ 7A · the face's placeholder

// "Kapsül desenli": two faint capsules on the letter's ground, turned; while the photo comes the
// same pattern on the quiet ground with a light passing over it. Drawn on a 56 face.
export const FACE_PATTERN = {
  box: 56,
  caps: [
    { x: -4, y: 18, w: 22, h: 50 },
    { x: 38, y: -14, w: 22, h: 50 },
  ],
  rotate: '-24deg',
  opacity: 0.16,
  sheenMs: 1600,
  shine: { light: 'rgba(255, 255, 255, 0.7)', dark: 'rgba(255, 255, 255, 0.10)' },
} as const satisfies Record<string, unknown> & { shine: Record<Scheme, string> };

export function sheenCss(color: string): string {
  return `linear-gradient(100deg, transparent 0%, transparent 30%, ${color} 50%, transparent 70%, transparent 100%)`;
}

// ------------------------------------------------------------------ 8A · progress

// "Üç kapsül": each piece its own capsule, filling from the left in the mark's colours in turn
// (`stepMs` each on its curve), the count beside them.
export const PROGRESS_CAPSULES = {
  width: 40,
  height: 22,
  gap: 6,
  labelGap: 4,
  stepMs: 480,
  ease: [0.3, 1.2, 0.5, 1] as Bezier4,
} as const;
