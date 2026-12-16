// Kapsülünü süsle's ground (tuval "Kapsül süsle çekmece", M1 Gardırop içi; the owner's call, 11
// Aralık, in place of Y3): the inside of an open wardrobe, the capsule standing on its floor. One
// still picture for a theme: the back wall, the sides, the ceiling and the floor narrowing away,
// a shelf with its things, a rail of clothes that throw their shadows on the back wall, shoes and
// a basket on the floor, the doors open towards us. Drawn WARDROBE.width wide; the capsule's feet
// stand at WARDROBE.feet.

export type WardrobeLook = 'light' | 'dark';

export const WARDROBE = { width: 390, height: 500, feetX: 195, feetY: 404 } as const;

type Pair = readonly [string, string];
type Palette = {
  room: string;
  roomFloor: string;
  skirt: string;
  carc: string;
  carcHi: string;
  carcLo: string;
  back: Pair;
  side: Pair;
  ceil: Pair;
  floor: Pair;
  line: string;
  glow: string;
  glowOp: number;
  shelf: string;
  shelfUnder: string;
  metal: string;
  metalD: string;
  door: Pair;
  doorIn: string;
  doorEdge: string;
  knob: string;
  clothes: readonly Pair[];
  box: readonly [string, string, string];
  hat: readonly [string, string, string];
  shoe: Pair;
  basket: Pair;
  shade: string;
};

const WHITE = '#FFFFFF';

const PALETTE: Record<WardrobeLook, Palette> = {
  light: {
    room: '#F1EBFF',
    roomFloor: '#DCD0F7',
    skirt: WHITE,
    carc: '#B7A3EC',
    carcHi: '#CFC0F5',
    carcLo: '#9C86DE',
    back: ['#6B55B8', '#8B76D2'],
    side: ['#A28EE2', '#735DC0'],
    ceil: ['#8C77D4', '#5F4AAB'],
    floor: ['#7964C4', '#9F8BDF'],
    line: '#4E3A9A',
    glow: '#FFF4D6',
    glowOp: 0.55,
    shelf: '#C9BAF4',
    shelfUnder: '#5A459F',
    metal: '#F3EEFF',
    metalD: '#4E3A9A',
    door: ['#D6C9F8', '#B19DE9'],
    doorIn: '#E3D9FB',
    doorEdge: '#8F79D6',
    knob: '#FFD766',
    clothes: [
      ['#FF8FB1', '#E96C95'],
      ['#7ED6B8', '#52B695'],
      ['#FFC861', '#E8A534'],
      ['#B79CFF', '#9478EE'],
      ['#FF9E7A', '#E87B55'],
      ['#7CC4FF', '#4FA3E8'],
    ],
    box: ['#FF8FB1', '#E96C95', WHITE],
    hat: ['#FFC861', '#E8A534', '#FF8FB1'],
    shoe: ['#FF8FB1', WHITE],
    basket: ['#F2D9A6', '#D9B877'],
    shade: '#1B0F4A',
  },
  dark: {
    room: '#0B0820',
    roomFloor: '#120D2E',
    skirt: '#1D1646',
    carc: '#3B2D84',
    carcHi: '#4C3CA0',
    carcLo: '#2A2064',
    back: ['#0E0A26', '#1C1548'],
    side: ['#2E2370', '#130E33'],
    ceil: ['#221A58', '#0D0924'],
    floor: ['#17113C', '#2A2068'],
    line: '#07051A',
    glow: '#FFDC96',
    glowOp: 0.3,
    shelf: '#4C3CA0',
    shelfUnder: '#0A0720',
    metal: '#B9A8F0',
    metalD: '#07051A',
    door: ['#44358F', '#2A2064'],
    doorIn: '#51409F',
    doorEdge: '#1D1646',
    knob: '#FFD766',
    clothes: [
      ['#C9638A', '#9E4769'],
      ['#4FA88C', '#35806A'],
      ['#CF9A3E', '#A47627'],
      ['#8A6FE0', '#6A52C0'],
      ['#CC7557', '#A0563C'],
      ['#5593CC', '#3A73A8'],
    ],
    box: ['#C9638A', '#9E4769', '#E9E2FF'],
    hat: ['#CF9A3E', '#A47627', '#C9638A'],
    shoe: ['#C9638A', '#E9E2FF'],
    basket: ['#B89B62', '#8E7443'],
    shade: '#000000',
  },
};

// The room's own colour: the screen's ground round the picture.
export function wardrobeRoom(look: WardrobeLook): string {
  return PALETTE[look].room;
}

const NO_PAIR: Pair = [WHITE, WHITE];

function gradient(id: string, [from, to]: Pair, down: boolean): string {
  return `<linearGradient id="${id}" x1="0" y1="0" x2="${down ? 0 : 1}" y2="${down ? 1 : 0}"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;
}

type Kind = 'coat' | 'stripe' | 'shirt' | 'dress';
// The clothes on the rail, either side of the capsule: [middle, width, length, kind, colour].
const CLOTHES: readonly (readonly [number, number, number, Kind, number])[] = [
  [70, 36, 118, 'coat', 0],
  [95, 34, 90, 'stripe', 1],
  [118, 32, 106, 'shirt', 2],
  [272, 32, 104, 'dress', 3],
  [296, 34, 86, 'shirt', 4],
  [321, 36, 120, 'coat', 5],
];
const TOP = 198;

function outline(x: number, w: number, len: number, hem: number): string {
  const hw = w / 2;
  const b = TOP + len;
  return `M${x - 6} ${TOP} Q${x - hw} ${TOP + 1} ${x - hw} ${TOP + 9} L${x - hw - hem} ${b} Q${x} ${b + 5} ${x + hw + hem} ${b} L${x + hw} ${TOP + 9} Q${x + hw} ${TOP + 1} ${x + 6} ${TOP} Q${x} ${TOP + 6} ${x - 6} ${TOP} Z`;
}

function garment(
  p: Palette,
  x: number,
  w: number,
  len: number,
  kind: Kind,
  colour: number,
): string {
  const [c, d] = p.clothes[colour] ?? NO_PAIR;
  const hw = w / 2;
  const b = TOP + len;
  const hem = kind === 'dress' ? 7 : kind === 'coat' ? 3 : 0;
  let s = `<path d="M${x} ${TOP + 1} v-8 a3.5 3.5 0 1 0 -3.5 -3.5" stroke="${p.metal}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  s += `<path d="${outline(x, w, len, hem)}" fill="${c}"/>`;
  s += `<path d="M${x + hw - 8} ${TOP + 3} L${x + hw} ${TOP + 9} L${x + hw + hem} ${b} Q${x + hw / 2 + hem} ${b + 3} ${x + hw - 9 + hem * 0.6} ${b + 3} Z" fill="${d}"/>`;
  s += `<path d="M${x - hw + 5} ${TOP + 14} L${x - hw + 5 - hem * 0.7} ${b - 6}" stroke="${WHITE}" stroke-opacity="0.3" stroke-width="2" stroke-linecap="round"/>`;
  if (kind === 'stripe') {
    for (let y = TOP + 18; y < b - 4; y += 11)
      s += `<path d="M${x - hw + 1} ${y} H${x + hw - 1}" stroke="${WHITE}" stroke-opacity="0.6" stroke-width="3.5"/>`;
  }
  if (kind === 'shirt') {
    s += `<path d="M${x - 6} ${TOP} L${x} ${TOP + 10} L${x + 6} ${TOP}" stroke="${d}" stroke-width="2" fill="none" stroke-linejoin="round"/><path d="M${x} ${TOP + 10} V${b}" stroke="${d}" stroke-width="1"/>`;
    for (let i = 0; i < 4; i++)
      s += `<circle cx="${x}" cy="${TOP + 20 + i * 16}" r="1.5" fill="${WHITE}"/>`;
  }
  if (kind === 'coat') {
    const belt = TOP + len * 0.48;
    s += `<path d="M${x - 6} ${TOP} L${x - 1} ${TOP + 30} L${x - 9} ${TOP + 12} Z M${x + 6} ${TOP} L${x + 1} ${TOP + 30} L${x + 9} ${TOP + 12} Z" fill="${d}"/><path d="M${x} ${TOP + 30} V${b + 2}" stroke="${d}" stroke-width="1.4"/><rect x="${x - hw - 1}" y="${belt}" width="${w + 2}" height="5" rx="2" fill="${d}"/><rect x="${x - 3}" y="${belt - 1}" width="6" height="7" rx="1.5" fill="${p.knob}"/>`;
  }
  if (kind === 'dress') {
    s += `<path d="M${x - hw} ${TOP + 36} Q${x} ${TOP + 41} ${x + hw} ${TOP + 36}" stroke="${d}" stroke-width="3" fill="none"/>`;
    for (let i = 0; i < 7; i++)
      s += `<circle cx="${x - hw + 4 + ((i * 11) % (w - 4))}" cy="${TOP + 50 + ((i * 17) % (len - 58))}" r="1.8" fill="${WHITE}" opacity="0.75"/>`;
  }
  return s;
}

function shoe(x: number, y: number, [upper, sole]: Pair): string {
  return `<path d="M${x} ${y} v-9 q0 -3 3 -3 h6 q2 5 9 7 q6 1 6 5 Z" fill="${upper}"/><rect x="${x - 1}" y="${y - 1}" width="26" height="4" rx="2" fill="${sole}"/><path d="M${x + 7} ${y - 9} l4 3 M${x + 10} ${y - 11} l4 3" stroke="${sole}" stroke-width="1.2" stroke-linecap="round"/>`;
}

function draw(look: WardrobeLook): string {
  const p = PALETTE[look];
  const u = look === 'dark' ? 'wd' : 'wl';
  const { feetX, feetY } = WARDROBE;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WARDROBE.width} ${WARDROBE.height}"><defs>`;
  s += gradient(`${u}b`, p.back, true);
  s += gradient(`${u}l`, p.side, false);
  s += gradient(`${u}r`, [p.side[1], p.side[0]], false);
  s += gradient(`${u}c`, p.ceil, true);
  s += gradient(`${u}f`, p.floor, true);
  s += gradient(`${u}dl`, [p.door[1], p.door[0]], false);
  s += gradient(`${u}dr`, p.door, false);
  s += `<radialGradient id="${u}g" cx="0.5" cy="0.12" r="0.75"><stop offset="0" stop-color="${p.glow}" stop-opacity="${p.glowOp}"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/></radialGradient>`;
  s += `<linearGradient id="${u}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.shade}" stop-opacity="0.35"/><stop offset="1" stop-color="${p.shade}" stop-opacity="0"/></linearGradient></defs>`;
  // The room.
  s += `<rect width="390" height="500" fill="${p.room}"/><rect y="472" width="390" height="28" fill="${p.roomFloor}"/><rect y="466" width="390" height="6" fill="${p.skirt}"/>`;
  // The wardrobe's body.
  s += `<rect x="38" y="78" width="326" height="400" rx="10" fill="${p.shade}" opacity="0.1"/><rect x="32" y="72" width="326" height="400" rx="8" fill="${p.carc}"/><rect x="24" y="62" width="342" height="14" rx="6" fill="${p.carcHi}"/><rect x="32" y="456" width="326" height="16" fill="${p.carcLo}"/>`;
  // Its inside, narrowing away.
  s += `<rect x="86" y="130" width="218" height="265" fill="url(#${u}b)"/><polygon points="44,84 346,84 304,130 86,130" fill="url(#${u}c)"/><polygon points="44,84 86,130 86,395 44,452" fill="url(#${u}l)"/><polygon points="346,84 304,130 304,395 346,452" fill="url(#${u}r)"/><polygon points="44,452 86,395 304,395 346,452" fill="url(#${u}f)"/>`;
  for (const x of [140, 195, 250])
    s += `<path d="M${x} 130 V395" stroke="${p.line}" stroke-opacity="0.22" stroke-width="1"/>`;
  s += `<path d="M44 84 L86 130 M346 84 L304 130 M44 452 L86 395 M346 452 L304 395 M86 130 H304 V395 H86 Z" stroke="${p.line}" stroke-opacity="0.45" stroke-width="1" fill="none"/>`;
  s += `<rect x="44" y="84" width="302" height="368" fill="url(#${u}g)"/>`;
  // The lamp.
  s += `<ellipse cx="195" cy="104" rx="16" ry="5" fill="${p.knob}"/><ellipse cx="195" cy="103" rx="9" ry="2.5" fill="${WHITE}" opacity="0.8"/>`;
  // The shelf: its underside, its shadow on the back wall, its front edge.
  s += `<polygon points="44,152 346,152 304,179 86,179" fill="${p.shelfUnder}" opacity="0.85"/><rect x="86" y="179" width="218" height="26" fill="url(#${u}s)"/><rect x="44" y="144" width="302" height="8" fill="${p.shelf}"/><rect x="44" y="144" width="302" height="2" fill="${WHITE}" opacity="0.35"/>`;
  // On it: a box with its ribbon, a hat, folded jumpers.
  s += `<rect x="58" y="110" width="58" height="34" fill="${p.box[0]}"/><rect x="100" y="110" width="16" height="34" fill="${p.box[1]}"/><rect x="56" y="104" width="62" height="10" rx="3" fill="${p.box[1]}"/><rect x="56" y="104" width="62" height="3" rx="1.5" fill="${WHITE}" opacity="0.35"/><rect x="82" y="104" width="8" height="40" fill="${p.box[2]}" opacity="0.9"/><path d="M86 104 q-10 -12 -14 -3 q4 6 14 3 q10 -12 14 -3 q-4 6 -14 3" fill="${p.box[2]}"/>`;
  s += `<ellipse cx="195" cy="141" rx="34" ry="6" fill="${p.hat[1]}"/><path d="M171 140 Q171 112 195 112 Q219 112 219 140 Z" fill="${p.hat[0]}"/><path d="M207 116 Q219 122 219 140 H210 Q212 126 207 116Z" fill="${p.hat[1]}"/><rect x="171" y="132" width="48" height="7" fill="${p.hat[2]}"/><path d="M178 121 q5 -5 12 -5" stroke="${WHITE}" stroke-opacity="0.5" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  [4, 5, 1].forEach((colour, i) => {
    const [c, d] = p.clothes[colour] ?? NO_PAIR;
    const y = 132 - i * 12;
    s += `<rect x="${262 + i * 2}" y="${y}" width="${66 - i * 4}" height="12" rx="5" fill="${c}"/><rect x="${262 + i * 2}" y="${y + 7}" width="${66 - i * 4}" height="5" rx="2.5" fill="${d}"/><path d="M${270 + i * 2} ${y + 3} h18" stroke="${WHITE}" stroke-opacity="0.45" stroke-width="2" stroke-linecap="round"/>`;
  });
  // The rail.
  s += `<rect x="64" y="191" width="262" height="3" fill="${p.shade}" opacity="0.25"/><rect x="62" y="184" width="266" height="5" rx="2.5" fill="${p.metal}"/><rect x="62" y="187" width="266" height="2" rx="1" fill="${p.metalD}" opacity="0.35"/><rect x="60" y="180" width="6" height="13" rx="2" fill="${p.carcHi}"/><rect x="324" y="180" width="6" height="13" rx="2" fill="${p.carcHi}"/>`;
  // Bare hangers behind the capsule.
  for (const x of [150, 176, 214, 240])
    s += `<path d="M${x} 198 v-8 a3.5 3.5 0 1 0 -3.5 -3.5 M${x - 15} 210 L${x} 198 L${x + 15} 210 Z" stroke="${p.metal}" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"/>`;
  // The clothes: their shadows on the back wall, then themselves.
  for (const [x, w, len, kind] of CLOTHES) {
    const hem = kind === 'dress' ? 7 : kind === 'coat' ? 3 : 0;
    s += `<path d="${outline(x, w, len, hem)}" transform="translate(7,6)" fill="${p.shade}" opacity="0.22"/>`;
  }
  for (const [x, w, len, kind, colour] of CLOTHES) s += garment(p, x, w, len, kind, colour);
  // On the floor: shoes, a basket, and the capsule's shadow at its feet.
  s += `<ellipse cx="121" cy="402" rx="30" ry="4" fill="${p.shade}" opacity="0.25"/>${shoe(96, 400, p.shoe)}${shoe(118, 404, p.shoe)}`;
  s += `<ellipse cx="272" cy="404" rx="30" ry="4" fill="${p.shade}" opacity="0.25"/><path d="M250 372 H294 L290 404 H254 Z" fill="${p.basket[0]}"/><path d="M282 372 H294 L290 404 H280 Z" fill="${p.basket[1]}"/><path d="M252 382 H292 M253 392 H291" stroke="${p.basket[1]}" stroke-width="1.5"/><rect x="247" y="368" width="50" height="6" rx="3" fill="${p.basket[1]}"/><path d="M256 368 q8 -14 18 -6 q8 -8 14 6 Z" fill="${(p.clothes[5] ?? NO_PAIR)[0]}"/><path d="M274 362 q8 -8 14 6 h-8 Z" fill="${(p.clothes[5] ?? NO_PAIR)[1]}"/>`;
  s += `<ellipse cx="${feetX}" cy="${feetY + 1}" rx="66" ry="9" fill="${p.shade}" opacity="0.38"/><ellipse cx="${feetX}" cy="${feetY + 1}" rx="44" ry="5" fill="${p.shade}" opacity="0.35"/>`;
  // The doors, open towards us.
  s += `<polygon points="32,72 0,48 0,500 32,472" fill="url(#${u}dl)"/><polygon points="26,96 6,82 6,250 26,254" fill="${p.doorIn}" opacity="0.55"/><polygon points="26,268 6,266 6,470 26,448" fill="${p.doorIn}" opacity="0.55"/><path d="M32 72 V472" stroke="${p.doorEdge}" stroke-width="2"/>`;
  s += `<polygon points="358,72 390,48 390,500 358,472" fill="url(#${u}dr)"/><polygon points="364,96 384,82 384,250 364,254" fill="${p.doorIn}" opacity="0.55"/><polygon points="364,268 384,266 384,470 364,448" fill="${p.doorIn}" opacity="0.55"/><path d="M358 72 V472" stroke="${p.doorEdge}" stroke-width="2"/>`;
  s += `<circle cx="9" cy="260" r="4" fill="${p.knob}"/><circle cx="381" cy="260" r="4" fill="${p.knob}"/><circle cx="8" cy="259" r="1.4" fill="${WHITE}"/><circle cx="380" cy="259" r="1.4" fill="${WHITE}"/>`;
  // A scarf on the left door, a bag on the right one.
  const [scarf, scarfD] = p.clothes[0] ?? NO_PAIR;
  const [bag, bagD] = p.clothes[2] ?? NO_PAIR;
  s += `<circle cx="17" cy="128" r="2.5" fill="${p.knob}"/><path d="M14 130 q-4 40 2 70 q3 16 -1 34 h7 q5 -20 1 -36 q-5 -30 -2 -68 Z" fill="${scarf}"/><path d="M19 130 q-3 38 2 68 q4 16 -1 36 h2 q5 -20 1 -36 q-5 -30 -2 -68 Z" fill="${scarfD}"/><path d="M13 222 h9 M13 228 h9" stroke="${WHITE}" stroke-opacity="0.6" stroke-width="2"/>`;
  s += `<circle cx="373" cy="140" r="2.5" fill="${p.knob}"/><path d="M373 141 q-9 14 -7 30 M373 141 q7 14 6 30" stroke="${bagD}" stroke-width="2" fill="none"/><path d="M362 170 h20 l2 30 q-12 5 -24 0 Z" fill="${bag}"/><path d="M376 170 h6 l2 30 q-4 2 -8 3 Z" fill="${bagD}"/><rect x="369" y="178" width="6" height="5" rx="1.5" fill="${WHITE}" opacity="0.8"/>`;
  return `${s}</svg>`;
}

const made: Partial<Record<WardrobeLook, string>> = {};
export function wardrobeSvg(look: WardrobeLook): string {
  return (made[look] ??= draw(look));
}
