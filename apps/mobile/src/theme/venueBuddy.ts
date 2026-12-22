import { SPACE } from './spaceScene';

// Mekanın kankisi (deneme özelliği `venue_buddy`; docs/SPEC_V4.md §4.AJ): the capsule standing
// behind Mekan's table card beside the venue's name, and Saklambaç, its cup game, on the space
// scene's table (spaceScene.ts), so the game is the card's own night opened up.

export type CupPlace = { x: number; y: number };

export const VENUE_BUDDY = {
  // Behind the card's top edge at the row's right: `sink` of it under the edge.
  peek: { width: 100, height: 131, sink: 40, statusTop: 5, rowMin: 80 },
  // The card's night, its glow behind the buddy in the middle.
  ground: {
    light: {
      top: SPACE.ground.light.top,
      bottom: SPACE.ground.light.bottom,
      glows: [{ color: 'rgba(190, 182, 255, 0.9)', cx: '50%', cy: '42%', rx: '100%', ry: '62%' }],
    },
    dark: {
      top: SPACE.ground.dark.top,
      bottom: SPACE.ground.dark.bottom,
      glows: [{ color: 'rgba(62, 58, 160, 0.85)', cx: '50%', cy: '42%', rx: '100%', ry: '62%' }],
    },
  },
  title: SPACE.title,
  note: SPACE.note,
  star: SPACE.star.color,
  // The bar's pill with the count.
  pill: 'rgba(255, 255, 255, 0.16)',
  button: { fill: '#FFFFFF', ink: '#2B2568' },
  sleep: { page: '#6B4BFF', pageDark: '#B9A6FF', night: '#D6CBFF' },
  confetti: ['#FFB43D', '#FF4F8B', '#6B4BFF', '#3DDC84', '#FF7A59'],
  // Where the stars stand (% of the screen) and how big.
  stars: Array.from({ length: 26 }, (_, i) => ({
    left: `${(i * 53) % 100}%` as const,
    top: `${(i * 37) % 96}%` as const,
    size: i % 4 ? 2 : 3,
    dim: i % 2 === 1,
  })),
  // The stage, in the units of a phone 390 wide (it scales with the phone). `floor`: the stage's
  // height; the table's top stands on it and its leg goes down behind the button.
  stage: {
    width: 366,
    height: 372,
    maxScale: 1.25,
    tableTop: 172,
    table: { width: 366, height: 226 },
    buddy: { x: 100, y: -38, width: 166, height: 218 },
    cup: { width: 96, height: 112, lift: -104, tilt: -7 },
    // The buddy under a cup, `foot` over the cup's foot.
    hidden: { width: 76, height: 100, foot: 5 },
    // Going by: how far the front cup comes forward and the back one goes away, and their sizes.
    pass: { front: 26, back: -24, grow: 0.07, shrink: 0.08 },
    places: {
      3: {
        scale: 1,
        at: [
          { x: 30, y: 114 },
          { x: 135, y: 142 },
          { x: 240, y: 114 },
        ],
      },
      4: {
        scale: 0.8,
        at: [
          { x: 10, y: 116 },
          { x: 93, y: 142 },
          { x: 177, y: 142 },
          { x: 260, y: 116 },
        ],
      },
    } satisfies Record<number, { scale: number; at: CupPlace[] }>,
  },
  // The game's times (ms).
  ms: {
    wake: 750,
    show: 960,
    cover: 380,
    lift: 340,
    // After the last swap, before a cup can be picked.
    settle: 60,
    found: 1050,
    missed: 650,
    // With reduce motion the cups go by slower (their going by is the game itself).
    calmer: 1.4,
  },
  tableXml: SPACE.table.xml,
  cupXml: `<svg viewBox="0 0 96 112" xmlns="http://www.w3.org/2000/svg">
    <ellipse cx="48" cy="104" rx="42" ry="7" fill="#D98A14"/>
    <path d="M20 12Q21 5 29 5H67Q75 5 76 12L89 98Q89 107 48 107T7 98Z" fill="#FFB43D"/>
    <path d="M62 5H67Q75 5 76 12L89 98Q88 104 68 106Z" fill="#E8961C"/>
    <path d="M16.5 42Q48 50 79.5 42L83.5 70Q48 79 12.5 70Z" fill="#FFF4DC"/>
    <rect x="39" y="49" width="8" height="22" rx="4" fill="#6B4BFF"/>
    <rect x="48" y="49" width="8" height="22" rx="4" fill="#FF4F8B"/>
  </svg>`,
} as const;

export function placesOf(cups: number) {
  return cups > 3 ? VENUE_BUDDY.stage.places[4] : VENUE_BUDDY.stage.places[3];
}
