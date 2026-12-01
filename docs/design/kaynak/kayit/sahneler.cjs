// Kayıt sahneleri v3: uygulamanın paletiyle aydınlık, ayrıntılı, tam boy (390×844).
// Palet: zemin #EEF5EF, mürekkep #031B0B, yeşil #0E8745/#0B783D, logo moru #7B5CFF, pembe #FF4F8B,
// turuncu #FFB547; kankiler mint #4FD1A5, mor #8C6CFF, pembe #FF5C93, sarı #F2B53A, mavi #5CB8FF.
const P = {
  canvas: '#EEF5EF', surface2: '#E6F0E8', mintLine: '#D6E6DA', ink: '#031B0B', muted: '#4A6550',
  g1: '#CDEFD9', g2: '#A9DCB8', g3: '#86CB9C', g4: '#4FB37A', g5: '#0E8745', g6: '#0B783D',
  purple: '#7B5CFF', pink: '#FF4F8B', orange: '#FFB547', cream: '#FFF7E6', cream2: '#FCEFD6',
  wood: '#E2A36D', wood2: '#C98B5A', wood3: '#A86F44', sky1: '#DFF3FF', sky2: '#F3FBF6', white: '#FFFFFF',
  k: { mint: '#4FD1A5', purple: '#8C6CFF', pink: '#FF5C93', yellow: '#F2B53A', blue: '#5CB8FF', orange: '#FF9F45' },
};
const INK2 = '#14112B';

// --- Kanki ---
const EYES = {
  open: '<circle cx="20" cy="20.5" r="2.9" fill="#14112B"/><circle cx="28" cy="20.5" r="2.9" fill="#14112B"/><circle cx="21" cy="19.4" r=".9" fill="#fff"/><circle cx="29" cy="19.4" r=".9" fill="#fff"/>',
  happy: '<path d="M17.6 21.8q2.4-3 4.8 0M25.6 21.8q2.4-3 4.8 0" stroke="#14112B" stroke-width="1.9" fill="none" stroke-linecap="round"/>',
  wink: '<circle cx="20" cy="20.5" r="2.9" fill="#14112B"/><circle cx="21" cy="19.4" r=".9" fill="#fff"/><path d="M25.6 21q2.4-2.6 4.8 0" stroke="#14112B" stroke-width="1.9" fill="none" stroke-linecap="round"/>',
  closed: '<path d="M17.6 21.2q2.4 1.5 4.8 0M25.6 21.2q2.4 1.5 4.8 0" stroke="#14112B" stroke-width="1.7" fill="none" stroke-linecap="round"/>',
  wide: '<circle cx="20" cy="20.6" r="3.3" fill="#14112B"/><circle cx="28" cy="20.6" r="3.3" fill="#14112B"/><circle cx="21.2" cy="19.3" r="1.1" fill="#fff"/><circle cx="29.2" cy="19.3" r="1.1" fill="#fff"/>',
  down: '<circle cx="20" cy="22.2" r="2.6" fill="#14112B"/><circle cx="28" cy="22.2" r="2.6" fill="#14112B"/><circle cx="20.8" cy="21.4" r=".8" fill="#fff"/><circle cx="28.8" cy="21.4" r=".8" fill="#fff"/>',
  side: '<circle cx="22" cy="20.6" r="2.7" fill="#14112B"/><circle cx="30" cy="20.6" r="2.7" fill="#14112B"/><circle cx="22.8" cy="19.6" r=".8" fill="#fff"/><circle cx="30.8" cy="19.6" r=".8" fill="#fff"/>',
  sad: '<circle cx="20" cy="21.6" r="1.9" fill="#14112B"/><circle cx="28" cy="21.6" r="1.9" fill="#14112B"/><path d="M17 18.8l4.6-1.6M31 18.8l-4.6-1.6" stroke="#14112B" stroke-width="1.5" stroke-linecap="round"/>',
  shades: '<rect x="14.6" y="17.2" width="8.6" height="6" rx="2.4" fill="#14112B"/><rect x="24.8" y="17.2" width="8.6" height="6" rx="2.4" fill="#14112B"/><path d="M23.2 19.4h1.6" stroke="#14112B" stroke-width="1.4"/><path d="M16.4 18.6l2.4-.4" stroke="#fff" stroke-width=".9" stroke-linecap="round" opacity=".7"/>',
  focus: '<circle cx="20" cy="21" r="2.4" fill="#14112B"/><circle cx="28" cy="21" r="2.4" fill="#14112B"/><path d="M16.8 17.6l4.8.6M31.2 17.6l-4.8.6" stroke="#14112B" stroke-width="1.4" stroke-linecap="round"/>',
};
const MOUTH = {
  smile: '<path d="M20.6 31q3.4 2.8 6.8 0" stroke="#14112B" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
  open: '<path d="M20.4 30.4q3.6 4.6 7.2 0z" fill="#14112B"/><path d="M22 32.4q2-1 4 0q-1 1-2 1t-2-1z" fill="#FF7A9C"/>',
  o: '<ellipse cx="24" cy="31.4" rx="1.8" ry="2.3" fill="#14112B"/>',
  flat: '<path d="M21.4 31.4h5.2" stroke="#14112B" stroke-width="1.6" stroke-linecap="round"/>',
  frown: '<path d="M20.6 32.4q3.4-2.6 6.8 0" stroke="#14112B" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
  tongue: '<path d="M20.6 30.6q3.4 3.6 6.8 0" stroke="#14112B" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M23 32.2q1 3 2.4 0z" fill="#FF7A9C"/>',
  horn: '<path d="M24 31l14 -3v6z" fill="#FF4F8B"/><circle cx="38" cy="31" r="2.4" fill="#FFB547"/>',
};
const HAT = {
  party: '<path d="M17 9L24 -6L31 9z" fill="#FF4F8B"/><path d="M19.5 3.5h9M21.8 -1.5h4.4" stroke="#FFF7E6" stroke-width="1.6"/><circle cx="24" cy="-6.5" r="2.4" fill="#FFB547"/>',
  party2: '<path d="M17 9L24 -6L31 9z" fill="#7B5CFF"/><path d="M19.5 3.5h9M21.8 -1.5h4.4" stroke="#FFFFFF" stroke-width="1.6"/><circle cx="24" cy="-6.5" r="2.4" fill="#4FD1A5"/>',
  beret: '<ellipse cx="24" cy="9.5" rx="15" ry="5.2" fill="#0B783D"/><circle cx="24" cy="4.6" r="1.8" fill="#0B783D"/>',
  band: '<path d="M10 12q14-8 28 0" stroke="#FF4F8B" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="6.5" y="13" width="6" height="9" rx="3" fill="#FF4F8B"/><rect x="35.5" y="13" width="6" height="9" rx="3" fill="#FF4F8B"/>',
  cap: '<path d="M10.4 16C10.4 7.6 16.6 3.4 24 3.4S37.6 7.6 37.6 16Z" fill="#031B0B"/><rect x="9.6" y="13.2" width="34" height="4.2" rx="2.1" fill="#0B783D"/><text x="24" y="12" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-weight="800" font-size="5" fill="#CDEFD9">EKİP</text>',
  beanie: '<path d="M10.6 15C10.6 6 17 2.6 24 2.6S37.4 6 37.4 15Z" fill="#FFB547"/><rect x="10" y="12.6" width="28" height="4.6" rx="2.3" fill="#E89A2C"/><circle cx="24" cy="1.6" r="3" fill="#FFF7E6"/>',
  painter: '<path d="M10.6 14C11 7 17 4 24 4S37 7 37.4 14Z" fill="#FFFFFF"/><rect x="10" y="12" width="29" height="4" rx="2" fill="#E6F0E8"/><circle cx="18" cy="9" r="1.4" fill="#FF4F8B"/><circle cx="28" cy="7.6" r="1.2" fill="#4FD1A5"/><circle cx="23" cy="6" r="1" fill="#7B5CFF"/>',
  bow: '<path d="M24 8l-7-4v8zM24 8l7-4v8z" fill="#FF4F8B"/><circle cx="24" cy="8" r="2" fill="#E0336F"/>',
  leaf: '<path d="M24 8q-2-8 6-10q2 8-6 10z" fill="#4FB37A"/><path d="M24 8v-3" stroke="#0B783D" stroke-width="1.2"/>',
};
function kanki(x, y, w, color, o = {}) {
  const blush = o.blush ? '<ellipse cx="15.4" cy="29" rx="2.2" ry="1.3" fill="#FF6FA3" opacity=".55"/><ellipse cx="32.6" cy="29" rx="2.2" ry="1.3" fill="#FF6FA3" opacity=".55"/>' : '';
  const e = o.eyes || 'open';
  const eyes = ['open', 'wide', 'down', 'side', 'focus'].includes(e) ? `<g class="blink">${EYES[e]}</g>` : EYES[e];
  const scarf = o.scarf ? `<path d="M10.4 40h27.2v6H10.4z" fill="${o.scarf}"/><path d="M30 44l4 12h-6z" fill="${o.scarf}"/>` : '';
  const apron = o.apron ? `<path d="M14 40h20v20a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4z" fill="${o.apron}"/><rect x="19" y="47" width="10" height="6" rx="1.5" fill="#FFFFFF" opacity=".5"/>` : '';
  const shine = '<path d="M14.6 12.4q3-3.2 7-3.6" stroke="#FFFFFF" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".5"/>';
  return `<g class="${o.cls ?? 'bob'}"><svg viewBox="0 -10 48 76" x="${x}" y="${y - (w * 10) / 48}" width="${w}" height="${(w * 76) / 48}" aria-hidden="true" style="overflow:visible"><ellipse cx="24" cy="65" rx="14" ry="2.6" fill="#031B0B" opacity=".1"/><rect x="10" y="8" width="28" height="56" rx="14" fill="${color}"/><path d="M30 10a14 14 0 0 1 8 12v42h-8z" fill="#14112B" opacity="0.12"/>${shine}${apron}${scarf}<rect x="14" y="15" width="20" height="11" rx="5.5" fill="#fff"/>${eyes}${o.mouth ? MOUTH[o.mouth] : ''}${blush}${o.hat ? HAT[o.hat] : ''}</svg></g>`;
}
const arm = (d, color, cls = '', w = 8) => `<path class="${cls}" d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
const spark = (x, y, color, cls = 'tw', s = 1) => `<path class="${cls}" d="M${x} ${y}q0 ${6 * s} ${6 * s} ${6 * s}q-${6 * s} 0 -${6 * s} ${6 * s}q0 -${6 * s} -${6 * s} -${6 * s}q${6 * s} 0 ${6 * s} -${6 * s}z" fill="${color}"/>`;
const rnd = (seed) => { let s = seed; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; };
const sh = (cx, cy, rx, ry = 6, o = .1) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#031B0B" opacity="${o}"/>`;
const cloud = (x, y, s, cls = 'drift') => `<g class="${cls}"><g transform="translate(${x} ${y}) scale(${s})"><path d="M0 24a12 12 0 0 1 12-12a18 18 0 0 1 34-4a14 14 0 0 1 22 10a10 10 0 0 1 4 6z" fill="#FFFFFF"/><path d="M8 24h62" stroke="#D6E6DA" stroke-width="2" stroke-linecap="round"/></g></g>`;
const tree = (x, y, s, c1 = P.g3, c2 = P.g4) => `<g class="sway" style="transform-origin:${x}px ${y + 40 * s}px"><rect x="${x - 3 * s}" y="${y + 18 * s}" width="${6 * s}" height="${26 * s}" rx="${2 * s}" fill="${P.wood3}"/><circle cx="${x}" cy="${y}" r="${20 * s}" fill="${c1}"/><circle cx="${x - 12 * s}" cy="${y + 8 * s}" r="${13 * s}" fill="${c1}"/><circle cx="${x + 12 * s}" cy="${y + 8 * s}" r="${13 * s}" fill="${c2}"/><circle cx="${x - 6 * s}" cy="${y - 6 * s}" r="${6 * s}" fill="#FFFFFF" opacity=".25"/></g>`;
const plant = (x, y, s = 1, pot = P.pink) => `<g><path d="M${x} ${y}q-14 -26 -4 -44q8 18 4 44zM${x} ${y}q14 -22 22 -34q-2 22 -22 34zM${x} ${y}q-18 -10 -26 -24q20 2 26 24z" fill="${P.g4}" transform="scale(1)"/><path d="M${x - 2} ${y - 4}q-6 -18 -2 -34" stroke="${P.g6}" stroke-width="1.4" fill="none"/><path d="M${x - 14 * s} ${y}h${28 * s}l-4 ${22 * s}h-${20 * s}z" fill="${pot}"/><rect x="${x - 16 * s}" y="${y - 3}" width="${32 * s}" height="6" rx="3" fill="${pot}" opacity=".8"/></g>`;
const cup = (x, y, c, steam = true) => `<rect x="${x}" y="${y}" width="16" height="18" rx="4" fill="${c}"/><rect x="${x + 2}" y="${y + 2}" width="12" height="3" rx="1.5" fill="#FFFFFF" opacity=".5"/><path d="M${x + 16} ${y + 4}q7 0 7 6t-7 6" stroke="${c}" stroke-width="3" fill="none"/>${sh(x + 8, y + 19, 12, 2.4)}${steam ? `<g class="steam"><path d="M${x + 5} ${y - 4}q-3-5 0-10M${x + 11} ${y - 4}q-3-5 0-10" stroke="#A9DCB8" stroke-width="2" fill="none" stroke-linecap="round"/></g>` : ''}`;
const phoneSm = (x, y, w, h, scr, cls = '') => `<g class="${cls}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w * .2}" fill="${P.ink}"/><rect x="${x + w * .1}" y="${y + h * .08}" width="${w * .8}" height="${h * .84}" rx="${w * .12}" fill="${scr}" style="transition:fill .4s"/><rect x="${x + w * .22}" y="${y + h * .22}" width="${w * .56}" height="${h * .1}" rx="${w * .05}" fill="#FFFFFF" opacity=".75"/><rect x="${x + w * .22}" y="${y + h * .4}" width="${w * .4}" height="${h * .08}" rx="${w * .04}" fill="#FFFFFF" opacity=".5"/><circle cx="${x + w * .5}" cy="${y + h * .7}" r="${w * .14}" fill="#FFFFFF" opacity=".8"/></g>`;
const dotsPat = (id, c = '#031B0B', o = .05, gap = 14) => `<pattern id="${id}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse"><circle cx="${gap / 2}" cy="${gap / 2}" r="1.3" fill="${c}" opacity="${o}"/></pattern>`;
const stripePat = (id, a, b, w = 22) => `<pattern id="${id}" width="${w * 2}" height="10" patternUnits="userSpaceOnUse"><rect width="${w}" height="10" fill="${a}"/><rect x="${w}" width="${w}" height="10" fill="${b}"/></pattern>`;
const planks = (y0, y1, c = P.wood, line = P.wood2) => `<rect y="${y0}" width="390" height="${y1 - y0}" fill="${c}"/>${Array.from({ length: Math.ceil((y1 - y0) / 22) }, (_, i) => `<path d="M0 ${y0 + i * 22}h390" stroke="${line}" stroke-width="1.6" opacity=".6"/>${Array.from({ length: 4 }, (_, j) => `<path d="M${((i * 97 + j * 113) % 390)} ${y0 + i * 22}v22" stroke="${line}" stroke-width="1.4" opacity=".45"/>`).join('')}`).join('')}`;
const fade = (id, y0, h, to = P.canvas) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${to}" stop-opacity="0"/><stop offset="1" stop-color="${to}"/></linearGradient>`;

// Ortak tarz: bütün sahnelerde aynı duvar (uygulama zemininden bir ton açık, yeşil noktalı),
// aynı alt pervaz bandı ve aynı açık ahşap zemin.
const WALL = '#F6FAF7', WALL2 = '#E6F0E8', FLOOR = '#EADFC9', FLOOR_LINE = '#D9C9AA';
const wall = (y0, y1) => `<rect y="${y0}" width="390" height="${y1 - y0}" fill="${WALL}"/><rect y="${y0}" width="390" height="${y1 - y0}" fill="url(#wallDots)"/>`;
const wainscot = (y0, h) => `<rect y="${y0}" width="390" height="8" fill="${P.wood2}" opacity=".55"/><rect y="${y0 + 8}" width="390" height="${h}" fill="${WALL2}"/><rect y="${y0 + 8}" width="390" height="${h}" fill="url(#wallStr)" opacity=".55"/>`;
const floor = (y0, y1) => planks(y0, y1, FLOOR, FLOOR_LINE);
const COMMON_DEFS = dotsPat('wallDots', P.g6, .07, 16) + stripePat('wallStr', '#E1EEE5', '#EAF4ED', 12) + `<linearGradient id="skyC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D3EEDF"/><stop offset="1" stop-color="#F2FAF5"/></linearGradient>`;
const svg = (inner, defs = '') => `<svg width="390" height="844" viewBox="0 0 390 844" style="display:block" aria-hidden="true"><defs>${COMMON_DEFS}${defs}</defs><rect width="390" height="844" fill="${P.canvas}"/>${inner}</svg>`;
// The real wordmark (Wordmark.tsx): "ska" outlines + two l capsules, overlap orange on light.
const SKA = 'M295 1007Q219 1007 159.5 981.5Q100 956 65.5 911.5Q31 867 27 811L27 811L217 811Q221 838 242 853Q263 868 294 868L294 868Q318 868 332 858Q346 848 346 832L346 832Q346 811 323 801Q300 791 247 779L247 779Q187 767 147 752Q107 737 77.5 703Q48 669 48 611L48 611Q48 561 75 520.5Q102 480 154.5 456Q207 432 281 432L281 432Q391 432 454 486Q517 540 527 628L527 628L350 628Q345 601 326.5 586.5Q308 572 277 572L277 572Q253 572 240.5 581Q228 590 228 606L228 606Q228 626 251 636.5Q274 647 325 658L325 658Q386 671 426.5 687Q467 703 497.5 738.5Q528 774 528 835L528 835Q528 884 499.5 923Q471 962 418.5 984.5Q366 1007 295 1007L295 1007ZM1214 1000L975 1000L820 770L820 1000L624 1000L624 260L820 260L820 659L975 439L1210 439L989 721L1214 1000ZM1239 719Q1239 632 1270.5 567Q1302 502 1356.5 467Q1411 432 1478 432L1478 432Q1536 432 1578 455Q1620 478 1643 517L1643 517L1643 439L1839 439L1839 1000L1643 1000L1643 922Q1620 961 1577.5 984Q1535 1007 1478 1007L1478 1007Q1411 1007 1356.5 972Q1302 937 1270.5 871.5Q1239 806 1239 719L1239 719ZM1643 719Q1643 665 1613.5 634Q1584 603 1541 603L1541 603Q1497 603 1468 633.5Q1439 664 1439 719L1439 719Q1439 773 1468 804.5Q1497 836 1541 836L1541 836Q1584 836 1613.5 805Q1643 774 1643 719L1643 719Z';
function wordmark(x, y, h, id, ink = P.ink, overlap = P.orange) {
  const s = h / 757;
  return `<g transform="translate(${x} ${y}) scale(${s}) translate(-27 -250)"><defs><clipPath id="${id}"><rect x="1951" y="250" width="200" height="757" rx="100"/></clipPath></defs><path d="${SKA}" fill="${ink}"/><rect x="1951" y="250" width="200" height="757" rx="100" fill="${P.purple}"/><rect x="2081" y="250" width="200" height="757" rx="100" fill="${P.pink}"/><rect x="2081" y="250" width="200" height="757" rx="100" fill="${overlap}" clip-path="url(#${id})"/></g>`;
}

// 1 · Açılış: gündüz kafe, büyük kemerli pencereler, masa başında kankiler
const welcome = () => {
  const r = rnd(5);
  const games = [[226, 150, 34, 22, P.k.pink], [262, 146, 26, 26, P.k.purple], [290, 152, 30, 20, P.k.yellow], [322, 144, 22, 28, P.k.mint]].map(([x, y, w, h, c]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="${c}"/><rect x="${x + 3}" y="${y + 4}" width="${w - 6}" height="3" rx="1.5" fill="#FFFFFF" opacity=".6"/>`).join('');
  const crew = [
    [50, 274, 74, P.k.pink, 'happy', 'party', 'open', P.k.blue, P.pink],
    [132, 258, 74, P.k.mint, 'down', 'beanie', 'smile', P.k.pink, null],
    [212, 260, 74, P.k.yellow, 'wink', 'band', 'tongue', P.k.mint, null],
    [292, 276, 74, P.k.purple, 'focus', 'beret', 'smile', P.k.yellow, P.orange],
  ];
  return svg(
    `${wall(0, 460)}${wainscot(236, 130)}
${[[18, 96], [118, 96]].map(([x, y]) => `<path d="M${x} ${y + 150}V${y + 40}a44 44 0 0 1 88 0v110z" fill="#FFFFFF"/><path d="M${x + 6} ${y + 146}V${y + 42}a38 38 0 0 1 76 0v104z" fill="url(#skyC)"/>${cloud(x + 12, y + 30, .5)}<path d="M${x + 6} ${y + 120}q20-18 38-6t38-10v42h-76z" fill="${P.g2}"/>${tree(x + 26, y + 112, .55)}${tree(x + 62, y + 108, .48, P.g2, P.g3)}<path d="M${x + 44} ${y + 4}v142M${x + 6} ${y + 90}h76" stroke="#FFFFFF" stroke-width="4"/>`).join('')}
<rect x="214" y="72" width="160" height="66" rx="14" fill="#FFFFFF"/><rect x="214" y="72" width="160" height="66" rx="14" fill="none" stroke="${P.mintLine}" stroke-width="2"/>${wordmark(236, 88, 34, 'wmw')}
<rect x="218" y="174" width="156" height="8" rx="4" fill="${P.wood2}"/>${games}<path d="M352 174q-6-22 6-30q12 8 4 30z" fill="${P.g4}"/><rect x="344" y="160" width="20" height="16" rx="3" fill="${P.pink}"/>
<rect x="218" y="214" width="156" height="8" rx="4" fill="${P.wood2}"/>${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${226 + i * 22}" y="${190 + (i % 2) * 4}" width="16" height="${24 - (i % 2) * 4}" rx="2" fill="${[P.k.blue, P.k.yellow, P.k.mint, P.k.pink, P.k.purple, P.orange][i]}"/>`).join('')}
<path d="M0 22q195 40 390 0" stroke="${P.wood3}" stroke-width="1.6" fill="none"/>${Array.from({ length: 12 }, (_, i) => { const x = 12 + i * 33; const y = 26 + Math.sin((i / 11) * Math.PI) * 18; return `<path d="M${x} ${y - 3}v6" stroke="${P.wood3}" stroke-width="1.4"/><circle class="bulb" style="animation-delay:${(i % 4) * .4}s" cx="${x}" cy="${y + 8}" r="5.5" fill="${[P.orange, P.pink, P.k.mint, P.purple][i % 4]}"/><circle cx="${x - 1.6}" cy="${y + 6.4}" r="1.6" fill="#FFFFFF" opacity=".7"/>`; }).join('')}
<g class="swing" style="transform-origin:150px 0"><path d="M150 0v68" stroke="${P.ink}" stroke-width="1.6"/><path d="M128 86q22-30 44 0z" fill="${P.g5}"/><rect x="128" y="84" width="44" height="5" rx="2.5" fill="${P.g6}"/><circle cx="150" cy="92" r="6" fill="#FFF3C4"/><path d="M130 92L104 210h92L170 92z" fill="#FFF3C4" opacity=".28" class="cone"/></g>
${floor(366, 470)}<rect y="366" width="390" height="4" fill="${P.wood3}" opacity=".4"/>
${crew.map(([x, y, w, c, e, h, m, g, sc], i) => `<g class="{{crew.k${i}}}" onClick="{{crew.p${i}}}" style="cursor:pointer" role="button" aria-label="Kanki ${i + 1}">${kanki(x - w / 2, y, w, c, { eyes: e, hat: h, mouth: m, blush: i % 2 === 0, scarf: sc, cls: `bob b${i}` })}</g>`).join('')}
${sh(195, 396, 176, 12, .12)}<path d="M18 340h354l-10 22H28z" fill="${P.wood2}"/><rect x="14" y="332" width="362" height="14" rx="7" fill="${P.wood}"/><rect x="20" y="334" width="350" height="3" rx="1.5" fill="#FFFFFF" opacity=".4"/><rect x="56" y="362" width="10" height="70" rx="4" fill="${P.wood3}"/><rect x="324" y="362" width="10" height="70" rx="4" fill="${P.wood3}"/>
${phoneSm(38, 304, 22, 36, '{{wScreen0}}', 'tilt')}${phoneSm(118, 300, 22, 36, '{{wScreen1}}', 'tilt t2')}${phoneSm(232, 300, 22, 36, '{{wScreen2}}', 'tilt t3')}${phoneSm(312, 304, 22, 36, '{{wScreen3}}', 'tilt')}
${arm('M58 318q-8 8-16 4', P.k.pink)}${arm('M142 304q-8 10-18 8', P.k.mint)}${arm('M228 304q8 10 18 8', P.k.yellow)}${arm('M306 318q8 8 16 4', P.k.purple)}
${cup(90, 314, '#FFFFFF')}${cup(268, 314, P.k.blue)}<g transform="rotate(-12 186 326)"><rect x="168" y="314" width="22" height="30" rx="3" fill="#FFFFFF" stroke="${P.mintLine}"/><path d="M179 324l3 5-3 5-3-5z" fill="${P.pink}"/></g><g transform="rotate(10 204 326)"><rect x="190" y="312" width="22" height="30" rx="3" fill="#FFFFFF" stroke="${P.mintLine}"/><circle cx="201" cy="327" r="4" fill="${P.purple}"/></g><circle cx="160" cy="330" r="3" fill="${P.orange}"/><circle cx="166" cy="333" r="2.4" fill="${P.k.mint}"/>
<g>${['heart', 'haha', 'star', 'ok'].map((k, i) => `<g class="floatUp" style="animation-delay:${i * 1.1}s"><g transform="translate(${[64, 196, 318, 140][i]} 0)">${({ heart: '<circle r="11" fill="#FF4F8B"/><path d="M0 4.2C-6.2 .2-4.7-4.6 0-1.7C4.7-4.6 6.2.2 0 4.2Z" fill="#fff"/>', haha: '<circle r="11" fill="#F2B53A"/><path d="M-6-2.4l3.6 2-3.6 2M6-2.4l-3.6 2 3.6 2" stroke="#14112B" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M-4 3.4h8q-.4 4-4 4t-4-4z" fill="#14112B"/>', star: '<circle r="11" fill="#7B5CFF"/><path d="M0-6l1.8 3.8 4.2.5-3.1 2.9.8 4.1L0 3.3l-3.7 2 .8-4.1-3.1-2.9 4.2-.5z" fill="#fff"/>', ok: '<circle r="11" fill="#0E8745"/><path d="M-4.6 .4l3 3 6.2-6.4" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>' })[k]}</g></g>`).join('')}</g>

<rect y="400" width="390" height="70" fill="url(#wfade)"/>`,
    dotsPat('wdots', P.wood3, .08, 16) + stripePat('wstr', '#E2F0E6', '#EAF5EE', 14) + `<linearGradient id="wsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CDEBFF"/><stop offset="1" stop-color="#F0FAF4"/></linearGradient>` + fade('wfade'),
  );
};

// 2 · Onay: kafenin girişi, tenteli cephe, görevli kanki kâğıdı uzatır
const consents = () => svg(
  `<rect width="390" height="520" fill="url(#skyC)"/>${cloud(20, 60, .7)}${cloud(280, 30, .55, 'drift d2')}
${wall(120, 520)}<rect x="0" y="120" width="390" height="400" fill="url(#cbrick)"/>
<path d="M0 120h390v26H0z" fill="${P.g6}"/><path d="M-10 146h410l-16 38H6z" fill="url(#cawn)"/>${Array.from({ length: 13 }, (_, i) => `<path d="M${i * 32 - 4} 184q16 14 32 0" fill="${i % 2 ? '#FFFFFF' : P.g5}"/>`).join('')}
<rect x="118" y="126" width="154" height="16" rx="4" fill="${P.g5}"/><text x="195" y="139" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-weight="800" font-size="11" letter-spacing="3" fill="#FFFFFF">GİRİŞ</text>
<rect x="126" y="200" width="138" height="214" rx="10" fill="${P.g6}"/><rect x="136" y="210" width="56" height="204" rx="5" fill="{{doorFill}}" style="transition:fill .6s"/><rect x="198" y="210" width="56" height="204" rx="5" fill="{{doorFill}}" style="transition:fill .6s"/><rect x="142" y="218" width="44" height="120" rx="4" fill="#FFFFFF" opacity=".35"/><rect x="204" y="218" width="44" height="120" rx="4" fill="#FFFFFF" opacity=".35"/><path d="M146 226l14-8M146 240l26-14" stroke="#FFFFFF" stroke-width="3" opacity=".6" stroke-linecap="round"/><rect x="184" y="300" width="4" height="30" rx="2" fill="${P.orange}"/><rect x="202" y="300" width="4" height="30" rx="2" fill="${P.orange}"/>
${'' }
<rect x="20" y="214" width="84" height="110" rx="10" fill="${P.ink}"/><rect x="26" y="220" width="72" height="98" rx="6" fill="#16301F"/><text x="62" y="240" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-weight="800" font-size="9" letter-spacing="1.5" fill="#CDEFD9">BU AKŞAM</text>${['Kelime', 'Signum', 'Krot', 'Kibrit'].map((t, i) => `<circle cx="36" cy="${256 + i * 16}" r="3" fill="${[P.pink, P.purple, P.orange, P.k.mint][i]}"/><text x="44" y="${260 + i * 16}" font-family="Plus Jakarta Sans,sans-serif" font-weight="700" font-size="10" fill="#FFFFFF">${t}</text>`).join('')}<path d="M40 324l-8 30M84 324l8 30" stroke="${P.ink}" stroke-width="4" stroke-linecap="round"/>
<rect x="284" y="214" width="88" height="80" rx="10" fill="#FFFFFF"/><rect x="290" y="220" width="76" height="68" rx="6" fill="url(#skyC)"/><path d="M328 220v68M290 254h76" stroke="#FFFFFF" stroke-width="3"/>${kanki(296, 246, 26, P.k.blue, { eyes: 'side', cls: 'peek' })}${kanki(334, 250, 24, P.k.orange, { eyes: 'happy', cls: 'peek p2' })}
${plant(112, 414, 1, P.pink)}${plant(278, 414, 1, P.purple)}
${floor(414, 520)}
<path d="M140 414l-30 106h170l-30-106z" fill="{{doorSpill}}" opacity=".45" style="transition:fill .6s"/>
${kanki(20, 330, 58, P.k.pink, { eyes: 'happy', blush: true, hat: 'bow', mouth: 'smile', cls: 'bob b2' })}${kanki(66, 340, 50, P.k.yellow, { eyes: 'open', mouth: 'o', hat: 'leaf', cls: 'bob b1' })}<rect x="34" y="360" width="9" height="64" rx="4" fill="#C9A24A"/><circle cx="38.5" cy="358" r="8" fill="${P.orange}"/><rect x="110" y="360" width="9" height="64" rx="4" fill="#C9A24A"/><circle cx="114.5" cy="358" r="8" fill="${P.orange}"/>
<path d="M42 368Q78 {{ropeSag}} 112 368" stroke="${P.pink}" stroke-width="7" fill="none" stroke-linecap="round" style="transition:all .6s cubic-bezier(.3,1.4,.5,1)"/>
${kanki(270, 302, 96, P.k.purple, { eyes: 'open', hat: 'cap', mouth: 'smile', scarf: P.g5, cls: '' })}${arm('M284 372q-10 44-14 72', P.k.purple)}${arm('M346 372q8 44 4 72', P.k.purple)}
<sc-if value="{{both}}" hint-placeholder-val="{{false}}"><g>${spark(196, 250, P.orange, 'burst', 1.6)}${spark(160, 290, P.k.mint, 'burst b2', 1.2)}${spark(232, 228, P.pink, 'burst b3', 1.3)}</g></sc-if>

<rect y="440" width="390" height="80" fill="url(#cfade)"/>`,
  `<linearGradient id="csky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D4EEFF"/><stop offset="1" stop-color="#F3FBF6"/></linearGradient><linearGradient id="cwin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE8B8"/><stop offset="1" stop-color="#FFF7E6"/></linearGradient>` +
  `<pattern id="cbrick" width="44" height="24" patternUnits="userSpaceOnUse"><rect x="1" y="1" width="42" height="10" rx="2" fill="#E6F0E8"/><rect x="-21" y="13" width="42" height="10" rx="2" fill="#E6F0E8"/><rect x="23" y="13" width="42" height="10" rx="2" fill="#E6F0E8"/></pattern>` + stripePat('cawn', P.g5, '#FFFFFF', 16) + fade('cfade'),
);

// 3 · Telefon: gündüz şehir, parktaki kanki, baz istasyonu
const phone = () => {
  const bld = (x, w, h, c, win) => `<rect x="${x}" y="${300 - h}" width="${w}" height="${h}" rx="4" fill="${c}"/><rect x="${x}" y="${300 - h}" width="${w}" height="6" rx="3" fill="#FFFFFF" opacity=".35"/>${Array.from({ length: Math.floor((h - 16) / 16) }, (_, j) => Array.from({ length: Math.floor((w - 8) / 12) }, (_, i) => `<rect x="${x + 6 + i * 12}" y="${300 - h + 12 + j * 16}" width="7" height="9" rx="1.5" fill="${win}" ${((i + j * 3) % 7 === 0) ? 'class="flick"' : ''}/>`).join('')).join('')}`;
  return svg(
    `<rect width="390" height="520" fill="url(#skyC)"/><circle class="pulse" cx="66" cy="160" r="30" fill="#FFE7A8"/><circle cx="66" cy="160" r="21" fill="#FFD46B"/>${cloud(110, 120, .8)}${cloud(240, 130, .6, 'drift d2')}${cloud(-20, 200, .55, 'drift d3')}
${bld(0, 54, 120, '#CDEFD9', '#FFFFFF')}${bld(58, 62, 168, '#E6F0E8', '#FFFFFF')}${bld(124, 48, 132, '#B9E2C7', '#FFFFFF')}${bld(176, 70, 176, '#DDEBE1', '#FFFFFF')}${bld(250, 40, 110, '#CDEFD9', '#FFFFFF')}
<g transform="translate(304 126) scale(.7)"><path d="M0 246L22 0l22 246" stroke="${P.ink}" stroke-width="4" fill="none"/>${[50, 100, 150, 200].map((y) => `<path d="M${(y / 246) * 22 - 0} ${246 - y}h${44 - (y / 246) * 44}" stroke="${P.ink}" stroke-width="2.6" transform="translate(${(1 - y / 246) * 0} 0)"/>`).join('')}<path d="M6 196L38 150M38 196L6 150M10 146L34 100M34 146L10 100" stroke="${P.ink}" stroke-width="1.6" opacity=".5"/>
<rect x="8" y="10" width="10" height="22" rx="3" fill="#FFFFFF" stroke="${P.ink}" stroke-width="2"/><rect x="26" y="10" width="10" height="22" rx="3" fill="#FFFFFF" stroke="${P.ink}" stroke-width="2"/>
<circle cx="22" cy="-2" r="7" fill="{{towerTop}}" style="transition:fill .3s"/><sc-for list="{{rungs}}" as="r" hint-placeholder-count="5"><circle cx="22" cy="{{r.y}}" r="4" fill="{{r.c}}" style="transition:fill .3s"/></sc-for>
<g class="{{towerWave}}"><path d="M-14 -16q-10 14 0 28M58 -16q10 14 0 28" stroke="${P.g5}" stroke-width="3" fill="none" stroke-linecap="round" opacity="{{towerOp}}"/><path d="M-26 -26q-16 24 0 48M70 -26q16 24 0 48" stroke="${P.g5}" stroke-width="3" fill="none" stroke-linecap="round" opacity="{{towerOp2}}"/></g></g>
<path d="M250 300Q270 200 319 124" stroke="${P.g5}" stroke-width="3" fill="none" stroke-linecap="round" stroke-dasharray="6 10" class="signal" opacity="{{signalOp}}" style="transition:opacity .3s"/>
<path d="M0 300h390v544H0z" fill="${P.g2}"/><path d="M0 300q100-14 200 0t190 0v20H0z" fill="${P.g3}"/>${tree(28, 262, .9)}${tree(232, 270, .7, P.g2, P.g3)}
<rect x="0" y="352" width="390" height="40" fill="${FLOOR}"/><path d="M0 352h390M0 392h390" stroke="${FLOOR_LINE}" stroke-width="2"/>${Array.from({ length: 10 }, (_, i) => `<rect x="${i * 44 + 8}" y="370" width="22" height="4" rx="2" fill="#FFFFFF" opacity=".8"/>`).join('')}
<rect x="130" y="406" width="64" height="8" rx="4" fill="${P.wood2}"/><rect x="128" y="420" width="68" height="8" rx="4" fill="${P.wood2}"/><path d="M136 428v26M188 428v26" stroke="${P.wood3}" stroke-width="5" stroke-linecap="round"/>
${kanki(-22, 412, 112, P.k.pink, { eyes: 'happy', mouth: 'smile', blush: true, hat: 'beanie', scarf: P.purple, cls: '{{pKanki}}' })}${arm('M78 512q14-6 22-26', P.k.pink)}${arm('M20 552q-14-10-10-30', P.k.pink, 'wave')}
<sc-if value="{{phoneOk}}" hint-placeholder-val="{{false}}"><g class="envFly2"><rect x="-14" y="-10" width="28" height="20" rx="4" fill="#fff" stroke="${P.ink}" stroke-width="1.6"/><path d="M-14 -8l14 10 14-10" stroke="${P.pink}" stroke-width="2.4" fill="none"/></g></sc-if>`,
    `<linearGradient id="psky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9E9FF"/><stop offset="1" stop-color="#F0FAF4"/></linearGradient>`,
  );
};

// 4 · Kod: arka plan; telefon sayfada çizilir
const codeBg = () => {
  const r = rnd(33);
  const env = Array.from({ length: 9 }, (_, i) => { const x = Math.round(r() * 360), y = Math.round(r() * 780), rot = Math.round(r() * 40 - 20); return `<g class="drift d${i % 3 + 1}" opacity=".9"><g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-14" y="-10" width="28" height="20" rx="4" fill="#FFFFFF" stroke="${P.mintLine}" stroke-width="1.6"/><path d="M-14 -8l14 10 14-10" stroke="${[P.pink, P.purple, P.g5][i % 3]}" stroke-width="2" fill="none"/></g></g>`; }).join('');
  const bub = Array.from({ length: 7 }, (_, i) => { const x = Math.round(r() * 340), y = Math.round(r() * 780); return `<g class="drift d${i % 3 + 1}"><rect x="${x}" y="${y}" width="44" height="22" rx="11" fill="${[P.g1, '#EDE6FF', '#FFE1EC'][i % 3]}"/><circle cx="${x + 12}" cy="${y + 11}" r="2.4" fill="${P.ink}" opacity=".5"/><circle cx="${x + 22}" cy="${y + 11}" r="2.4" fill="${P.ink}" opacity=".5"/><circle cx="${x + 32}" cy="${y + 11}" r="2.4" fill="${P.ink}" opacity=".5"/></g>`; }).join('');
  return svg(
    `<rect width="390" height="844" fill="url(#kbg)"/><rect width="390" height="844" fill="url(#kdots)"/>${bub}${env}
<circle cx="195" cy="420" r="230" fill="#FFFFFF" opacity=".5" class="pulse"/>
${kanki(-10, 676, 92, P.k.mint, { eyes: 'wink', mouth: 'smile', hat: 'band', scarf: P.orange, cls: '{{kodKanki}}' })}${arm('M70 734q20-8 26-30', P.k.mint)}
${kanki(316, 694, 82, P.k.yellow, { eyes: 'wide', mouth: 'o', hat: 'leaf', cls: 'peek p2' })}${arm('M322 744q-14-6-18-24', P.k.yellow)}
<g class="planeFly"><path d="M300 150l60-22-24 52-10-18z" fill="#FFFFFF" stroke="${P.mintLine}" stroke-width="1.4"/><path d="M326 162l10 18 4-14z" fill="#D6E6DA"/><path d="M300 150q-40 10-70 -10" stroke="${P.g4}" stroke-dasharray="4 6" stroke-width="2" fill="none"/></g>
${spark(30, 120, P.orange, 'tw', 1.2)}${spark(356, 300, P.pink, 'tw tw2', 1.2)}${spark(24, 600, P.g5, 'tw tw3', 1)}`,
    `<linearGradient id="kbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E4F4EA"/><stop offset="1" stop-color="#EEF5EF"/></linearGradient>` + dotsPat('kdots', P.g6, .07, 18),
  );
};

// 5 · Ad: kafenin duvarı, neon isim tabelası, merdivende boyacı kanki
const name = () => svg(
  `${wall(0, 520)}${wainscot(300, 110)}
<rect x="26" y="108" width="338" height="150" rx="24" fill="${P.ink}"/><rect x="34" y="116" width="322" height="134" rx="18" fill="#100C26"/><rect x="34" y="116" width="322" height="134" rx="18" fill="url(#ngrid)"/>

<text x="195" y="142" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-weight="800" font-size="11" letter-spacing="4" fill="#CDEFD9" filter="url(#nglow)" class="neon">MERHABA, BEN</text>
${[[40, 122], [350, 122], [40, 236], [350, 236]].map(([x, y], i) => `<circle class="bulb" style="animation-delay:${i * .4}s" cx="${x}" cy="${y}" r="4" fill="${P.orange}"/>`).join('')}
${plant(28, 300, .9, P.k.yellow)}<rect x="300" y="268" width="70" height="34" rx="6" fill="#FFFFFF"/><rect x="306" y="274" width="58" height="22" rx="4" fill="${P.g1}"/><circle cx="318" cy="285" r="5" fill="${P.pink}"/><rect x="328" y="281" width="28" height="3" rx="1.5" fill="${P.g5}"/><rect x="328" y="288" width="20" height="3" rx="1.5" fill="${P.g5}"/>
${floor(410, 520)}
<g><path d="M240 256L276 420M300 256L336 420" stroke="${P.wood2}" stroke-width="7" stroke-linecap="round"/>${[290, 322, 354, 386].map((y) => `<path d="M${240 + (y - 256) * .22} ${y}h60" stroke="${P.wood2}" stroke-width="5" stroke-linecap="round"/>`).join('')}</g>
${kanki(262, 266, 76, P.k.yellow, { eyes: 'focus', mouth: 'tongue', blush: true, hat: 'painter', apron: '#FFFFFF', cls: '{{nKanki}}' })}
<g transform="translate(12 60)"><g class="{{brushCls}}" style="transform-origin:258px 262px">${arm('M258 262q-20-8-30-26', P.k.yellow)}<rect x="214" y="214" width="10" height="26" rx="3" fill="${P.wood3}" transform="rotate(-30 219 227)"/><path d="M208 204q6-6 14 0l-2 12h-10z" fill="{{neonColor}}" transform="rotate(-30 215 210)"/></g>
</g><g class="drip"><circle cx="232" cy="328" r="3" fill="{{neonColor}}"/></g>
<rect x="276" y="398" width="36" height="26" rx="4" fill="#FFFFFF" stroke="${P.mintLine}" stroke-width="2"/><path d="M276 406h36" stroke="{{neonColor}}" stroke-width="6"/>
${kanki(8, 330, 66, P.k.purple, { eyes: 'wide', mouth: 'o', hat: 'beret', cls: 'bob b2' })}${arm('M64 370q14-12 10-28', P.k.purple, 'wave')}${kanki(70, 350, 50, P.k.blue, { eyes: 'happy', mouth: 'smile', cls: 'bob b1' })}
${spark(150, 290, P.pink, 'tw')}${spark(190, 74, P.orange, 'tw tw2')}<rect y="440" width="390" height="80" fill="url(#nfade)"/>`,
  `<pattern id="ntile" width="30" height="30" patternUnits="userSpaceOnUse"><rect width="30" height="30" fill="none" stroke="#E2D7FA" stroke-width="2"/></pattern>` + stripePat('nstr', '#E7DDFB', '#EEE7FC', 10) +
  `<pattern id="ngrid" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r=".9" fill="#FFFFFF" opacity=".07"/></pattern><filter id="nglow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>` + fade('nfade'),
);

// 6 · Doğum: parti odası, balonlar, pasta, hediyeler
const balloon = (x, y, c, d) => `<g class="balloon" style="animation-delay:${d}s"><path d="M${x} ${y + 34}q-6 30 4 70" stroke="${P.muted}" stroke-width="1.2" fill="none" opacity=".6"/><ellipse cx="${x}" cy="${y}" rx="22" ry="27" fill="${c}"/><path d="M${x - 4} ${y + 26}h8l-4 6z" fill="${c}"/><ellipse cx="${x - 8}" cy="${y - 10}" rx="5" ry="8" fill="#FFFFFF" opacity=".4"/></g>`;
const gift = (x, y, w, h, c, rib) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${c}"/><rect x="${x + w / 2 - 4}" y="${y}" width="8" height="${h}" fill="${rib}"/><rect x="${x - 3}" y="${y - 8}" width="${w + 6}" height="10" rx="3" fill="${c}"/><rect x="${x + w / 2 - 4}" y="${y - 8}" width="8" height="10" fill="${rib}"/><path d="M${x + w / 2} ${y - 8}q-12-12-14 0zM${x + w / 2} ${y - 8}q12-12 14 0z" fill="${rib}"/>${sh(x + w / 2, y + h, w / 2 + 4, 3)}`;
const birth = () => svg(
  `${wall(0, 520)}${wainscot(300, 100)}
${Array.from({ length: 10 }, (_, i) => `<path d="M${i * 42 - 6} 156l21 26 21-26z" fill="${[P.pink, P.orange, P.k.mint, P.purple, P.k.blue][i % 5]}"/>`).join('')}<path d="M-6 156q201 22 402 0" stroke="${P.ink}" stroke-width="1.4" fill="none" opacity=".4"/>

${balloon(40, 200, P.pink, 0)}${balloon(80, 236, P.purple, 2.2)}${balloon(350, 196, P.k.mint, .8)}${balloon(312, 236, P.orange, 1.6)}
${Array.from({ length: 26 }, (_, i) => { const r = rnd(41 + i); return `<rect class="conf" style="animation-delay:${(r() * 4).toFixed(1)}s" x="${Math.round(r() * 380)}" y="${Math.round(150 + r() * 130)}" width="5" height="9" rx="2" fill="${[P.pink, P.orange, P.k.mint, P.purple, P.k.blue][i % 5]}" transform="rotate(${Math.round(r() * 90)} 0 0)"/>`; }).join('')}
${floor(400, 520)}
<rect x="16" y="372" width="358" height="12" rx="6" fill="#FFFFFF"/><path d="M22 384h346l-10 16H32z" fill="#FFD3E1"/>${Array.from({ length: 12 }, (_, i) => `<path d="M${30 + i * 28} 384q14 14 28 0" fill="#FFFFFF"/>`).join('')}
${sh(160, 372, 90, 8, .12)}<rect x="88" y="302" width="144" height="70" rx="16" fill="${P.pink}"/><path d="M88 322q12 12 24 0t24 0t24 0t24 0t24 0t24 0" stroke="#FFFFFF" stroke-width="7" fill="none"/>${[100, 124, 148, 172, 196, 220].map((x, i) => `<circle cx="${x}" cy="352" r="3" fill="${[P.orange, P.k.mint, P.purple][i % 3]}"/>`).join('')}
<rect x="104" y="254" width="112" height="52" rx="14" fill="#FFF7E6"/><path d="M104 270q10 8 19 0t19 0t18 0t19 0t18 0t19 0" stroke="${P.pink}" stroke-width="5" fill="none"/><circle cx="118" cy="290" r="4" fill="#E0336F"/><circle cx="160" cy="294" r="4" fill="#E0336F"/><circle cx="202" cy="290" r="4" fill="#E0336F"/>

${gift(250, 340, 40, 32, P.purple, P.orange)}${gift(296, 350, 30, 22, P.k.mint, P.pink)}${gift(40, 346, 34, 26, P.k.blue, P.k.yellow)}
${kanki(316, 272, 72, P.k.yellow, { eyes: 'happy', mouth: 'horn', hat: 'party', blush: true, cls: '{{bKanki}}' })}${arm('M322 316q-14-10-10-28', P.k.yellow, 'wave')}
${kanki(-2, 284, 58, P.k.blue, { eyes: 'open', mouth: 'open', hat: 'party2', cls: 'bob b3' })}
<sc-if value="{{lit}}" hint-placeholder-val="{{false}}"><g>${spark(130, 170, P.orange, 'burst', 1.4)}${spark(196, 150, P.pink, 'burst b2', 1.6)}${spark(250, 186, P.purple, 'burst b3', 1.2)}</g></sc-if>
<rect y="440" width="390" height="80" fill="url(#bfade)"/>`,
  dotsPat('bdots', P.pink, .1, 16) + fade('bfade'),
);

// 7 · Cinsiyet: kabin, perde kapanır
const gender = () => svg(
  `${wall(0, 460)}
<rect x="36" y="104" width="318" height="268" rx="22" fill="${P.ink}"/><rect x="48" y="144" width="294" height="228" rx="10" fill="#FFF7E6"/><rect x="48" y="144" width="294" height="228" rx="10" fill="url(#gstr)" opacity=".5"/>
<rect x="36" y="104" width="318" height="40" rx="22" fill="${P.g5}"/><text x="195" y="130" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-weight="800" font-size="13" letter-spacing="3" fill="#FFFFFF">SADECE SEN</text>
${kanki(150, 200, 92, P.k.purple, { eyes: 'open', mouth: 'smile', blush: true, hat: 'beret', cls: 'bob' })}
<g style="transition:transform .7s cubic-bezier(.3,1.2,.5,1);transform:translateX({{curL}}px)"><rect x="48" y="144" width="148" height="228" fill="${P.pink}"/>${[62, 88, 114, 140, 166].map((x) => `<path d="M${x} 144v228" stroke="#E0336F" stroke-width="6"/>`).join('')}<path d="M48 372q74 -10 148 0" stroke="#E0336F" stroke-width="4" fill="none"/></g>
<g style="transition:transform .7s cubic-bezier(.3,1.2,.5,1);transform:translateX({{curR}}px)"><rect x="194" y="144" width="148" height="228" fill="${P.pink}"/>${[208, 234, 260, 286, 312].map((x) => `<path d="M${x} 144v228" stroke="#E0336F" stroke-width="6"/>`).join('')}</g>
<rect x="44" y="138" width="302" height="12" rx="6" fill="#C9A24A"/>${Array.from({ length: 12 }, (_, i) => `<circle cx="${62 + i * 24}" cy="146" r="4.5" fill="${P.orange}"/>`).join('')}
<sc-if value="{{gPicked}}" hint-placeholder-val="{{false}}"><g class="popBadge"><circle cx="195" cy="234" r="34" fill="#FFFFFF" stroke="${P.ink}" stroke-width="3"/><rect x="179" y="230" width="32" height="24" rx="6" fill="${P.ink}"/><path d="M185 230v-6a10 10 0 0 1 20 0v6" stroke="${P.ink}" stroke-width="5" fill="none"/><circle cx="195" cy="241" r="3" fill="${P.orange}"/></g></sc-if>
${plant(22, 372, .8, P.k.yellow)}${plant(368, 372, .8, P.k.blue)}${floor(372, 472)}
${kanki(6, 312, 60, P.k.mint, { eyes: 'side', mouth: 'smile', cls: 'peek' })}${kanki(326, 316, 58, P.k.pink, { eyes: 'wink', mouth: 'smile', hat: 'bow', cls: 'peek p2' })}
<rect y="380" width="390" height="60" fill="url(#gfade)"/>`,
  dotsPat('gdots', P.purple, .08, 16) + stripePat('gstr', '#FFF7E6', '#FCEFD6', 12) + fade('gfade'),
);

// 8 · Fotoğraf: fotoğraf kabini, ip üstünde polaroidler, sehpada kamera
const polaroid = (x, y, rot, c, k) => `<g transform="rotate(${rot} ${x + 22} ${y})"><path d="M${x + 22} ${y - 6}v6" stroke="${P.wood3}" stroke-width="2"/><rect x="${x}" y="${y}" width="44" height="52" rx="2" fill="#FFFFFF" stroke="${P.mintLine}"/><rect x="${x + 4}" y="${y + 4}" width="36" height="34" fill="${c}"/>${kanki(x + 12, y + 10, 20, k, { eyes: 'happy', cls: '' })}</g>`;
const photo = () => svg(
  `${wall(0, 520)}${wainscot(300, 96)}

<rect x="196" y="110" width="174" height="266" rx="18" fill="${P.ink}"/><rect x="196" y="110" width="174" height="44" rx="18" fill="${P.g5}"/><text x="283" y="139" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-weight="800" font-size="15" letter-spacing="3" fill="#FFFFFF" class="neon">FOTO</text>
<rect x="210" y="160" width="146" height="186" rx="8" fill="#FFF7E6"/><path d="M210 160h74v186h-74z" fill="${P.pink}"/>${[220, 236, 252, 268].map((x) => `<path d="M${x} 160v186" stroke="#E0336F" stroke-width="4"/>`).join('')}
<rect x="300" y="350" width="48" height="8" rx="4" fill="#3A3560"/>
<sc-if value="{{hasPhoto}}" hint-placeholder-val="{{false}}"><g class="polaroid"><rect x="296" y="356" width="56" height="66" rx="3" fill="#FFFFFF" stroke="${P.mintLine}"/><rect x="301" y="361" width="46" height="44" fill="url(#fav)"/><circle cx="324" cy="379" r="9" fill="#FFFFFF" opacity=".85"/><rect x="314" y="390" width="20" height="10" rx="5" fill="#FFFFFF" opacity=".85"/></g></sc-if>
${kanki(286, 232, 78, P.k.mint, { eyes: 'happy', mouth: 'open', blush: true, hat: 'band', cls: '{{fKanki}}' })}${arm('M290 272q-16-12-12-30', P.k.mint, 'wave')}<path d="M276 238l-4-10M282 236l2-10" stroke="${P.k.mint}" stroke-width="5" stroke-linecap="round" class="wave"/>
<path d="M70 396l24-120M130 396l-24-120M100 396v-118" stroke="${P.ink}" stroke-width="5" stroke-linecap="round"/>
<g class="{{camCls}}"><rect x="56" y="214" width="96" height="62" rx="12" fill="${P.ink}"/><rect x="62" y="220" width="84" height="8" rx="4" fill="#FFFFFF" opacity=".12"/><rect x="72" y="204" width="28" height="14" rx="4" fill="${P.ink}"/><circle cx="104" cy="247" r="22" fill="#2E2A5A"/><circle cx="104" cy="247" r="14" fill="${P.purple}"/><circle cx="110" cy="241" r="5" fill="#fff" opacity=".7"/><rect x="128" y="222" width="16" height="9" rx="3" fill="{{bulbFill}}"/></g>
<sc-if value="{{flash}}" hint-placeholder-val="{{false}}"><g class="flashBurst"><circle cx="136" cy="226" r="60" fill="#FFFFFF" opacity=".9"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M136 226l${Math.round(Math.cos(a * Math.PI / 180) * 90)} ${Math.round(Math.sin(a * Math.PI / 180) * 90)}" stroke="${P.orange}" stroke-width="5" stroke-linecap="round"/>`).join('')}</g></sc-if>
${floor(396, 520)}${kanki(150, 296, 64, P.k.purple, { eyes: 'shades', mouth: 'smile', scarf: P.orange, cls: 'bob b2' })}
`,
  dotsPat('fdots', P.orange, .12, 16) + `<linearGradient id="fav" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7B5CFF"/><stop offset="1" stop-color="#FF4F8B"/></linearGradient>` + fade('ffade'),
);

// 9 · 18 yaş altı: kapalı kapı
const under = () => svg(
  `<rect width="390" height="520" fill="url(#skyC)"/>${cloud(30, 70, .7)}${cloud(250, 40, .6, 'drift d2')}
${wall(150, 450)}<rect x="0" y="150" width="390" height="300" fill="url(#ubrick)"/>
<rect x="116" y="196" width="158" height="254" rx="12" fill="${P.g6}"/><rect x="128" y="208" width="134" height="242" rx="6" fill="${P.g5}"/><circle cx="244" cy="330" r="6" fill="${P.orange}"/><rect x="146" y="226" width="98" height="80" rx="6" fill="#FFFFFF" opacity=".25"/>
<circle cx="195" cy="168" r="30" fill="#FFFFFF" stroke="${P.pink}" stroke-width="5"/><text x="195" y="177" text-anchor="middle" font-family="Plus Jakarta Sans,sans-serif" font-weight="800" font-size="22" fill="${P.ink}">18+</text>
${plant(96, 450, 1, P.pink)}${plant(296, 450, 1, P.purple)}${floor(450, 520)}
${kanki(30, 351, 74, P.k.yellow, { eyes: 'sad', mouth: 'frown', hat: 'party', cls: 'sigh' })}
<rect y="460" width="390" height="60" fill="url(#ufade)"/>`,
  `<linearGradient id="usky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D4EEFF"/><stop offset="1" stop-color="#F3FBF6"/></linearGradient><pattern id="ubrick" width="44" height="24" patternUnits="userSpaceOnUse"><rect x="1" y="1" width="42" height="10" rx="2" fill="#E6F0E8"/><rect x="-21" y="13" width="42" height="10" rx="2" fill="#E6F0E8"/><rect x="23" y="13" width="42" height="10" rx="2" fill="#E6F0E8"/></pattern>` + fade('ufade'),
);

// 10 · Son
const done = () => svg(
  `${wall(0, 520)}<circle cx="195" cy="250" r="190" fill="${P.g1}" class="pulse"/><circle cx="195" cy="250" r="130" fill="#FFFFFF" opacity=".7" class="pulse p2"/>
${wordmark(120, 90, 46, 'wmd')}
${[0, 1, 2, 3].map((i) => kanki(46 + i * 78, 250 + [8, 0, 4, 10][i], 78, [P.k.pink, P.k.mint, P.k.yellow, P.k.purple][i], { eyes: 'happy', mouth: 'open', blush: true, hat: ['party', 'beanie', 'band', 'beret'][i], cls: `cheerLoop b${i}` })).join('')}
${Array.from({ length: 30 }, (_, i) => { const r = rnd(90 + i); return `<rect class="conf" style="animation-delay:${(r() * 3).toFixed(1)}s" x="${Math.round(r() * 380)}" y="${Math.round(150 + r() * 120)}" width="6" height="11" rx="2" fill="${[P.pink, P.orange, P.k.mint, P.purple, P.k.blue][i % 5]}"/>`; }).join('')}
${floor(400, 470)}<rect y="420" width="390" height="60" fill="url(#dfade)"/>`,
  fade('dfade'),
);

module.exports = { welcome, consents, phone, codeBg, name, birth, gender, photo, under, done, wordmark, P };
