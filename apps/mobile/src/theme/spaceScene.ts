import type { SceneGlow } from './sceneGradient';

// "Henüz masan yok" as a scene in space (the owner's pick, 2 Aralık, E · Uzay; tuval → MasaKurKart2):
// an astronaut capsule floating near a sun, tethered to a table floating too, its tea glass
// drifting off and back; a three-eyed capsule with Saturn on its head waving from behind the
// table; stars twinkling. The words and "Masa kur" at the left as before (VENUE.none.hero), white
// on the night in both schemes.
//
// The scene's parts stand in a box `box.width` wide at the card's right, as tall as the card;
// `left` and `bottom` are from that box's left and floor. Heights of capsules are their figure's
// (Buddy: the figure's box, with room over the head for a hat).

type Ground = { top: string; bottom: string; glows: readonly SceneGlow[] };

export const SPACE = {
  // The card is taller than the crew's (196): the astronaut floats over the table. 214 (the
  // owner's call, 6 Aralık; was 250): the astronaut a little smaller and lower, the tether with it.
  height: 214,
  box: { width: 210 },
  ground: {
    light: {
      top: '#5E54C8',
      bottom: '#2B2568',
      glows: [{ color: 'rgba(190, 182, 255, 0.95)', cx: '72%', cy: '28%', rx: '70%', ry: '70%' }],
    },
    dark: {
      top: '#1A1748',
      bottom: '#0E0B22',
      glows: [{ color: 'rgba(62, 58, 160, 0.85)', cx: '72%', cy: '28%', rx: '70%', ry: '70%' }],
    },
  } satisfies Record<'light' | 'dark', Ground>,
  title: '#FFFFFF',
  note: 'rgba(255, 255, 255, 0.82)',
  // The sun peeking in at the top right corner.
  sun: {
    size: 96,
    right: -30,
    top: -30,
    fill: 'radial-gradient(ellipse 70% 70% at 35% 35%, #FFB08F 0%, #E0603F 100%)',
    glow: '0px 0px 34px rgba(255, 140, 100, 0.4)',
  },
  // Stars over the whole card: where (in % of the card), how big, and whether it is bright when
  // the others are dim (`late`).
  star: { color: '#FFFFFF', dim: 0.35 },
  stars: Array.from({ length: 18 }, (_, i) => ({
    left: `${(((i * 53) % 340) / 350) * 100}%` as const,
    top: `${(((i * 29) % 250) / 250) * 100}%` as const,
    size: i % 4 ? 2 : 3,
    late: i % 2 === 1,
  })),
  astronaut: { look: 'c:krem e:koyu h:astronot n:gezegen', height: 112, left: 66, bottom: 98 },
  saturn: { look: 'c:nane e:ucgoz h:saturn m:gulumse', height: 160, left: 76, bottom: -40 },
  // The line from the astronaut's waist to the table, dashed.
  tether: {
    path: 'M110 90 Q 104 114 128 136',
    color: 'rgba(255, 255, 255, 0.6)',
    width: 1.5,
    dash: [3, 3],
  },
  table: {
    left: 64,
    bottom: 18,
    width: 128,
    height: 79,
    xml: `<svg viewBox="0 0 120 74" xmlns="http://www.w3.org/2000/svg">
      <rect x="55" y="24" width="10" height="44" rx="2" fill="#6B4BFF"/>
      <path d="M40 70q20-8 40 0z" fill="#6B4BFF"/>
      <path d="M3 16v7a57 12.5 0 0 0 114 0v-7z" fill="#8C6CFF"/>
      <ellipse cx="60" cy="16" rx="57" ry="12.5" fill="#B9A6FF"/>
      <ellipse cx="44" cy="12" rx="22" ry="3" fill="#FFFFFF" opacity="0.12"/>
    </svg>`,
  },
  // A tulip tea glass on its saucer.
  tea: {
    left: 112,
    bottom: 84,
    width: 18,
    height: 26,
    xml: `<svg viewBox="0 0 16 24" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="8" cy="22" rx="8" ry="2.2" fill="#D9372F"/>
      <path d="M3.2 2h9.6q-.6 5-2.4 8 2.6 4 1.6 10.4H4q-1-6.4 1.6-10.4-1.8-3-2.4-8z" fill="#FFFFFF" opacity="0.55"/>
      <path d="M4.4 7h7.2q-.5 2-1.6 3.4 2.2 3.6 1.4 9.4H4.6q-.8-5.8 1.4-9.4-1.1-1.4-1.6-3.4z" fill="#B5361C"/>
      <path d="M5.2 8h1.6q-.6 6 0 11H5.4q-.8-5.4-.2-11z" fill="#FFFFFF" opacity="0.35"/>
    </svg>`,
  },
  // The motions, each a loop (and back): the astronaut drifts and turns, the table bobs and its
  // glass drifts away and back, Saturn's capsule waves now and then, the stars twinkle.
  motion: {
    floatMs: 3000,
    float: { x: 8, y: -12, turnFrom: -10, turnTo: 8 },
    tableMs: 2500,
    tableRise: -8,
    glass: { x: 14, y: -22, turn: 40 },
    waveMs: 2400,
    // Still for 60 % of the wave's time, then a tilt back and forth.
    wave: { at: [0, 0.6, 0.7, 0.8, 0.9, 1], deg: [0, 0, -8, 6, -4, 0] },
    twinkleMs: 1800,
  },
} as const;
