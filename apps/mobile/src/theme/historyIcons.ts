// The play history's game icons (the owner's call, 6 Aralık: every game and the chat in one icon
// language): each on its game's own flat ground, a light glow at its top left, one bold white
// symbol in the middle with its shadow in the ground's dark 4 under it (in a 112 box), and a touch
// of its accent. The same in light and dark. Drawn by features/activities/HistoryIcon.tsx.
import type { HistoryConcept } from '@/i18n/tr';

export type HistoryIconLook = {
  ground: string;
  dark: string;
  light: string;
  // The symbol's own colours, where it has any.
  accent: readonly string[];
};

export const HISTORY_ICON_INK = '#FFFFFF';
// The bomb's body and the drawing's dark ink.
export const HISTORY_ICON_NIGHT = '#14112B';
// How much of the glow shows, and the symbol's shadow under it (in the 112 box).
export const HISTORY_ICON_BOX = { side: 112, glow: 0.55, shadow: 4 } as const;

export const HISTORY_ICONS: Record<HistoryConcept, HistoryIconLook> = {
  vampir: { ground: '#5B3BA8', dark: '#3F2780', light: '#7454C4', accent: ['#FF4F6B'] },
  kibrit: { ground: '#E8455A', dark: '#B92D42', light: '#F2687A', accent: ['#FF8A3D', '#FFD23F'] },
  tabu: { ground: '#FF8A3D', dark: '#D9671F', light: '#FFA764', accent: ['#FF8A3D'] },
  signum: {
    ground: '#1E2650',
    dark: '#121733',
    light: '#2D3870',
    accent: ['#FF4F8B', '#2EE6D0', '#FFD23F'],
  },
  sahtekar: { ground: '#3A3340', dark: '#221E26', light: '#4E4656', accent: ['#E8455A'] },
  sprengja: { ground: '#F5B400', dark: '#C98F00', light: '#FFCB3D', accent: ['#FF4F3D'] },
  kaupholl: { ground: '#0E4A36', dark: '#072C20', light: '#18624A', accent: ['#E8C25A'] },
  kankiciz: {
    ground: '#F2B53A',
    dark: '#C08A17',
    light: '#FFD06A',
    accent: ['#A8662A', '#8C6CFF'],
  },
  chat: { ground: '#1FB59A', dark: '#14876F', light: '#3FCCB2', accent: ['#FFE7A3'] },
  ibre: { ground: '#4152D8', dark: '#2C3AAE', light: '#5A6AE8', accent: ['#FF5C93', '#FFD23F'] },
  harf: { ground: '#E39A1B', dark: '#B67709', light: '#F2B53A', accent: [] },
  sarki: { ground: '#F0467F', dark: '#C42B60', light: '#FF6A98', accent: [] },
  sohbet: { ground: '#7B5CFF', dark: '#5A3DDB', light: '#957DFF', accent: ['#B9A6FF'] },
};
