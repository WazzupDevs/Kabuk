import type { CapsuleKind } from '@shared/timeCapsule.ts';

// Zaman kapsülü (the owner's approved draft, 22 Aralık; docs/SPEC_V4.md §4.AK): the night the card
// and the sealed capsule stand on, the same in both schemes, the warm paper the words are on, and
// the capsule itself: the app's own capsule silhouette with a rolled paper behind its glass, a brass
// band and a clock for its seal.
const NIGHT = { top: '#241A52', middle: '#4B2A72', bottom: '#8C3F7C' } as const;

export const TIME_CAPSULE_LOOK = {
  card: {
    ground: `linear-gradient(160deg, ${NIGHT.top}, ${NIGHT.middle} 62%, ${NIGHT.bottom})`,
    radius: 24,
    top: 16,
    pad: 14,
    gap: 12,
    art: 108,
    artTurn: '-9deg',
    noteTop: 4,
    buttonsTop: 12,
    buttonsGap: 8,
  },
  page: {
    ground: `linear-gradient(180deg, #17103A, #38205F 58%, ${NIGHT.bottom})`,
    art: 230,
    openArt: 120,
    gap: 8,
    artGap: 18,
  },
  ink: '#FFFFFF',
  note: '#E6DCF5',
  // The two buttons on the night: the white one and the clear one.
  bright: { fill: '#FFFFFF', ink: '#1A1433' },
  clear: { fill: 'rgba(255, 255, 255, 0.18)', ink: '#FFFFFF' },
  paper: {
    fill: '#FFF6E2',
    ink: '#2B2110',
    note: '#6D5A33',
    radius: 20,
    pad: 18,
    gap: 12,
    shadow: '0px 18px 40px rgba(0, 0, 0, 0.28)',
  },
  kinds: {
    confession: { bg: '#FFE1EB', fg: '#A30F48' },
    question: { bg: '#CDEFD9', fg: '#0F5C31' },
    prediction: { bg: '#FFE6C7', fg: '#7A4300' },
  } satisfies Record<CapsuleKind, { bg: string; fg: string }>,
  // The three kinds side by side in "Kapsül bırak"; the chosen one in a ring of the ink.
  pick: { radius: 20, padY: 12, padX: 4, gap: 6, art: 74, ring: 2, ringOff: 'transparent' },
  // An answer, and one of the person's own capsules.
  answer: { radius: 20, padX: 14, padY: 10, gap: 2, between: 8, more: 28, moreIcon: 18 },
  own: { art: 66, artBox: 44, gap: 14, padY: 14, tagTop: 6 },
  star: '#FFFFFF',
  // The sealed capsule floats: up and down by this much.
  float: { ms: 5200, y: -8 },
} as const;

// Stars over the whole ground: where (in % of it), how big and how bright.
export const CAPSULE_STARS = Array.from({ length: 40 }, (_, i) => ({
  left: `${(i * 61) % 100}%` as const,
  top: `${(i * 37 + (i % 7) * 5) % 100}%` as const,
  size: i % 5 ? 2 : 3,
  opacity: 0.3 + ((i * 13) % 6) / 10,
}));

const GLASS = '#E9E4FF';
const PAPER = '#FFF6E2';
const BAND = '#FFD98A';
const LINES = '#C9B48A';
const SHELL: Record<CapsuleKind, readonly [string, string]> = {
  confession: ['#FF4F8B', '#C2185B'],
  question: ['#1FB58F', '#0E8745'],
  prediction: ['#FFB547', '#E08E00'],
};

type Art = { xml: string; ratio: number };
const box = (y: number, h: number, body: string): Art => ({
  xml: `<svg viewBox="0 ${y} 60 ${h}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`,
  ratio: 60 / h,
});

function shell([from, to]: readonly [string, string], top: number, bodyTop: number): string {
  return `<defs><linearGradient id="s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient><clipPath id="c"><rect x="8" y="${top}" width="44" height="80" rx="22"/></clipPath></defs><g clip-path="url(#c)">BODY<rect x="8" y="${bodyTop}" width="44" height="50" fill="url(#s)"/><path d="M15 ${bodyTop + 12}v10" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="3.4" stroke-linecap="round" fill="none"/></g><rect x="6" y="${bodyTop - 3}" width="48" height="8" rx="4" fill="${BAND}"/>`;
}

function sealed(kind: CapsuleKind): Art {
  const [from, to] = SHELL[kind];
  const inside = `<rect x="8" y="4" width="44" height="44" fill="${GLASS}" opacity="0.9"/><g transform="rotate(12 30 30)"><rect x="22" y="14" width="16" height="36" rx="3" fill="${PAPER}"/><rect x="21" y="27" width="18" height="5" rx="2" fill="${from}"/></g><path d="M15 26a15 15 0 0 1 9-14" stroke="#FFFFFF" stroke-width="3.4" fill="none" stroke-linecap="round"/>`;
  const seal = `<circle cx="30" cy="45" r="8.5" fill="#FFFFFF"/><circle cx="30" cy="45" r="6.2" fill="${to}"/><path d="M30 41.6v3.6l2.4 1.6" stroke="#FFFFFF" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  return box(0, 88, shell(SHELL[kind], 4, 44).replace('BODY', inside) + seal);
}

function opened(kind: CapsuleKind): Art {
  const lid = `<g transform="translate(-4 -12) rotate(-16 18 32)"><path d="M10 34V26a20 20 0 0 1 40 0v8z" fill="${GLASS}" opacity="0.92"/><path d="M17 27a13 13 0 0 1 8-11" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="8" y="32" width="44" height="6" rx="3" fill="${BAND}"/></g>`;
  const paper = `<rect x="19" y="26" width="22" height="34" rx="3" fill="${PAPER}"/><path d="M23 34h14M23 40h10" stroke="${LINES}" stroke-width="2" stroke-linecap="round" fill="none"/>`;
  return box(-14, 114, lid + paper + shell(SHELL[kind], 16, 54).replace('BODY', ''));
}

export const CAPSULE_ART: Record<CapsuleKind, { sealed: Art; opened: Art }> = {
  confession: { sealed: sealed('confession'), opened: opened('confession') },
  question: { sealed: sealed('question'), opened: opened('question') },
  prediction: { sealed: sealed('prediction'), opened: opened('prediction') },
};
