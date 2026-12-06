// Mekan akışı, value for value from the new interface boards (yeni arayüz tuvali, 17 Kasım:
// MekanAkis, MekanAkisKaydir, AkisYaz, AkisYazBos; 390 × 844; docs/SPEC_V4.md §4.Y). The page's
// sides, the head and the tab bar stay Mekan's (theme/venue.ts, AURA).
export const VENUE_FEED_LOOK = {
  // The "Masalar / Akış" switch 24 under "Mekandasın" (`.segw`).
  switchTop: 24,
  // In the feed the venue's name is one small line (Akış · sıkı üst, 2 Aralık): 16 under the switch.
  switchTopCompact: 16,
  // Where a post begins (Akış · yazma alanı, C, 2 Aralık): 12 under the venue's line, no box, the
  // face 40 and the words 12 from it, 4 over and 14 under, the hairline under it. Scrolled away
  // under the pinned "Masalar  Akış", the "Yaz" button there (`writeBtn`) takes its place.
  field: { top: 12, padTop: 4, padBottom: 14, gap: 8, face: 40 },
  // "Yaz" fades in over 40 of scroll as the field goes under the switch.
  writeBtn: { span: 40 },
  note: { top: 8, left: 4 },
  // The posts start 2 under the line (`.fd`).
  listTop: 2,
  // A post (`.po`): 12 over and 12 under, as X (the owner's call, 6 Aralık; was 14 and 8), the face
  // 40 and 8 from the words; the hairline between posts from 48 in to 8 from the right edge.
  post: { padTop: 12, padBottom: 12, gap: 8, hairLeft: 48, hairRight: 8 },
  // The posts and the field 16 from the screen's sides, as X's feed (the owner's call, 6 Aralık):
  // the page's 20 less 4 on each side; the venue's head over them keeps the page's 20.
  sidePull: -4,
  // Name, time and the ⋮ on one row 20 high, 6 apart; the ⋮ 28 across, its icon 18; the words 2
  // under it.
  head: { height: 20, gap: 6, more: 28, moreIcon: 18, textTop: 2 },
  // Under the words (ifade tuvali, C1 · D1, 30 Kasım): 6 under, one row: the reaction's name, the
  // reply and the quote (icon and count) 14 apart, 32 high, their icon 18 (the reader's own face
  // 16) and 6 from the words; at the right the three most given faces 18, 4 over each other in a
  // 2 ring of the page, and the total 6 from them. The faces a size down from the board's 20 and 22
  // (the owner's call, 2 Aralık: too big next to the words).
  // Under a quoted post's card the row stands 10 under it (Akış · sıkı üst, 2 Aralık).
  // `holdMs`: Beğen held this long opens the faces, shorter than a long press elsewhere (400) — the
  // owner found the wait too long (2 Aralık).
  actions: {
    top: 6,
    afterQuote: 10,
    gap: 14,
    height: 32,
    icon: 18,
    iconGap: 6,
    face: 16,
    holdMs: 250,
  },
  stack: { face: 18, overlap: 4, ring: 2, gap: 6 },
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
  // A post's replies' page (ifade tuvali, AkisYanit, 2 Aralık): the post on top, its face 48 and 12
  // from the name, the name over the time and the place (2 under), the words 12 under the face, the
  // row of buttons 10 under them, 8 over it all and 14 under; then the hairline. The head "N yanıt"
  // 14 under the line and 2 over the first reply. A reply: its face 32 and 10 from the words, 10
  // over and 4 under, the buttons 4 under the words; the thread line 2 wide from 6 under a face to
  // the next reply. "sen" 20 high. No replies: the card 28 under the line, 24 round, 24 × 20 inside,
  // its round 64 with the icon 30, the title 14 under it and the line 4 under that.
  thread: {
    lead: { padTop: 8, padBottom: 14, gap: 12, subTop: 2, textTop: 12, actionsTop: 10 },
    head: { top: 14, bottom: 2 },
    reply: { padTop: 10, padBottom: 4, gap: 10, actionsTop: 4 },
    line: { width: 2, under: 6 },
    tag: 20,
    // The strip over an answering reply's words: 4 under the name, 3 bar at the left, 12 round,
    // 6 × 10 inside, the name and the line 6 apart; the words 6 under it. Over the field: 4 bar,
    // 12 round, 12 in at the left, 6 over and under, the × 40.
    answer: { top: 4, bar: 3, radius: 12, padY: 6, padX: 10, gap: 6, textTop: 6 },
    answerBar: { bar: 4, radius: 12, padLeft: 12, padY: 6, close: 40 },
    empty: {
      top: 28,
      radius: 24,
      padY: 24,
      padX: 20,
      round: 64,
      icon: 30,
      titleTop: 14,
      noteTop: 4,
    },
  },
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
    // The replies' page: the line joining the replies and the no-replies card.
    threadLine: 'rgba(3, 27, 11, 0.12)',
    // The strip over an answering reply's words.
    answerBg: 'rgba(3, 27, 11, 0.04)',
    emptyBg: 'rgba(255, 255, 255, 0.70)',
    pillBg: '#031B0B',
    pillInk: '#FFFFFF',
    pillArrow: '#3DDC84',
    pillShadow: '0px 10px 24px rgba(3, 27, 11, 0.22)',
  },
  dark: {
    quoteBg: 'rgba(255, 255, 255, 0.04)',
    quoteEdge: 'rgba(255, 255, 255, 0.10)',
    replyBg: 'rgba(255, 255, 255, 0.06)',
    threadLine: 'rgba(255, 255, 255, 0.14)',
    answerBg: 'rgba(255, 255, 255, 0.05)',
    emptyBg: 'rgba(255, 255, 255, 0.05)',
    pillBg: '#EEF3F0',
    pillInk: '#031B0B',
    pillArrow: '#0B783D',
    pillShadow: '0px 10px 24px rgba(0, 0, 0, 0.40)',
  },
} as const;
