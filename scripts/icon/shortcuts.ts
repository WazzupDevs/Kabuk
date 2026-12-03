// The launcher's static shortcuts (long press on the app icon; the owner's call, 3 Aralık):
// Mesajlar, Keşfet, Kapsülünü süsle, Aktiviteler. Each icon is the app's own drawing in the mark's
// purple on white: the tab icons of src/aura/TabGlyph.tsx (Mesajlar the two bubbles, Keşfet the
// compass, Aktiviteler the ticket) and Süsle's star (the "Kapsülünü süsle" button's, here as a
// line like the others). Android 8 and later mask an adaptive icon (108 dp canvas, the glyph inside
// the 66 dp safe circle); Android 7.1 draws the flat 48 dp disc. scripts/build-icons.ts rasterises
// them; app.config.ts → withShortcuts puts them in res/.
import { COLORS } from './mark.ts';

export const SHORTCUT_IDS = ['messages', 'explore', 'capsule', 'activities'] as const;
export type ShortcutId = (typeof SHORTCUT_IDS)[number];

export const SHORTCUT_BACKGROUND = '#FFFFFF';
export const SHORTCUT_GLYPH = COLORS.purple;
// The adaptive canvas and the glyph's 24 units on it (inside the 66 dp safe circle).
export const SHORTCUT_ADAPTIVE = 108;
export const SHORTCUT_GLYPH_DP = 40;
// The flat icon of Android 7.1: a 44 dp disc on a 48 dp canvas, the glyph 24 dp.
export const SHORTCUT_LEGACY = 48;

const SW = 1.9;
const line = `fill="none" stroke="${SHORTCUT_GLYPH}" stroke-width="${SW}" stroke-linecap="round" stroke-linejoin="round"`;

// Two outlined rounded boxes, the back one hidden where the front one lies over it.
function pair(id: string): string {
  const back = { x: 2.6, y: 3.8, w: 13.4, h: 10.4, r: 5.2 };
  const front = { x: 8, y: 9.8, w: 13.4, h: 10.4, r: 5.2 };
  const r = (b: typeof back, paint: string) =>
    `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${b.r}" ${paint}/>`;
  return (
    `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">` +
    `<rect width="24" height="24" fill="#fff"/>${r(front, `fill="#000" stroke="#000" stroke-width="${SW + 3.2}"`)}` +
    `</mask></defs>` +
    `<g mask="url(#${id})">${r(back, line)}</g>${r(front, line)}`
  );
}

const TICKET =
  'M5.6 5.2h12.8a2 2 0 0 1 2 2v2.2a2.6 2.6 0 0 0 0 5.2v2.2a2 2 0 0 1-2 2H5.6a2 2 0 0 1-2-2v-2.2a2.6 2.6 0 0 0 0-5.2V7.2a2 2 0 0 1 2-2z';
const STAR =
  'M12 3.2L14.47 9.4L21.13 9.83L15.99 14.1L17.64 20.57L12 17L6.36 20.57L8.01 14.1L2.87 9.83L9.53 9.4Z';

// The glyph on its 24 grid.
export function shortcutGlyph(id: ShortcutId): string {
  switch (id) {
    case 'messages':
      return pair('bubbles');
    case 'explore':
      return (
        `<circle cx="12" cy="12" r="8.6" ${line}/>` +
        `<path d="M15.4 8.6l-1.9 4.9-4.9 1.9 1.9-4.9z" ${line}/>`
      );
    case 'activities':
      return (
        `<path d="${TICKET}" ${line}/>` +
        `<path d="M14 8.4v7.2" ${line} stroke-dasharray="1.4 2.6"/>`
      );
    case 'capsule':
      return `<path d="${STAR}" ${line}/>`;
  }
}

const svg = (px: number, canvas: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${canvas} ${canvas}">${body}</svg>`;

const placed = (id: ShortcutId, canvas: number, dp: number) => {
  const s = dp / 24;
  const o = (canvas - dp) / 2;
  return `<g transform="translate(${o} ${o}) scale(${s})">${shortcutGlyph(id)}</g>`;
};

// Android 8 and later: the foreground layer (transparent; the background is a colour).
export function shortcutForegroundSvg(id: ShortcutId, px: number): string {
  return svg(px, SHORTCUT_ADAPTIVE, placed(id, SHORTCUT_ADAPTIVE, SHORTCUT_GLYPH_DP));
}

// Android 7.1: the white disc with the glyph.
export function shortcutLegacySvg(id: ShortcutId, px: number): string {
  const c = SHORTCUT_LEGACY / 2;
  return svg(
    px,
    SHORTCUT_LEGACY,
    `<circle cx="${c}" cy="${c}" r="22" fill="${SHORTCUT_BACKGROUND}"/>` +
      placed(id, SHORTCUT_LEGACY, 24),
  );
}
