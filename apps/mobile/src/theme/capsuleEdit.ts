// Kapsülün, value for value from the approved board (tuval: Kapsul2.dc.html, "deneme şeridi"; 390 ×
// 844) where docs/design/iskelet.md → 5.10 gives no value of its own. The strip's 84 options 96 apart
// at 1.14 and 0.9, the bar's Kaydet (2.1), the large title (3.1: 34, 800), the chips' 36, the small
// button's 36 and the round's 44 (CLAUDE.md → Ekran davranışı) are iskelet's and the kit's; the
// capsule's own size is its drawing's (KIT.size.capsuleStage).

// The purple hale behind the capsule (KapsulSusle `.hero .hl`, ProfilBen `.tks .hl`; the same in
// both schemes): a disc at 22 % and two rings (86 % and 72 % of its radius, 1.6 and 1.2 wide at
// 45 % and 30 %). It is as wide as the capsule's box times `ratio` (the board's 340 box round a 290
// picture); on the ticket it is the capsule's own 80 box.
export const CAPSULE_HALE = {
  color: '#8B6CFF',
  fill: 0.22,
  ratio: 340 / 290,
  rings: [
    { at: 0.86, width: 1.6, opacity: 0.45 },
    { at: 0.72, width: 1.2, opacity: 0.3 },
  ],
} as const;

export const CAPSULE_EDIT = {
  // The bar's row 16 from the sides, the title 6 more in; the scene 16 under the title's block.
  barSide: 16,
  titleIn: 6,
  padTop: 16,
  // The scene: 300 high on the page's ground (no card), the purple hale (CAPSULE_HALE, 258 round the 220 capsule) in its middle; the
  // capsule's shadow's top 262 down; "Hepsini çıkar" and the die at its foot, 16 from the sides.
  // "Hepsini çıkar" 12 in at its left and 14 at its right, its arrow 16 and 6 from the words; the
  // die's icon 20.
  // `actionsRoom`: "Hepsini çıkar" and "Rastgele" under the hale, not over its foot (22 Kasım).
  // `circle`: the large capsule's circle, one ring (the owner's call, 22 Kasım), with the room over
  // it for what stands highest over the head (CapsuleStage → stageHeadroom: horns, flames) inside
  // the scene, `headTop` down, so that it and the feeling's bubble stay on the screen.
  scene: {
    circle: 206,
    headTop: 0,
    height: 356,
    hale: Math.round(220 * CAPSULE_HALE.ratio),
    shadowTop: 262,
    side: 16,
    actionsRoom: 22,
  },
  clear: { padLeft: 12, padRight: 14, gap: 6, icon: 16 },
  dieIcon: 20,
  // The shadow under the capsule: 120 by 16.
  shadow: { width: 120, height: 16 },
  // The panel 18 under the scene to the screen's foot: 34 round at its top. Its chips' row 16 under
  // its top, 22 in, fading over 22 at its left and 40 at its right, the chips 8 apart; a chip 12 in
  // at its left and 15 at its right, its icon 17, 6 from the words. The theme packs (iskelet.md →
  // 5.10, not drawn on the board) over the chips, 8 over them, the same 22 in.
  // No fade at the packs' start: Android draws it with the row unscrolled too, over "Tümü" (22 Kasım).
  panel: { top: 18, radius: 34, padTop: 16, side: 22, fadeStart: 0, fadeEnd: 40, gap: 8 },
  // The six tabs in a glass pill on the panel (the owner's call, 23 Kasım, as Profil's Kapsülün |
  // Gönderiler): 12 in from the panel's sides, 28 round, 8 over and under the tabs' row.
  split: { side: 12, radius: 28, tabsPad: 8 },
  chip: { padLeft: 12, padRight: 15, gap: 6, icon: 17 },
  packsGap: 8,
  // Under the chips: the strip 6 + 18 under them and 14 over the actions (the options' middle 60
  // under the strip's top). Each option's name (KapsulSusle `.gi p`: 12, 600, 700 when picked) is
  // under it, 6 below the largest option, one line that shrinks (never "…") up to the text size's
  // 1.3 of a 16 line (CatalogTile's `eyebrow`), 6 in from the option's step at each side; 24 under the strip's foot.
  strip: { top: 6 + 18, bottom: 14, nameGap: 6, nameSide: 6, nameLine: 16, nameScale: 1.3 },
  // An option's rarity (`.gi .r`): a rotated square 9 across, 2 round, 6 in from the option's top and
  // right, a 2 ring of the option's ground round it; only the tiers the board draws (`.r.ef`,
  // `.r.ds`: Efsanevi and Destansı), in the tier's colour (theme/gifts.ts → TIER_COLOR).
  // `inset` from the option's corner, inside its round (84): at 6 the round cut the dot (22 Kasım).
  tierDot: { size: 9, radius: 2, inset: 15, ring: 2, tiers: ['destansi', 'efsanevi'] as const },
  dots: { top: 14, gap: 6, side: 6, on: 18 },
  padBottom: 24,
  // Yeni arayüz tuvali (KapsulSusle, TumAksesuarlar; 16 Kasım), value for value: the bar's row 48
  // with the title 12 beside the back button; "Hepsini çıkar" and "Rastgele" side by side 8 apart
  // under the capsule; the tray's tabs (`.ptabs`: 12 in from the sides, an icon 22 over the name 3
  // under it, 8 over and 9 under, the open one's underline 3 high from 22 % to 78 % of its tab) and
  // the filter row under them (`.frow`: 12 over, 20 in; "Tümüne bak" 2 from its chevron 16); the
  // option's ring is the kit's pink. The catalog's chips 6 apart, its sections' title row 44 and its
  // rows of four 14 apart, 8 between the pieces (`.gg`), the piece 72 with its name 6 under it
  // (two lines, 30), the piece's ring 3 off it and 3 wide; "Kapsülüne tak" 20 over the foot.
  bar: { row: 48, gap: 12 },
  // `each`: "Hepsini çıkar" and "Rastgele" as wide as each other (the owner's call, 22 Kasım).
  actions: { top: 12, gap: 8, each: 144 },
  tabs: { side: 12, icon: 24, gap: 3, padTop: 8, padBottom: 9, line: 3, lineIn: 0.22 },
  // The tabs' little capsule in its own colours (the owner's pick, 12 Aralık: features/capsule/
  // SlotIcon.tsx), the same in both themes; the tab not open is the icon at `rest`.
  tabIcon: {
    rest: 0.45,
    body: '#8C6CFF',
    dark: '#14112B',
    shade: 0.12,
    visor: '#FFFFFF',
    pink: '#FF5FA2',
    yellow: '#FFC23D',
    band: '#F29A1F',
    lens: '#BFE9FF',
    frame: '#FF4F8B',
    tongue: '#FF5A7A',
    bow: '#FF4F5E',
    knot: '#C9283A',
  },
  filter: { top: 12, gap: 6, link: 2, chevron: 16 },
  catalog: {
    columns: 4,
    side: 20,
    cats: { top: 12, bottom: 10, gap: 6 },
    head: 44,
    thumb: 72,
    nameGap: 6,
    name: 30,
    rowGap: 14,
    colGap: 8,
    ring: 3,
    ringGap: 3,
    action: { bottom: 20, gap: 8 },
  },
  light: {
    hair: 'rgba(3, 27, 11, 0.08)',
    shadow: 'rgba(58, 47, 92, 0.35)',
    panel: {
      fill: 'rgba(255, 255, 255, 0.72)',
      inset: 'inset 0px 1px 0px #FFFFFF',
      shadow: '0px -10px 30px rgba(3, 27, 11, 0.08)',
    },
    chip: {
      on: { fill: '#031B0B', ink: '#FFFFFF', shadow: '0px 6px 14px rgba(3, 27, 11, 0.18)' },
      off: {
        fill: 'rgba(255, 255, 255, 0.85)',
        ink: '#031B0B',
        inset: 'inset 0px 1px 0px #FFFFFF',
        shadow: '0px 4px 10px rgba(3, 27, 11, 0.06)',
      },
    },
    // The options' circle on the panel: a mid slate, so that a white piece and a dark one both
    // stand out on it, the dark ones by their white contour (the owner's call, 22 Kasım).
    tile: '#5E6878',
    dot: { on: '#0E8745', off: 'rgba(3, 27, 11, 0.15)' },
  },
  // The dark scheme is not drawn on the board: the kit's dark sheet, chips and inks.
  dark: {
    hair: 'rgba(255, 255, 255, 0.08)',
    shadow: 'rgba(0, 0, 0, 0.40)',
    panel: { fill: 'rgba(27, 33, 31, 0.92)', inset: '', shadow: '' },
    chip: {
      on: { fill: '#EEF3F0', ink: '#0B0E0D', shadow: '' },
      off: { fill: '#1B211F', ink: '#EEF3F0', inset: '', shadow: '' },
    },
    tile: '#3C4452',
    dot: { on: '#3DDC84', off: 'rgba(255, 255, 255, 0.15)' },
  },
} as const;
