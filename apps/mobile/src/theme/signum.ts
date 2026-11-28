import type { TextStyle } from 'react-native';

// Signum's stormy harbour (the owner's design, 28 Kasım; the Signum artifact's nine screens): a
// stormy night sea with two lighthouses, Mor's and Pembe's, the turn's one lit and sweeping its
// light; thick ink outlines, flat candy fills, a hard ink drop under every sticker; slate panels
// over the scene. Sizes on the 390-wide design, scaled by the screen's width where they draw the
// scene. The teams keep their colours (the names say them), the scene is the storm's.

const INK = '#0A1220';

export const SIGNUM_STAGE = {
  ink: INK,
  white: '#FFFFFF',
  cream: '#FFF1DA',
  gold: '#FFD27A',
  mint: '#7CE0A3',
  red: '#FF5C7A',
  mor: '#9A6BFF',
  morSoft: '#CDB6FF',
  morDeep: '#6E45C9',
  morCard: 'rgba(90, 50, 170, 0.62)',
  pembe: '#FF6FAE',
  pembeSoft: '#FFC3DE',
  pembeDeep: '#C9407E',
  pembeCard: 'rgba(140, 40, 110, 0.55)',
  // The night under the scene and the panels over it.
  ground: '#0C1626',
  fade: [
    'rgba(12, 22, 38, 0)',
    'rgba(12, 22, 38, 0.62)',
    'rgba(12, 22, 38, 0.88)',
    'rgba(12, 22, 38, 0.95)',
  ],
  sticker: '#1E2F4D',
  panel: 'rgba(30, 47, 77, 0.62)',
  foot: 'rgba(18, 30, 52, 0.72)',
  sheet: '#16243C',
  btnOff: '#2B4166',
  btnOffInk: '#6F82A3',
  note: '#A9B8CF',
  soft: '#D6E0EE',
  pipOff: '#1A2A44',
  status: '#2E4670',
  keyGround: '#0E1A2E',
  beam: '#FFD678',
  rain: 'rgba(200, 215, 240, 0.5)',
  flash: '#E8EEFF',
  storm: 'rgba(5, 10, 20, 0.45)',
  scrim: 'rgba(5, 10, 20, 0.62)',
  noteGround: 'rgba(10, 18, 32, 0.72)',
  confetti: ['#9A6BFF', '#D6BEFF', '#FFD27A', '#FFF1DA', '#FF6FAE'],
  // A tile by what shows: closed (everyone), the captain's closed tile by kind, an opened one.
  tile: {
    closed: { fill: '#FFF1DA', ink: INK },
    pointed: { fill: '#D9C6FF', ink: INK },
    shut: {
      a: { fill: '#CDB6FF', ink: INK },
      b: { fill: '#FFC3DE', ink: INK },
      n: { fill: '#F3E6C8', ink: '#4A3D24' },
      x: { fill: '#2A2236', ink: '#FFF1DA' },
    },
    open: {
      a: { fill: '#9A6BFF', ink: '#FFFFFF' },
      b: { fill: '#FF6FAE', ink: INK },
      n: { fill: '#D9C7A0', ink: '#5E4E30' },
      x: { fill: '#1A1424', ink: '#FFF1DA' },
    },
    // A captain's own opened tile, darker and struck through.
    gone: {
      a: { fill: '#6E45C9', ink: '#E6DAFF' },
      b: { fill: '#C9407E', ink: '#FFE0EE' },
      n: { fill: '#B4A27C', ink: '#4A3D24' },
      x: { fill: '#1A1424', ink: '#FFF1DA' },
    },
  },
  size: {
    design: 390,
    outline: 2.5,
    drop: 4,
    hud: 44,
    pill: 38,
    dial: 112,
    side: 14,
    gap: 6,
    rowGap: 8,
    tileRadius: 14,
    face: 20,
    rowFace: 26,
    sheetFace: 30,
    winFace: 24,
    faceOverlap: 6,
    maxPointers: 3,
    clue: 66,
    clueFace: 40,
    btn: 52,
    btnSmall: 36,
    chip: 28,
    footPad: 14,
    footRadius: 28,
    panelRadius: 24,
    card: { width: 212, height: 300, radius: 22 },
    win: { width: 150, height: 213 },
    black: { width: 200, height: 284 },
    // The scene, design px.
    sky: { width: 390, height: 891 },
    lighthouseA: { x: 132, y: 118, width: 101, height: 150, lamp: { x: 50, y: 39 } },
    lighthouseB: { x: 268, y: 126, width: 96, height: 142, lamp: { x: 48, y: 53 } },
    boat: { x: 216, y: 214, width: 46, height: 54 },
    waves: { y: 240, width: 600, height: 96 },
    clouds: { width: 640, height: 136 },
    beam: { length: 320, height: 76 },
    fadeTop: 262,
    scoreTop: 264,
    panelTop: 304,
  },
  motion: {
    lowSeconds: 10,
  },
} as const;

const JAKARTA = {
  600: 'PlusJakartaSans_600SemiBold',
  700: 'PlusJakartaSans_700Bold',
  800: 'PlusJakartaSans_800ExtraBold',
} as const;
const st = (w: keyof typeof JAKARTA, size: number, line: number, em = 0): TextStyle => ({
  fontFamily: JAKARTA[w],
  fontSize: size,
  lineHeight: line,
  letterSpacing: em * size,
});
const drop = {
  textShadowColor: INK,
  textShadowOffset: { width: 0, height: 3 },
  textShadowRadius: 0.01,
};
export const SIGNUM_TYPE = {
  hud: st(800, 14, 18),
  title: { ...st(800, 24, 30, -0.02), ...drop } as TextStyle,
  titleBig: { ...st(800, 30, 36, -0.02), ...drop } as TextStyle,
  note: st(600, 13, 18),
  small: st(600, 12, 16),
  // A tile's word: 800 12, as written (the list is measured to SIGNUM.tileTextPx at 320 dp).
  tile: st(800, 12, 14, 0.02),
  tileSmall: st(800, 10, 12),
  clue: { ...st(800, 24, 30, 0.02), ...drop } as TextStyle,
  clueNumber: { ...st(800, 15, 18), fontVariant: ['tabular-nums'] } as TextStyle,
  eyebrow: st(700, 11, 14),
  name: st(700, 12, 16),
  nameStrong: st(800, 13, 16),
  tag: st(800, 10, 12),
  role: { ...st(800, 22, 28), ...drop } as TextStyle,
  status: st(800, 14, 18),
  btn: st(800, 16, 20),
  btnSmall: st(800, 13, 16),
  chip: st(800, 12, 16),
  section: st(800, 14, 18),
  dial: { ...st(800, 26, 30, -0.03), fontVariant: ['tabular-nums'], ...drop } as TextStyle,
  dialSmall: { ...st(800, 21, 26, -0.02), fontVariant: ['tabular-nums'], ...drop } as TextStyle,
  field: st(800, 18, 22, 0.02),
  ribbon: st(800, 19, 24),
};

// The board's width on this screen: the design's 362, never wider; a tile's width follows.
export const SIGNUM_BOARD_WIDTH = 362;
export function signumBoard(screenWidth: number, side: number) {
  const width = Math.min(SIGNUM_BOARD_WIDTH, screenWidth - side * 2);
  const tile = (width - SIGNUM_STAGE.size.gap * 4) / 5;
  return { width, tile };
}

export type SignumKindKey = 'a' | 'b' | 'n' | 'x';
export type TileLook =
  | { kind: 'closed' }
  | { kind: 'captain'; key: SignumKindKey }
  | { kind: 'open'; key: SignumKindKey };

// `open` is the tile's open kind (the open state's), `key` the captain's map or, once the game is
// over, the open key; anyone else has none (rule 3).
export function tileLook(
  open: SignumKindKey | null,
  key: readonly SignumKindKey[] | null,
  index: number,
): TileLook {
  if (open) return { kind: 'open', key: open };
  const known = key?.[index];
  return known ? { kind: 'captain', key: known } : { kind: 'closed' };
}
