// The sign-up steps' full scenes (kayıt tuvali, KayitProto; the owner's approval, 1 Aralık): each step
// is one scene drawn edge to edge in a 390 × 844 board, and what the step asks for lies on a thing in
// it (the doorman's paper, the buddy's phone, the lock screen, the name card, the calendar, the
// tickets, the shutter). The drawings are generated (signupScenes.generated.ts); this file holds
// where the step's own part stands in the board and the dark scheme's ground. Pure data.

import type { SignupLayer, SignupSceneKey } from './signupScenes.generated';

export const SCENE_BOARD = { width: 390, height: 844 } as const;

// What the step's part lies on: the scene's ground (every step but the code), or a phone (its frame
// drawn on the scene, the step's fields and button on its screen: the code's lock screen).
export type SceneHolder = 'device' | 'ground';

export type SceneLayout = {
  // Where the step's part starts, in the board: under the scene's floor strip (for `device`, the
  // frame's top).
  at: number;
  holder: SceneHolder;
  // `device`: the frame's sides in the board.
  device?: { left: number; right: number };
  // The title stays under the top row, over the scene; the part starts at `at` (Doğum, Fotoğraf).
  titleOnScene?: boolean;
  // The title's width in the board, where the scene's things stand beside it (Fotoğraf's booth).
  titleWidth?: number;
};

export const SCENE_LAYOUT = {
  consents: { at: 520, holder: 'ground' },
  phone: { at: 410, holder: 'ground' },
  code: { at: 100, holder: 'device', device: { left: 34, right: 34 } },
  name: { at: 520, holder: 'ground' },
  birth: { at: 436, holder: 'ground', titleOnScene: true },
  gender: { at: 476, holder: 'ground' },
  photo: { at: 520, holder: 'ground', titleOnScene: true, titleWidth: 180 },
  under: { at: 520, holder: 'ground' },
} as const satisfies Record<string, SceneLayout>;

export type SceneStep = keyof typeof SCENE_LAYOUT;

// The phone's frame (KayitProto: 10 round the screen, 40 round; the screen 30 round, its content 14
// in, under the notch 42).
export const SCENE_DEVICE = { frame: 10, radius: 40, screenRadius: 30, pad: 14, notchTop: 42 };

// The scene is cut under the top row, its top corners round (the owner's report: no picture behind
// the step bar).
export const SCENE_CUT = { gap: 4, radius: 28 } as const;

// The phone: the ink frame and the app's ground on its screen (in the dark a raised frame and the
// black ground), a notch at its top.
export const SCENE_PHONE = {
  frame: '#031B0B',
  frameDark: '#2A332F',
  screen: '#FFFFFF',
  screenDark: '#000000',
  shadow: '0px 20px 50px rgba(3, 27, 11, 0.30)',
  notch: { top: 8, w: 76, h: 20 },
} as const;

export const SCENE_FONT = 'PlusJakartaSans_800ExtraBold';

// A scene's own words (the name on the sign, the age on the cake), drawn at the scene's size.
export function sceneType(size: number, line = 1.15) {
  return { fontFamily: SCENE_FONT, fontSize: size, lineHeight: size * line };
}

// KayitProto Ad: the neon sign's dark face (34 to 356 across, 150 to 246 down); the name's size
// falls with its length, between 24 and 64, in the logo's pink glow.
export const SCENE_NEON = {
  left: 34,
  right: 34,
  top: 150,
  height: 96,
  min: 24,
  max: 64,
  room: 300,
  ink: '#FFFFFF',
  glow: '#FF4F8B',
  glowRadius: 14,
} as const;

// KayitProto Doğum: the cake's top (88 to 232 across, 178 to 254 down), the candles' digits 44 high,
// their flames 12 × 17.
export const SCENE_CAKE = {
  left: 88,
  width: 144,
  top: 178,
  height: 76,
  gap: 8,
  digit: 44,
  digitLine: 46,
  flame: { w: 12, h: 17, top: 6, bottom: 8, colour: '#FF8A1F' },
  outline: '#FFFFFF',
  colours: ['#7B5CFF', '#0E8745', '#5CB8FF'],
} as const;

// KayitProto Fotoğraf: the camera's line at the foot: the shutter 78 round in a 5 ink ring (in the
// dark a white one), its words under it; once there is a photo the shutter is the green "Bitir".
export const SCENE_SHUTTER = {
  size: 78,
  ring: 5,
  inner: 5,
  check: 30,
  labelGap: 8,
  light: { ring: '#031B0B', face: '#FFFFFF', core: '#031B0B' },
  dark: { ring: '#EEF3F0', face: '#000000', core: '#EEF3F0' },
  done: '#0E8745',
  onDone: '#FFFFFF',
  shadow: '0px 8px 18px rgba(3, 27, 11, 0.22)',
  doneShadow: '0px 12px 26px rgba(14, 135, 69, 0.34)',
} as const;

// The board's grounds: the light ones to the app's ground, and to the dark scheme's (the figures
// keep their colours).
const LIGHT: Record<string, string> = { '#EEF5EF': '#FFFFFF' };
const DARK: Record<string, string> = {
  '#EEF5EF': '#000000',
  '#F6FAF7': '#0E1210',
  '#E6F0E8': '#161B19',
  '#E1EEE5': '#141917',
  '#EAF4ED': '#181E1B',
  '#EADFC9': '#26221C',
  '#D9C9AA': '#38322A',
  '#D3EEDF': '#1C2823',
  '#F2FAF5': '#0C110F',
  '#E4F4EA': '#101814',
  '#E8DCCB': '#2A2520',
};

// The phone scene's city and lawn, which no other scene draws, in the dark scheme (the other
// scenes' grounds are in DARK; the figures keep their colours).
const PHONE_DARK: Record<string, string> = {
  '#A9DCB8': '#14231A',
  '#86CB9C': '#1B3326',
  '#CDEFD9': '#1A2A21',
  '#B9E2C7': '#203A2B',
  '#DDEBE1': '#1D2823',
};
const DARK_PHONE: Record<string, string> = { ...DARK, ...PHONE_DARK };

// `scene`: the generated key (phone0 … phone3 take the city's own colours too).
export function sceneColours(xml: string, scheme: 'light' | 'dark', scene?: string): string {
  const map = scheme === 'dark' ? (scene?.startsWith('phone') ? DARK_PHONE : DARK) : LIGHT;
  return xml.replace(/#[0-9A-Fa-f]{6}\b/g, (hex) => map[hex.toUpperCase()] ?? hex);
}

// The canvas's loops (KayitProto's keyframes) as keyframes: the times (0 … 1), and each channel's
// value at them, in board units and degrees; the first value is where a part rests with reduce
// motion (the first and last are the same: the loop starts again where it ended).
export type SceneFrames = {
  times: readonly number[];
  y?: readonly number[];
  rotate?: readonly number[];
  scale?: readonly number[];
  opacity?: readonly number[];
};

export const SIGNUP_FRAMES: Record<SignupLayer['kind'], SceneFrames> = {
  bob: { times: [0, 0.5, 1], y: [0, -4, 0] },
  sigh: { times: [0, 0.5, 1], y: [0, 4, 0] },
  balloon: { times: [0, 0.25, 0.5, 0.75, 1], y: [0, -6, -12, -6, 0], rotate: [0, 2, 0, -2, 0] },
  bulb: { times: [0, 0.5, 1], opacity: [1, 0.45, 1] },
  swing: { times: [0, 0.25, 0.5, 0.75, 1], rotate: [0, 2, 0, -2, 0] },
  steam: { times: [0, 0.5, 1], y: [0, -5, 0], opacity: [0.8, 0.2, 0.8] },
  neon: {
    times: [0, 0.18, 0.2, 0.22, 0.62, 0.63, 0.64, 1],
    opacity: [1, 1, 0.35, 1, 1, 0.35, 1, 1],
  },
  pulse: { times: [0, 0.5, 1], scale: [1, 1.08, 1] },
  twinkle: { times: [0, 0.5, 1], opacity: [1, 0.35, 1], scale: [1, 0.6, 1] },
};

export type { SignupLayer, SignupSceneKey };
