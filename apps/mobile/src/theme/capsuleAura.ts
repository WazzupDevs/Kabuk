// Kapsülünü süsle's ground (motion/AuraBackdrop.tsx), value for value from the approved
// board (tuval "Kapsül süsle çekmece", A3 İridesan hale, koyu and açık; the owner's call, 26 Kasım).
// The clouds' places are the board's (390 wide), their radius the board's blurred box's half.

export type AuraLook = 'light' | 'dark';

type Blob = { x: number; y: number; r: number; color: string };

export const AURA_BACKDROP: Record<
  AuraLook,
  {
    base: readonly string[];
    blobs: readonly Blob[];
    iris: readonly string[];
    irisOpacity: number;
    glow: readonly string[];
    shimmer: readonly string[];
    shimmerOpacity: number;
    ripple: string;
    mote: string;
    moteGlow: string;
    grain: number;
    vignette: readonly string[];
    // The capsule's ring.
    ring: string;
  }
> = {
  dark: {
    base: ['#1A1040', '#0B0820', '#050807'],
    blobs: [
      { x: 80, y: 100, r: 190, color: '#7B3CFF' },
      { x: 330, y: 160, r: 180, color: '#FF3D8E' },
      { x: 200, y: 380, r: 200, color: '#16C7A6' },
      { x: 340, y: 410, r: 130, color: '#FFB547' },
    ],
    iris: ['#FF4F8B', '#FFB547', '#22E3A0', '#3FB8FF', '#7B5CFF', '#FF4F8B'],
    irisOpacity: 0.55,
    glow: [
      'rgba(255,255,255,0.55)',
      'rgba(190,160,255,0.45)',
      'rgba(123,92,255,0.25)',
      'rgba(123,92,255,0)',
    ],
    shimmer: ['#FF8FD0', '#FFE08A', '#8CFFD9', '#8FC8FF', '#C9A6FF', '#FF8FD0'],
    shimmerOpacity: 0.9,
    ripple: 'rgba(220,200,255,0.7)',
    mote: '#FFFFFF',
    moteGlow: 'rgba(220,200,255,0.9)',
    grain: 0.22,
    vignette: ['rgba(0,0,0,0)', 'rgba(5,8,7,0.65)'],
    ring: 'rgba(255,255,255,0.85)',
  },
  light: {
    base: ['#FFFFFF', '#F6F1FF', '#EEF4F1'],
    blobs: [
      { x: 80, y: 100, r: 190, color: '#C7B2FF' },
      { x: 330, y: 160, r: 180, color: '#FFB8D6' },
      { x: 200, y: 380, r: 200, color: '#A8F0DA' },
      { x: 340, y: 410, r: 130, color: '#FFE0A3' },
    ],
    iris: ['#FFB3DD', '#FFE7A8', '#B5FFE6', '#B8DEFF', '#DCC8FF', '#FFB3DD'],
    irisOpacity: 0.9,
    glow: [
      'rgba(255,255,255,1)',
      'rgba(255,255,255,0.85)',
      'rgba(210,190,255,0.5)',
      'rgba(210,190,255,0)',
    ],
    shimmer: ['#FFB3DD', '#FFE7A8', '#B5FFE6', '#B8DEFF', '#DCC8FF', '#FFB3DD'],
    shimmerOpacity: 1,
    ripple: 'rgba(150,110,255,0.55)',
    mote: '#FFFFFF',
    moteGlow: 'rgba(160,120,255,0.8)',
    grain: 0.16,
    vignette: ['rgba(255,255,255,0)', 'rgba(230,222,255,0.55)'],
    ring: '#FFFFFF',
  },
};
