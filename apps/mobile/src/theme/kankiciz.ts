import type { ColorScheme } from './tokens';

import { risoType } from './riso';

// Kankimi Çiz (docs/decisions/kankimi-ciz.md; the owner's approved draft, 22 Aralık): a yellow
// studio with the kanki on an easel's paper over the page's own ground. Sizes on the 390-wide
// draft; the paper takes the height the screen leaves it.

type Tones = {
  // The studio over the page's ground, and the words on it.
  stage: string;
  stageMuted: string;
  // A round button on the studio.
  card: string;
  bg: string;
  ink: string;
  muted: string;
  // A quiet button, and the tiles.
  soft: string;
  tile: string;
  tileInk: string;
  line: string;
  // The chosen slot's tab.
  on: string;
  onInk: string;
  wood: string;
  // The forbidden words.
  ban: string;
  banInk: string;
};

export const KANKICIZ_COLORS: Record<ColorScheme, Tones> = {
  light: {
    stage: '#FFD43B',
    stageMuted: '#4B3D00',
    card: '#FFFDF5',
    bg: '#FFFFFF',
    ink: '#031B0B',
    muted: '#4A6550',
    soft: '#EEF1EE',
    tile: '#EEF1EE',
    tileInk: '#031B0B',
    line: '#E3E8E4',
    on: '#031B0B',
    onInk: '#FFFFFF',
    wood: '#A8662A',
    ban: '#FFE1EC',
    banInk: '#8F0B3F',
  },
  dark: {
    stage: '#4A3A00',
    stageMuted: '#E9DDB2',
    card: '#211A00',
    bg: '#000000',
    ink: '#EEF3F0',
    muted: '#A3AEA8',
    soft: '#1F1F1F',
    tile: '#5B6472',
    tileInk: '#FFFFFF',
    line: '#2A2A2A',
    on: '#F0F0F0',
    onInk: '#0D0D0D',
    wood: '#8A5A2B',
    ban: '#4A1329',
    banInk: '#FFD0E0',
  },
};

// The same in both schemes: the paper, the clock (red in the last seconds), the round's best card,
// the ready tick.
export const KANKICIZ_FIXED = {
  paper: '#FFFDF5',
  paperShadow: 'rgba(3, 27, 11, 0.14)',
  ink: '#031B0B',
  white: '#FFFFFF',
  clockLow: '#B0124F',
  best: '#FFD43B',
  tick: '#0B783D',
} as const;

const F600 = 'PlusJakartaSans_600SemiBold';
const F700 = 'PlusJakartaSans_700Bold';
const F800 = 'PlusJakartaSans_800ExtraBold';
const F500 = 'PlusJakartaSans_500Medium';

export const KANKICIZ_TYPE = {
  win: risoType(F800, 30, 36, -0.02),
  rank: risoType(F800, 24, 30),
  points: risoType(F800, 20, 26),
  heading: risoType(F700, 20, 26),
  title: risoType(F700, 17, 22),
  clock: risoType(F800, 17, 22),
  strong: risoType(F700, 15, 20),
  row: risoType(F600, 15, 20),
  body: risoType(F500, 15, 20),
  tab: risoType(F700, 13, 18),
  name: risoType(F600, 13, 18),
  small: risoType(F500, 13, 18),
} as const;

export const KANKICIZ_UI = {
  // The page's sides: the studio's 16, the lower part's 20.
  stageSide: 16,
  side: 20,
  barGap: 12,
  round: 40,
  roundIcon: 18,
  clockPadX: 14,
  gap: 12,
  smallGap: 8,
  line: 1,
  // A phone lower than this takes the small sizes (320 × 640 in the draft).
  smallHeight: 720,
  // The studio is never less than this much of the screen.
  stageShare: 0.44,
  easel: {
    width: 300,
    paper: { wide: 264, small: 210 },
    // The legs reach below the paper.
    below: 22,
    top: 12,
    radius: 6,
    turn: '-1.5deg',
    drop: 8,
    clip: { width: 60, height: 12 },
    padTop: 24,
    padBottom: 12,
    legs: 'M70 90L24 300M230 90l46 210',
    rail: 'M20 276h260',
    legWidth: 11,
    railWidth: 12,
    label: { bottom: 26, padY: 6, padX: 12, radius: 16 },
  },
  tab: { height: 44, radius: 22, gap: 4, tick: 11 },
  tile: { wide: 70, small: 50, radius: 16, ring: 3, inner: 6 },
  ban: { height: 32, padX: 12, radius: 16 },
  face: 36,
  faceRow: 32,
  ready: { size: 16, tick: 9, out: 3, ring: 2 },
  // A maker's card at the round's end: three in a row, four with more than three makers.
  made: { radius: 20, padY: 10, padX: 6, wide: 124, small: 92, many: 72, perRow: 3, manyPerRow: 4 },
  podium: {
    max: 118,
    gap: 6,
    radius: 12,
    sink: 4,
    wide: [84, 52, 34],
    small: [52, 34, 24],
    kanki: { wide: 236, small: 122 },
  },
  // Where the parts lie on the standing capsule's drawing (theme/capsuleLook.ts → lookStand).
  view: {
    full: '-3 -14 54 80',
    c: '14 32 12 12',
    e: '8 9 32 23',
    h: '-2 -12 52 37',
    m: '8 17 32 23',
    n: '0 21 48 34',
  },
  ratio: 54 / 80,
} as const;
