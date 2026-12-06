// A set's showcase (the accessory canvas → VitrinYilbasi, "50 Yılbaşı seti · Vitrin ve satın alma
// ekranı"; the owner's approval, 6 Aralık): the stage in the set's night, the chosen thing on it,
// under it the set's name, its nine tiles, the chosen one's row and the buying bar.
export const SET_SHOWCASE = {
  stage: {
    // The set's night, 135°: drawn by the stage's own canvas (and the ground's middle colour
    // under it until the canvas is there).
    ground: { colors: ['#140B2A', '#3A0F2A', '#8E1626'], positions: [0, 0.55, 1] },
    under: '#3A0F2A',
    // Never shorter: the page scrolls instead (a short phone, the largest text).
    minHeight: 220,
    // The capsule's room: from 16 under the back button's top to the stage's foot.
    top: 16,
    bottom: 16,
    // The chat's room starts under the back button.
    chatTop: 48,
    chatBottom: 12,
    // The back button from the status bar.
    back: 8,
  },
  // The capsule's own box (the drawings' viewBox `-4 -2 108 140`); the halo's middle is the box's.
  box: { view: '-4 -2 108 140', width: 108, height: 140 },
  // Two thin rings round the halo, of the capsule's height: the same middle as the halo.
  rings: [
    { size: 1.06, line: 1.4, ink: 'rgba(255, 201, 60, 0.16)' },
    { size: 0.9, line: 1.4, ink: 'rgba(255, 201, 60, 0.3)' },
  ],
  // The balloon's preview: two messages of one writer on the scheme's chat ground.
  chat: { maxWidth: 330, side: 20, radius: 20, padX: 16, padTop: 10, padBottom: 16, avatar: 36 },
  avatarView: '10 0 80 80',
  avatarGround: '#3A0F2A',
  // "Efsanevi set": the set card's own tag.
  tiles: { columns: 5, gap: 8, radius: 16, ring: 2.5 },
  detail: { radius: 20, padX: 16, padY: 12 },
} as const;

// Each tile's own cut of the capsule's box: near enough to tell the pieces apart at a glance.
export const SET_TILE_VIEW = {
  set: '2 2 96 130',
  hat: '14 -4 72 72',
  eyes: '31 29 38 38',
  glasses: '28 26 44 44',
  cheeks: '26 38 48 48',
  scarf: '18 52 64 64',
  colour: '8 14 84 120',
  coat: '0 14 100 126',
} as const;
