import type { VampirRole } from '@shared/vampir.ts';
import type { TextStyle } from 'react-native';

import type { ColorScheme } from './tokens';

// Vampir Köylü's look (the owner's file skall-oyun-vampir-koylu, 29 Ekim): the night deep blue,
// the day wine red, white on both; with skall's colour clouds over the ground (aura.css `.scene`)
// and the venue scene's moon, stars and bats in the night sky. The dark theme lays a veil over the
// ground, as the file does.
export const VAMPIR_LOOK = {
  night: {
    top: '#1E1650',
    bottom: '#0F0B2E',
    tint: '#4B3AA8',
    glows: [
      { color: 'rgba(123, 92, 255, 0.42)', cx: '12%', cy: '6%', rx: '80%', ry: '55%' },
      { color: 'rgba(255, 79, 139, 0.20)', cx: '96%', cy: '70%', rx: '70%', ry: '55%' },
    ],
  },
  day: {
    top: '#B5364B',
    bottom: '#7F2350',
    tint: '#A12E45',
    glows: [
      { color: 'rgba(255, 181, 71, 0.40)', cx: '50%', cy: '4%', rx: '85%', ry: '45%' },
      { color: 'rgba(255, 141, 179, 0.28)', cx: '4%', cy: '80%', rx: '70%', ry: '50%' },
    ],
  },
  veil: {
    light: { night: 'rgba(9, 7, 20, 0)', day: 'rgba(9, 7, 20, 0)' },
    dark: { night: 'rgba(9, 7, 20, 0.30)', day: 'rgba(9, 7, 20, 0.42)' },
  } satisfies Record<ColorScheme, { night: string; day: string }>,
  ink: '#FFFFFF',
  inkSoft: 'rgba(255, 255, 255, 0.86)',
  dark: '#14112B',
  muted: '#5E5878',
  card: { light: '#FFFFFF', dark: '#1C1830' } satisfies Record<ColorScheme, string>,
  cardInk: { light: '#14112B', dark: '#F4F1FF' } satisfies Record<ColorScheme, string>,
  cardMuted: { light: '#5E5878', dark: '#B4ABD6' } satisfies Record<ColorScheme, string>,
  tile: 'rgba(255, 255, 255, 0.10)',
  tileOn: '#FFFFFF',
  tileRing: 'rgba(255, 255, 255, 0.80)',
  ghostFill: 'rgba(20, 17, 43, 0.16)',
  ghostEdge: 'rgba(255, 255, 255, 0.60)',
  bar: 'rgba(255, 255, 255, 0.22)',
  barLow: '#FFB547',
  chip: 'rgba(255, 255, 255, 0.18)',
  chipOn: 'rgba(255, 255, 255, 0.34)',
  deadChip: 'rgba(20, 17, 43, 0.35)',
  count: '#FFB547',
  shade: 'rgba(10, 8, 24, 0.88)',
  // The day clock's face and the glow breathing behind it.
  clockFace: 'rgba(20, 17, 43, 0.22)',
  clockGlow: 'rgba(255, 210, 122, 0.42)',
  // A digital digit's unlit segments, and the clock's pill.
  digitOff: 'rgba(255, 255, 255, 0.10)',
  timerPill: 'rgba(20, 17, 43, 0.28)',
  // The role card's caption: clear at its top, dark under the words (.ra-cap).
  capShade: 'linear-gradient(rgba(10, 8, 24, 0), rgba(10, 8, 24, 0.88) 30%, rgba(10, 8, 24, 0.95))',
  label: 'rgba(10, 8, 24, 0.60)',
  team: '#FFD27A',
  shadow: {
    card: '0px 14px 30px rgba(0, 0, 0, 0.25)',
    tile: '0px 8px 18px rgba(0, 0, 0, 0.25)',
    roleCard: '0px 22px 44px rgba(0, 0, 0, 0.45)',
    pop: '0px 14px 30px rgba(0, 0, 0, 0.35)',
    ringDot: '0px 0px 10px rgba(255, 255, 255, 0.9)',
  },
  // The winners' confetti (the file's .conf).
  confetti: ['#FFFFFF', '#FFB547', '#FF9DC0', '#C9BAFF'],
  // Each role's colour (its tag and its end-screen line).
  roles: {
    vampir: '#C51F62',
    doktor: '#1C7843',
    gozcu: '#0F6E8C',
    soytari: '#9A5300',
    koylu: '#5A3AE6',
  } satisfies Record<VampirRole, string>,
  size: {
    bar: 6,
    nextBar: 8,
    button: 56,
    tile: 18,
    tilePad: 6,
    face: 44,
    smallFace: 16,
    card: 24,
    cardFace: 80,
    roleCard: 26,
    roleEdge: 5,
    tag: 30,
    tagIcon: 20,
    clock: 56,
    dayClock: 210,
    dayRing: 10,
    dayRingIn: 6,
    tickGap: 8,
    tickLong: 9,
    tickShort: 5,
    ringDot: 14,
    digit: {
      sm: { width: 13, height: 22, t: 3.4, gap: 3 },
      lg: { width: 30, height: 52, t: 7, gap: 6 },
    },
    timerPill: 38,
    moon: 56,
    sun: 92,
    peek: 36,
    popArt: 72,
    gridGap: 8,
    cols: 4,
    fewCols: 3,
  },
  motion: {
    // The role card turns (the file: .55s, cubic-bezier(.34,1.3,.64,1)).
    flipMs: 550,
    flip: [0.34, 1.3, 0.64, 1] as const,
    // A result card pops in (the file's gIn: .4s, cubic-bezier(.34,1.56,.64,1)).
    popMs: 400,
    pop: [0.34, 1.56, 0.64, 1] as const,
    // The day and the night cross into each other.
    groundMs: 450,
    // The last seconds of a timed phase.
    lowSeconds: 10,
  },
} as const;

// The game's ink (the role cards' comic outline).
const INK = '#14112B';

// The phases' marks over their titles, in the same look: the night's crescent with a star, the
// morning's sun rising, the vote's ballot, the verdict's gavel.
export const MOON_SVG = `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><path d="M40 7a25 25 0 1 0 17 40A21 21 0 0 1 40 7Z" fill="#FFE9BF" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="22" cy="40" r="4" fill="#F0CF8A"/><circle cx="30" cy="51" r="2.6" fill="#F0CF8A"/><circle cx="19" cy="27" r="2.4" fill="#F0CF8A"/><path d="M54 10q0 5 5 5q-5 0-5 5q0-5-5-5q5 0 5-5Z" fill="#fff" stroke="${INK}" stroke-width="2"/></svg>`;

export const SUN_SVG = `<svg viewBox="0 0 100 50" xmlns="http://www.w3.org/2000/svg"><g stroke="${INK}" stroke-width="3" stroke-linecap="round"><path d="M50 4v7M18 15l5 5M82 15l-5 5M5 40h7M88 40h7" /></g><g stroke="#FFD27A" stroke-width="1.6" stroke-linecap="round"><path d="M50 4v7M18 15l5 5M82 15l-5 5M5 40h7M88 40h7"/></g><path d="M18 48a32 32 0 0 1 64 0Z" fill="#FFB547" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/><path d="M28 40a22 22 0 0 1 14-18" fill="none" stroke="#FFE2A8" stroke-width="4" stroke-linecap="round"/></svg>`;

// ---- The cartoon village (the owner's design, 27 Kasım; Vampir Köylü artifact, nine screens) ----
// Thick ink outlines, flat candy fills, a hard ink drop under every sticker; the panels over the
// scene frosted with a blurred copy of it. Sizes on the 390-wide design, scaled by the screen's
// width where they draw the scene.
const CARTOON_INK = '#1E0A2E';
export const VAMPIR_STAGE = {
  ink: CARTOON_INK,
  white: '#FFFFFF',
  cream: '#FFF4E6',
  creamSoft: '#FFE7C2',
  coral: '#FF5C7A',
  pink: '#FF7A9C',
  pinkSoft: '#FF9CC8',
  gold: '#FFD27A',
  mint: '#7CE0A3',
  sky: '#8FD3FF',
  amber: '#FFC24D',
  deep: '#7A2E3A',
  aboutInk: '#4A2A5E',
  mateInk: '#C8213E',
  dotOff: '#5A3A78',
  scrim: 'rgba(18,4,30,0.72)',
  cardGround: '#2A0F3A',
  sheet: '#3B1260',
  handle: '#7A4DA6',
  bat: '#7A3DB8',
  lowNight: '#FF3D5E',
  lowDawn: '#FF6A3D',
  // Per light: the ground under the scene, the panels' tint, the tiles, the words' soft colour.
  light: {
    night: {
      ground: '#2C0B4A',
      fade: ['rgba(30,8,52,0)', 'rgba(30,8,52,0.55)', 'rgba(30,8,52,0.8)', 'rgba(30,8,52,0.9)'],
      panel: 'rgba(44,11,74,0.42)',
      foot: 'rgba(59,18,96,0.62)',
      chip: '#4B1C77',
      tile: '#5A2390',
      tileAlly: '#8A2A6E',
      note: '#D9C3F2',
      soft: '#B79AD8',
      accent: '#FF7A9C',
      btnOff: '#4B2A6B',
      btnOffInk: '#9C84B8',
    },
    dawn: {
      ground: '#43174F',
      fade: ['rgba(48,14,58,0)', 'rgba(48,14,58,0.55)', 'rgba(48,14,58,0.8)', 'rgba(48,14,58,0.9)'],
      panel: 'rgba(67,23,79,0.42)',
      foot: 'rgba(90,35,112,0.62)',
      chip: '#5A2370',
      tile: '#7A2E86',
      tileAlly: '#8A2A6E',
      note: '#F2CDE6',
      soft: '#F2CDE6',
      accent: '#FFD27A',
      btnOff: '#6A3A7A',
      btnOffInk: '#C7A8D6',
    },
  },
  tileDead: '#3A2650',
  dusk: 'rgba(44,11,74,0.55)',
  edge: 'rgba(30,10,46,0.55)',
  // The role colours on the end's cards and the role card's side tag.
  role: {
    vampir: '#FF7A9C',
    doktor: '#7CE0A3',
    gozcu: '#8FD3FF',
    soytari: '#FFC24D',
    koylu: '#FFF4E6',
  },
  burst: {
    vampir: 'rgba(255,61,94,0.75)',
    village: 'rgba(255,214,110,0.7)',
    seer: 'rgba(90,220,255,0.7)',
  },
  confetti: ['#FF5C7A', '#FFD27A', '#7CE0A3', '#8FD3FF', '#C59BFF', '#FF9CC8'],
  size: {
    design: 390,
    outline: 2.5,
    drop: 5,
    dropSmall: 4,
    hud: 44,
    pill: 38,
    side: 18,
    dial: 124,
    panelSide: 8,
    panelRadius: 30,
    panelPad: 16,
    footSide: 16,
    footRadius: 28,
    footPad: 14,
    btn: 52,
    tileTop: 41,
    tileBottom: 18,
    tileGap: 10,
    tileRowGap: 8,
    tileMax: 112,
    face: 36,
    faceBig: 52,
    mini: 20,
    hero: 58,
    card: { width: 270, height: 360, radius: 24 },
    peek: { width: 240, height: 320, radius: 20 },
    fan: { width: 84, height: 112, radius: 12 },
    win: { width: 120, height: 160, radius: 16 },
    // The scene's layers on the 390 design: left, top, width, height.
    orb: { left: 236, top: 74, side: 136, inner: 114 },
    orbSmall: { left: 284, top: 96, side: 80, inner: 66 },
    sun: { left: 226, top: 62, side: 156, inner: 116 },
    hills: { left: -80, top: 80, width: 580, height: 194 },
    town: { left: -85, top: 110, width: 570, height: 190 },
    fog: { top: 232, width: 520, height: 96 },
    fade: 250,
    panelTop: 290,
    blur: 18,
  },
} as const;

const JAKARTA = {
  500: 'PlusJakartaSans_500Medium',
  600: 'PlusJakartaSans_600SemiBold',
  700: 'PlusJakartaSans_700Bold',
  800: 'PlusJakartaSans_800ExtraBold',
} as const;
const vt = (w: keyof typeof JAKARTA, size: number, line: number, em = 0): TextStyle => ({
  fontFamily: JAKARTA[w],
  fontSize: size,
  lineHeight: line,
  letterSpacing: em * size,
});
// The cartoon village's words; a title's hard ink drop under it (the stickers' shadow).
const drop = {
  textShadowColor: CARTOON_INK,
  textShadowOffset: { width: 0, height: 3 },
  textShadowRadius: 0.01,
};
export const VAMPIR_TYPE = {
  hud: vt(800, 14, 18),
  title: { ...vt(800, 22, 28, -0.02), ...drop } as TextStyle,
  titleBig: { ...vt(800, 26, 30, -0.02), ...drop } as TextStyle,
  logo: {
    ...vt(800, 32, 36, -0.025),
    ...drop,
    textShadowOffset: { width: 0, height: 4 },
  } as TextStyle,
  note: vt(600, 13, 18),
  name: vt(800, 11, 13),
  sub: vt(800, 10, 12),
  more: vt(800, 9, 11),
  tag: vt(800, 11, 14),
  role: vt(800, 22, 26, -0.02),
  body: vt(600, 12, 16),
  bodyStrong: vt(800, 12, 16),
  btn: vt(800, 17, 22),
  btnSmall: vt(800, 13, 16),
  dial: { ...vt(800, 28, 32, -0.03), fontVariant: ['tabular-nums'], ...drop } as TextStyle,
  dialSmall: { ...vt(800, 22, 28, -0.03), fontVariant: ['tabular-nums'], ...drop } as TextStyle,
  count: { ...vt(800, 14, 18), fontVariant: ['tabular-nums'] } as TextStyle,
  section: { ...vt(800, 16, 20), ...drop, textShadowOffset: { width: 0, height: 2 } } as TextStyle,
  chip: vt(800, 12, 16),
};
