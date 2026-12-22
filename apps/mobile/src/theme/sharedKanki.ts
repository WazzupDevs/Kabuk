// Ortak kanki (deneme özelliği `shared_kanki`; docs/decisions/ortak-kanki.md; the owner's pick,
// 22 Aralık): the drawing of the kanki two friends share. Round, not a capsule: it is nobody's own
// (rule 4). The head piece follows one's film kind, what it holds the other's song kind, and its
// two halves their colours. On a 114 × 110 grid, the feet at 104.
import type { FilmKind, SongKind } from '@shared/kimya.ts';
import type { KankiMood, KankiStage } from '@shared/sharedKanki.ts';

const INK = '#14112B';

const FILM_COLOR: Record<FilmKind, string> = {
  dr: '#6C8CFF',
  sc: '#F2B53A',
  gr: '#8C6CFF',
  km: '#FF7A59',
  rm: '#FF5C93',
  ak: '#FF6A3D',
  kr: '#8467D6',
  bk: '#00B8A9',
  an: '#4FD1A5',
  bg: '#D7A64A',
};
const SONG_COLOR: Record<SongKind, string> = {
  po: '#FF8FB5',
  ro: '#F0523D',
  ar: '#D94A7B',
  tu: '#E39A4B',
  rp: '#3BA9FF',
  el: '#7C5CFF',
  sl: '#FFB08F',
  cz: '#3E7BD9',
  kl: '#B9A6FF',
  in: '#3FAE8A',
};

// {A} the film side's colour, {B} the song side's, {D} the film side's darker.
const HEAD: Record<FilmKind, string> = {
  dr: '<path d="M50 34C38 26 44 14 54 8c-1 8 9 10 7 19-1 4-5 7-11 7Z" fill="{A}"/><path d="M50 32c-5-6-1-12 4-16" stroke="#fff" stroke-opacity=".5" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
  sc: '<path d="M31 32C32 14 41 13 50 17c9-4 18-3 19 15Z" fill="#3B3458"/><path d="M31 27h38v6H31Z" fill="#E0402C"/><ellipse cx="50" cy="34" rx="31" ry="5" fill="#2A2442"/>',
  gr: '<path d="M28 44L23 15l19 18ZM72 44l5-29-19 18Z" fill="{D}"/><path d="M29 35l-2-12 8 8ZM71 35l2-12-8 8Z" fill="#FFD23F"/>',
  km: '<path d="M34 36L52 6l14 28Z" fill="#FF4F8B"/><path d="M40 27l22-3M46 17l10-2" stroke="#FFD23F" stroke-width="4" stroke-linecap="round"/><circle cx="52" cy="7" r="5.5" fill="#fff"/>',
  rm: '<path d="M42 36Q38 24 32 20M58 36q4-12 10-16" stroke="{D}" stroke-width="3" fill="none"/><path d="M32 24c-12-7-7-15 0-10 7-5 12 3 0 10ZM68 24c-12-7-7-15 0-10 7-5 12 3 0 10Z" fill="#FF4F8B"/>',
  ak: '<path d="M24 45Q50 30 76 45l-2 8Q50 38 26 53Z" fill="#E0402C"/><path d="M75 45l16-8-4 9 8 5-20 2Z" fill="#B82E1E"/>',
  kr: '<path d="M34 38C28 30 18 30 10 34 12 22 20 14 30 14l1 8 6-4 5 16ZM66 38c6-8 16-8 24-4-2-12-10-20-20-20l-1 8-6-4-5 16Z" fill="#3B2F66"/>',
  bk: '<path d="M42 35L34 14M58 35l8-21" stroke="{D}" stroke-width="3.4" stroke-linecap="round"/><circle cx="33" cy="12" r="6" fill="#5EF0E0"/><circle cx="67" cy="12" r="6" fill="#FFB547"/><path d="M31 10l2-1M65 10l2-1" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
  an: '<circle cx="28" cy="38" r="12" fill="{A}"/><circle cx="72" cy="38" r="12" fill="{B}"/><circle cx="28" cy="38" r="6" fill="#FF9DC0"/><circle cx="72" cy="38" r="6" fill="#FF9DC0"/>',
  bg: '<path d="M32 33C32 18 40 13 50 13s18 5 18 20Z" fill="#E3C98C"/><path d="M50 13v18" stroke="#B99A55" stroke-width="2.4"/><ellipse cx="50" cy="34" rx="29" ry="5.5" fill="#CDAF6B"/>',
};

// Drawn round 0,0, about 12 each way.
const HELD: Record<SongKind, string> = {
  po: '<path d="M-3 4l6 0 2 16h-10Z" fill="#3B3458"/><circle cy="-2" r="8" fill="#FFD23F"/><path d="M-6-4h12M-7 0h14M-2-9v14M3-9v14" stroke="#B88A00" stroke-width="1.2"/>',
  ro: '<path d="M4-15L-9 3h7l-4 15L10-3H2Z" fill="#FFD23F" stroke="#E89A00" stroke-width="1.5" stroke-linejoin="round"/>',
  ar: '<path d="M0 0v19" stroke="#2F8F4E" stroke-width="3"/><path d="M0 11q8-1 8-6-8 0-8 6Z" fill="#3FAE5A"/><circle cy="-5" r="9" fill="#E0315F"/><path d="M-4-5a4 4 0 1 1 5 4M-6-1a7 7 0 0 0 12-2" stroke="#8F1238" stroke-width="1.8" fill="none"/>',
  tu: '<g transform="rotate(24)"><path d="M-1.8-20h3.6V6h-3.6Z" fill="#7A4A22"/><ellipse cy="10" rx="8" ry="10" fill="#C98A46"/><circle cy="8" r="2.6" fill="#5A3420"/><path d="M-.8-18V14M.8-18V14" stroke="#fff" stroke-width=".6"/></g>',
  rp: '<rect x="-12" y="-8" width="24" height="18" rx="4" fill="#3B3458"/><circle cx="-5.5" cy="2" r="4" fill="#5EF0E0"/><circle cx="5.5" cy="2" r="4" fill="#5EF0E0"/><circle cx="-5.5" cy="2" r="1.5" fill="#14112B"/><circle cx="5.5" cy="2" r="1.5" fill="#14112B"/><path d="M-7-8v-5H7v5" stroke="#3B3458" stroke-width="2.6" fill="none"/>',
  el: '<circle r="11" fill="#7C5CFF"/><path d="M-11 0h22M-9-6H9M-9 6H9M0-11v22M-5-10q-4 10 0 20M5-10q4 10 0 20" stroke="#D9CEFF" stroke-width="1.3" fill="none"/><path d="M-5-6l3-2" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
  sl: '<path d="M0 14C-20 0-12-14 0-6 12-14 20 0 0 14Z" fill="#FF7A59"/><path d="M-8-3q1-4 5-4" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/>',
  cz: '<path d="M-3 10V-12l14-3V6" stroke="#E89A00" stroke-width="3.4" fill="none"/><ellipse cx="-7" cy="11" rx="5.5" ry="4.4" fill="#FFB547"/><ellipse cx="7" cy="7" rx="5.5" ry="4.4" fill="#FFB547"/>',
  kl: '<g transform="rotate(28)"><path d="M0-20V6" stroke="#FFF4E8" stroke-width="3" stroke-linecap="round"/><path d="M0-20V6" stroke="#B9A98F" stroke-width=".8"/><circle cy="8" r="4.6" fill="#8A3B1F"/></g>',
  in: '<rect x="-13" y="-9" width="26" height="18" rx="3.4" fill="#F3E6CC"/><rect x="-9" y="-5" width="18" height="8" rx="4" fill="#E0402C"/><circle cx="-4.5" cy="-1" r="2.3" fill="#fff"/><circle cx="4.5" cy="-1" r="2.3" fill="#fff"/><path d="M-6 9l2-3h8l2 3Z" fill="#B9A98F"/>',
};

function shade(hex: string): string {
  const part = (i: number) =>
    Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.72)
      .toString(16)
      .padStart(2, '0');
  return `#${part(1)}${part(3)}${part(5)}`;
}

const BODY = 'M50 32C72 32 82 50 82 68C82 88 70 98 50 98C30 98 18 88 18 68C18 50 28 32 50 32Z';

const EYES: Record<KankiMood, string> = {
  awake: `<circle cx="42" cy="62.5" r="5" fill="${INK}"/><circle cx="58" cy="62.5" r="5" fill="${INK}"/><circle cx="43.8" cy="60.6" r="1.7" fill="#fff"/><circle cx="59.8" cy="60.6" r="1.7" fill="#fff"/>`,
  happy: `<path d="M37 64q5-6.5 10 0M53 64q5-6.5 10 0" stroke="${INK}" stroke-width="3.2" fill="none" stroke-linecap="round"/>`,
  sleep: `<path d="M37 62q5 4.5 10 0M53 62q5 4.5 10 0" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
};
const MOUTH: Record<KankiMood, string> = {
  awake: `<path d="M45.5 79q4.5 4 9 0" stroke="${INK}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  happy: `<path d="M43 78Q50 89 57 78Z" fill="${INK}"/><path d="M46.5 82.5q3.5-2 7 0q-3.5 4-7 0Z" fill="#FF7A9A"/>`,
  sleep: `<ellipse cx="50" cy="81" rx="2.6" ry="2" fill="${INK}"/>`,
};

const SHADOW = '<ellipse cx="50" cy="104" rx="27" ry="4" fill="#0B1F16" fill-opacity="0.18"/>';
const svg = (inside: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 114 110">${SHADOW}${inside}</svg>`;

// Before both have a kimya: the egg, in the colours of nobody yet.
export const KANKI_EGG_XML = svg(
  '<path d="M50 30C68 30 80 56 80 74C80 92 67 103 50 103C33 103 20 92 20 74C20 56 32 30 50 30Z" fill="#FFF6E6"/><path d="M50 30C68 30 80 56 80 74C80 92 67 103 50 103C66 90 70 56 50 30Z" fill="#E9D9BC"/><circle cx="37" cy="66" r="7" fill="#FF5C93"/><circle cx="60" cy="80" r="9" fill="#3BA9FF"/><circle cx="58" cy="52" r="5" fill="#F2B53A"/><circle cx="36" cy="87" r="4.5" fill="#4FD1A5"/><path d="M36 46q3-7 8-9" stroke="#fff" stroke-width="4" stroke-linecap="round" fill="none"/>',
);

const sparkle = (x: number, y: number, r: number) =>
  `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="#FFD23F"/>`;

export function sharedKankiXml(
  film: FilmKind,
  song: SongKind,
  stage: KankiStage,
  mood: KankiMood,
): string {
  const a = FILM_COLOR[film];
  const b = SONG_COLOR[song];
  const da = shade(a);
  const db = shade(b);
  const defs = `<defs><linearGradient id="sk-g" x1="0" y1="0.2" x2="1" y2="0.8"><stop offset="0.28" stop-color="${a}"/><stop offset="0.72" stop-color="${b}"/></linearGradient><clipPath id="sk-c"><path d="${BODY}"/></clipPath></defs>`;
  const body = `<path d="${BODY}" fill="url(#sk-g)"/><g clip-path="url(#sk-c)"><path d="M66 30Q84 70 52 100H90V30Z" fill="${INK}" fill-opacity="0.13"/><ellipse cx="35" cy="43" rx="8" ry="4.5" transform="rotate(-35 35 43)" fill="#fff" fill-opacity="0.42"/></g><rect x="29.5" y="51" width="41" height="23" rx="11.5" fill="#fff"/>${EYES[mood]}<ellipse cx="29" cy="78" rx="4.5" ry="2.8" fill="#FF4F8B" fill-opacity="0.38"/><ellipse cx="71" cy="78" rx="4.5" ry="2.8" fill="#FF4F8B" fill-opacity="0.38"/>${MOUTH[mood]}`;
  const snore =
    mood === 'sleep'
      ? `<path d="M80 36h8l-8 9h8M92 20h10l-10 11h10" fill="none" stroke="${db}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`
      : '';
  // Just hatched: a tuft, still in the lower half of its shell.
  if (stage === 'chick') {
    return svg(
      `${defs}<g transform="translate(11 24) scale(0.78)"><path d="M50 34q-2-9 5-12" stroke="${da}" stroke-width="4" fill="none" stroke-linecap="round"/>${body}<path d="M14 74l9 8l9-9l9 10l9-10l9 10l9-10l9 9l9-8C87 94 71 104 50 104C29 104 13 94 14 74Z" fill="#FFF6E6"/><path d="M77 82l9-8C87 94 71 104 50 104C66 100 75 92 77 82Z" fill="#E9D9BC"/><circle cx="36" cy="93" r="4" fill="${a}"/><circle cx="60" cy="94" r="5" fill="${b}"/></g>${snore}`,
    );
  }
  const legend = stage === 'legend';
  const glow = legend
    ? `<circle cx="50" cy="62" r="46" fill="${a}" fill-opacity="0.16"/><circle cx="50" cy="62" r="39" fill="${b}" fill-opacity="0.2"/>`
    : '';
  const feet = `<ellipse cx="38" cy="99" rx="8.5" ry="5" fill="${da}"/><ellipse cx="62" cy="99" rx="8.5" ry="5" fill="${db}"/>`;
  const head = HEAD[film].replaceAll('{A}', a).replaceAll('{B}', b).replaceAll('{D}', da);
  const held =
    stage === 'little' ? '' : `<g transform="translate(97 63) scale(1.12)">${HELD[song]}</g>`;
  const arms = `<ellipse cx="17" cy="74" rx="5.5" ry="9" transform="rotate(24 17 74)" fill="${da}"/>`;
  const hand = `<ellipse cx="84" cy="74" rx="5.5" ry="9" transform="rotate(-34 84 74)" fill="${db}"/>`;
  const stars = legend ? sparkle(9, 40, 8) + sparkle(98, 34, 7) + sparkle(6, 88, 5) : '';
  const whole = `${glow}${feet}${arms}${body}${head}${held}${hand}${stars}${snore}`;
  return svg(
    stage === 'little'
      ? `${defs}<g transform="translate(8 16) scale(0.85)">${whole}</g>`
      : `${defs}${whole}`,
  );
}

// In the conversation: standing over the message bar at the right, in the row the typing dots
// share; the row keeps its height whatever it draws, so nothing moves as the kanki comes.
export const SHARED_KANKI = {
  row: 52,
  width: 54,
  height: 52,
  // Its card: the picture and the growth's bar.
  card: { width: 145, height: 140, bar: 8 },
  breathMs: 2800,
  wobbleMs: 3400,
} as const;
