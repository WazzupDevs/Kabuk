// Mekan akışı, value for value from the new interface boards (yeni arayüz tuvali, 17 Kasım:
// MekanAkis, MekanAkisKaydir, AkisYaz, AkisYazBos; 390 × 844; docs/SPEC_V4.md §4.Y). The page's
// sides, the head and the tab bar stay Mekan's (theme/venue.ts, AURA).
export const VENUE_FEED_LOOK = {
  // The "Masalar / Akış" switch 24 under "Mekandasın" (`.segw`).
  switchTop: 24,
  // The field to write in (`.cmp`): 16 under the switch, 56 high, round, 7 in at the left (the face
  // 40) and 16 at the right, 12 between its parts; the line under it 8 down and 4 in (`.nt`).
  field: { top: 16, height: 56, padLeft: 7, padRight: 16, gap: 12, edge: 1 },
  note: { top: 8, left: 4 },
  // The posts start 2 under the line (`.fd`).
  listTop: 2,
  // A post (`.po`): 14 over and 8 under, the face 40 and 12 from the words; the hairline between
  // posts from 52 in to 8 from the right edge.
  post: { padTop: 14, padBottom: 8, gap: 12, hairLeft: 52, hairRight: 8 },
  // Name, time and the ⋮ on one row 20 high, 6 apart; the ⋮ 28 across, its icon 18; the words 2
  // under it.
  head: { height: 20, gap: 6, more: 28, moreIcon: 18, textTop: 2 },
  // Under the words (ifade tuvali, C1 · D1, 30 Kasım): 6 under, one row: the reaction's name, the
  // reply and the quote (icon and count) 14 apart, 32 high, their icon 18 (the reader's own face
  // 20) and 6 from the words; at the right the three most given faces 22, 5 over each other in a
  // 2 ring of the page, and the total 6 from them.
  actions: { top: 6, gap: 14, height: 32, icon: 18, iconGap: 6, face: 20 },
  stack: { face: 22, overlap: 5, ring: 2, gap: 6 },
  // The long-press bar of the seven faces (Face panosu): 34 faces in 40 slots, 4 apart in 6 of padding, 10
  // over the button, 8 from the screen's sides at least.
  bar: { face: 34, gap: 4, pad: 6, above: 10, side: 8, radius: 24 },
  // The quoted post (AkisAlinti): 8 under the words, a 1 edge, 16 round, 10 × 12 inside, its face
  // 20 and 6 from the name; the words 4 under it.
  quote: { top: 8, edge: 1, radius: 16, padY: 10, padX: 12, face: 20, gap: 6, textTop: 4 },
  // The newest reply's box (AkisYeni 6A): 10 under the words, 16 round, 10 × 12 inside, its face 22
  // and 8 from the words; "N yanıtın hepsini gör" 8 under it.
  lastReply: { top: 10, radius: 16, padY: 10, padX: 12, face: 22, gap: 8, allTop: 8 },
  // The new posts' pill (AkisYeni 1): 36 high, 18 round, 8 in at the left and 14 at the right, the
  // writers' faces 22 (6 over each other, a 2 ring), the arrow 14; 8 under the list's top.
  pill: {
    height: 36,
    padLeft: 8,
    padRight: 14,
    gap: 8,
    face: 22,
    overlap: 6,
    ring: 2,
    arrow: 14,
    top: 8,
  },
  // The older posts' foot.
  foot: { top: 12 },
  // The page to write (`.cz`): the bar 44 high with 8 in at the left and 16 at the right, "Paylaş"
  // 84 wide at least; the person's row 18 under it, 20 in; the words 16 under it, 20 in; the foot's
  // row (the count at the right) 12 under the words.
  compose: {
    bar: 44,
    barLeft: 8,
    barRight: 16,
    share: 84,
    whoTop: 18,
    side: 20,
    whoGap: 12,
    face: 40,
    textTop: 16,
    textMin: 120,
    footTop: 12,
    footPad: 12,
  },
} as const;

// The feed's own colours (ifade tuvali): the quoted post's card and the newest reply's box over the
// page, the pill's ink and its arrow. Everything else is the kit's.
export const VENUE_FEED_COLORS = {
  light: {
    quoteBg: 'rgba(255, 255, 255, 0.55)',
    quoteEdge: 'rgba(3, 27, 11, 0.10)',
    replyBg: 'rgba(255, 255, 255, 0.70)',
    pillBg: '#031B0B',
    pillInk: '#FFFFFF',
    pillArrow: '#3DDC84',
    pillShadow: '0px 10px 24px rgba(3, 27, 11, 0.22)',
  },
  dark: {
    quoteBg: 'rgba(255, 255, 255, 0.04)',
    quoteEdge: 'rgba(255, 255, 255, 0.10)',
    replyBg: 'rgba(255, 255, 255, 0.06)',
    pillBg: '#EEF3F0',
    pillInk: '#031B0B',
    pillArrow: '#0B783D',
    pillShadow: '0px 10px 24px rgba(0, 0, 0, 0.40)',
  },
} as const;
