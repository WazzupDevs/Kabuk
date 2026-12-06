// Keşfet and its map as the new board draws them (yeni arayüz tuvali, 16 Kasım:
// docs/design/yeni-arayuz/project/ Kesfet, KesfetAra, KesfetAraBos, KesfetBos, KesfetKaydir,
// KesfetHarita; 390 × 844, the status bar 47 high), value for value. The glass and card faces below
// are also read by Mesajlar, Profil and the venue's empty card.
const LIGHT_GLASS = {
  fill: 'rgba(255, 255, 255, 0.60)',
  edge: 'rgba(255, 255, 255, 0.90)',
  inset: 'inset 0px 1px 0px rgba(255, 255, 255, 0.95)',
  shadow: '0px 10px 30px rgba(3, 27, 11, 0.08)',
} as const;

// The dark scheme's flat glass (koyu.css: #141414, a 9 % white edge, no shadow, no top light).
const DARK_GLASS = {
  fill: '#141414',
  edge: 'rgba(255, 255, 255, 0.09)',
  inset: '',
  shadow: '',
} as const;

// The dark scheme's raised grey (the owner's picture, 6 Aralık).
const DARK_RAISED = { fill: '#141414', edge: '#2A2A2A', inset: '', shadow: '' } as const;

export const EXPLORE = {
  // The list (`.content`: 60 from the board's top, 13 under the status bar; 20 from the sides): the
  // line of the day 4 over the question (`.kh`), the search row under it (the buddy looks over it),
  // the kind chips 12 under it, the place line 20 under them (`districtTop`, Semte Git's place
  // before its own tab, 26 Kasım) and the rows 4 under that.
  list: {
    top: 13,
    side: 20,
    titleTop: 4,
    // 66 for the board's buddies (79 of them over the field); halved (40 over it), 32 (26 Kasım).
    fieldTop: 32,
    // KesfetAra, KesfetAraBos `.sr{margin-top:56}`: with something typed the line, the question and
    // the buddies are gone and the search stands 56 under the content's top.
    searchTop: 56,
    chipsTop: 12,
    districtTop: 20,
    rowsTop: 4,
    // With a check-in "Şu an buradasın" takes the question's place at the top, the search 16 under
    // it (the owner's call, 26 Kasım); Semte Git 16 under the Semt tab's heading.
    hereBelow: 16,
    // The page's title "Keşfet" in a 40 row, the Mekan | Semt tabs 12 under it (Mesajlar: its row's
    // 4 and its page's 8), the tab's own heading 20 under them (the owner's call, 26 Kasım).
    tabsTop: 8,
    // The live dot before "Semt" (the owner's ask, 26 Kasım): 7 across, growing to 1.4 and back
    // over 900 ms each way, still with reduce motion.
    headTop: 20,
  },
  // The search (`.sr .field`): 20 in, 8 between the icon and the words, the icon 20; the clear
  // button (`.clr`) 36 round, its icon 20, 10 into the field's right padding; the map button 8 to
  // its right.
  field: { rowGap: 8 },
  // The buddies over the search (`.sr .kk`): 178 wide (the picture's 600 × 340), 64 from the right,
  // their foot 22 over the field's foot, under the field.
  // `fade`: the scroll over which they fade and shrink toward their foot (the owner's ask, 24 Kasım:
  // a smoother way up): from just before the large title is gone to where their top would reach
  // the top of the page, so they are never left cut there; reached even by a short list.
  // Half the board's size (the owner's ask, 26 Kasım: 89 × 51), over the same spot (their middle
  // 153 from the right), hiding half as much under the field (11 of the field's 44).
  peek: { width: 89, height: 51, right: 108, bottom: 33, fade: [60, 130] as const },
  // The empty list and the search that finds nothing (KesfetBos, KesfetAraBos `.emp`): 10 under the
  // place line, 24 from the sides; the riso 100 × 82 and 120 × 98; the title 12 under it, the
  // sentence 4 under that and 240 wide at most.
  empty: {
    // 6 here and the rows' 4 over it: the board's 10 under the place line.
    top: 6,
    // KesfetAraBos `.emp{padding:0 24px 150px}`: the search that finds nothing stands in the
    // middle of what is left above this much.
    bottom: 150,
    side: 24,
    list: { width: 100, height: 82 },
    search: { width: 120, height: 98 },
    titleTop: 12,
    noteTop: 4,
    noteWidth: 240,
  },
  // Semte Git (the owner's call, 26 Kasım, the Keşfet artifact): the words on the night ground at
  // the left, 16 inside, the scene a 140 strip at the right, 148 high at least, 24 round; the dot 8,
  // 6 from the eyebrow; the title 6 under it, the time 8 under the title with its 18 clock 6 from
  // the words; the button at the foot. In the room the eyebrow and its dot are pink, the dot in a 4
  // ring; the line under the title 4 under it.
  scene: {
    minHeight: 148,
    pad: 16,
    radius: 24,
    ground: '#1C1A4A',
    edge: 'rgba(255, 255, 255, 0.09)',
    // The scene fills the card's right half; the gate's middle sits in the middle of that half
    // (the owner's ask, 26 Kasım): its share of the picture's width (kesfet-semt-yilbasi: the
    // gate's sign and arch centre at 0.745). The room's bench scene, centred.
    gateX: 0.745,
    roomX: 0.5,
    // The scene goes on, blurred, under the words' whole half to the card's left edge (the owner's
    // ask, 26 Kasım), under the ground's ink: deep at the left for the words, gone at the middle;
    // the sharp picture melts into the blur over its first 32, in 16 steps.
    blurShade:
      'linear-gradient(90deg, rgba(28, 26, 74, 0.9) 0%, rgba(28, 26, 74, 0.72) 55%, rgba(28, 26, 74, 0) 100%)',
    melt: { width: 32, steps: 16 },
    dot: 8,
    dotRing: 4,
    eyebrowGap: 6,
    titleTop: 6,
    noteTop: 4,
    metaTop: 8,
    metaGap: 6,
    metaIcon: 18,
    // The button's 18 at either side (`.semt .btn`: padding 0 18).
    buttonPadX: 20,
    eyebrow: '#7CF0B0',
    roomEyebrow: '#FF8FB8',
    roomDot: '#FF4F8B',
    title: '#FFFFFF',
    note: 'rgba(255, 255, 255, 0.8)',
    meta: 'rgba(255, 255, 255, 0.86)',
  },
  // The Semt tab's two cards, one under the other (the owner's picks, 2 Aralık: the district's
  // card A "Ad deseni", Skall Semti's own card C "Tam desen"): each the scene card's size, a
  // pattern drifting over its ground under a veil from the left, the words on the veil.
  semtCards: {
    gap: 12,
    district: {
      ground: { light: '#E3F5EA', dark: '#0C2418' },
      veil: {
        light:
          'linear-gradient(90deg, rgba(227, 245, 234, 0.97) 0%, rgba(227, 245, 234, 0.88) 50%, rgba(227, 245, 234, 0.15) 100%)',
        dark: 'linear-gradient(90deg, rgba(12, 36, 24, 0.97) 0%, rgba(12, 36, 24, 0.86) 50%, rgba(12, 36, 24, 0.15) 100%)',
      },
      // The district's own name in tilted rows, its ink, how far it drifts each way and how slowly.
      ink: { light: 'rgba(11, 120, 61, 0.45)', dark: 'rgba(61, 220, 132, 0.55)' },
      eyebrow: { light: '#0B783D', dark: '#3DDC84' },
      title: { light: '#031B0B', dark: '#FFFFFF' },
      note: { light: '#4A6550', dark: 'rgba(255, 255, 255, 0.75)' },
      meta: { light: '#2C5A3E', dark: 'rgba(255, 255, 255, 0.86)' },
      pattern: {
        gapX: 10,
        gapY: 4,
        cols: 6,
        rows: 14,
        stagger: 40,
        tilt: -24,
        drift: 90,
        ms: 10000,
      },
    },
    open: {
      veil: {
        light:
          'linear-gradient(90deg, rgba(239, 234, 255, 0.97) 0%, rgba(239, 234, 255, 0.88) 50%, rgba(239, 234, 255, 0.2) 100%)',
        dark: 'linear-gradient(90deg, rgba(26, 20, 48, 0.96) 0%, rgba(26, 20, 48, 0.85) 50%, rgba(26, 20, 48, 0.2) 100%)',
      },
      title: { light: '#14112B', dark: '#FFFFFF' },
      note: { light: '#4A4466', dark: 'rgba(255, 255, 255, 0.75)' },
      // The wordmark as the title's first word, 6 before the rest of the name.
      logo: 20,
      logoGap: 6,
      // The pattern filling the whole card (Skall Üniversitesi's ticket's, more of it).
      cols: 12,
      rows: 18,
    },
  },
  // The kind chips (`.ch .chip`): 14 in, 8 apart, each growing to share the row.
  chip: { padX: 16, gap: 8 },
  // The place button (`.cty`): 10 in at its left, 8 at its right, 6 between its parts, the pin 18,
  // its arrow 18 pulled 2 closer; the count 10 after it; the order (`.srt`) 32 high, 10 in at its
  // left, 4 at its right, its arrow 18, 2 from the words.
  place: { padLeft: 12, padRight: 8, gap: 6, icon: 18, chevron: 18, chevronIn: -2, countGap: 12 },
  sort: { height: 32, padLeft: 12, padRight: 4, gap: 2, chevron: 18 },
  // A venue row (`.rw.vr`): on the ground with no card and no hairline, 10 above and under, 20 from
  // the sides, 12 between its parts, 76 at least; the picture 56, 16 round; the lines 2 apart; how
  // lively 6 from its dot (7); the arrow 18, 4 closer.
  row: {
    padY: 12,
    padX: 20,
    gap: 12,
    minHeight: 76,
    picture: 56,
    pictureRadius: 16,
    lineGap: 2,
    statusGap: 6,
    dot: 7,
    chevron: 18,
    chevronIn: -4,
    // The list's tickets (the owner's ask, 20 Kasım: the map card's ticket, lower): 72 high at
    // least, 12 inside and between its parts, 20 round; the picture's block 72 wide, the
    // perforation 80 from the left with a notch of 8 and its dashed line 12 in; 12 apart.
    ticketGap: 12,
    pillSubGap: 10,
    ticket: {
      minHeight: 72,
      pad: 12,
      gap: 12,
      radius: 20,
      block: 72,
      blockGap: 8,
      cut: 80,
      notch: 8,
      lineIn: 12,
    },
    // The list's row (the owner's pick, 2 Aralık, K · Hap; flat with no pill since 6 Aralık, A):
    // the 60 round picture, the words 14 from it; how lively fills the row from the left like a
    // gauge, a fade to the bucket's colour: a few tables half, crowded nearly all (quiet none).
    // A few tables green, crowded pink.
    pill: {
      minHeight: 76,
      picture: 60,
      padY: 8,
      gap: 14,
      edge: 2,
      // The gauge's fade starts clear.
      fadeFrom: 'rgba(0, 0, 0, 0)',
      fill: { calm: '14%', lively: '52%', buzzing: '92%' },
      // The gauge's colour: its fade ends at `tint`, its line is `line`.
      tone: {
        calm: {
          light: {
            ink: '#4A6550',
            tint: 'rgba(74, 101, 80, 0.13)',
            line: 'rgba(74, 101, 80, 0.2)',
          },
          dark: {
            ink: '#A3AEA8',
            tint: 'rgba(163, 174, 168, 0.2)',
            line: 'rgba(163, 174, 168, 0.2)',
          },
        },
        lively: {
          light: {
            ink: '#0B783D',
            tint: 'rgba(11, 120, 61, 0.13)',
            line: 'rgba(11, 120, 61, 0.53)',
          },
          dark: {
            ink: '#3DDC84',
            tint: 'rgba(61, 220, 132, 0.2)',
            line: 'rgba(61, 220, 132, 0.53)',
          },
        },
        buzzing: {
          light: {
            ink: '#C2185B',
            tint: 'rgba(194, 24, 91, 0.13)',
            line: 'rgba(194, 24, 91, 0.53)',
          },
          dark: {
            ink: '#FF6FA0',
            tint: 'rgba(255, 111, 160, 0.2)',
            line: 'rgba(255, 111, 160, 0.53)',
          },
        },
      },
    },
  },
  // Skall Üniversitesi's own ticket (the owner's pick, 2 Aralık, E): a holographic sheen of the
  // app's purple, green and pink drifting over its ground in 6 s each way; the skall logo on a
  // small pill (18 high, 7 in at the sides, the logo 11) beside its name.
  special: {
    sheen:
      'linear-gradient(115deg, rgba(140,108,255,0.20) 0%, rgba(61,220,132,0.16) 33%, rgba(255,92,147,0.20) 66%, rgba(140,108,255,0.20) 100%)',
    sheenMs: 6000,
    // The skall label by the name: a thin pill, the logo in it smaller than the mark is drawn
    // anywhere else (the owner's ask, 2 Aralık: "çok daha küçük"), its drawing scaled down whole.
    badge: { height: 20, padX: 7, logo: 11, gap: 8 },
    // Its picture: small skall wordmarks in tilted rows on a violet ground, drifting (the owner's
    // pick, 2 Aralık, C; motion/LogoPattern).
    pattern: {
      ground: { light: '#EFEAFF', dark: '#1A1430' },
      ink: { light: 'rgba(20, 17, 43, 0.55)', dark: 'rgba(255, 255, 255, 0.6)' },
      logo: 9,
      gapX: 6,
      gapY: 7,
      stagger: 16,
      tilt: -24,
      cols: 6,
      rows: 9,
      ms: 11000,
    },
  },
  // The bucket's pill (the campus sheet): 24 high, 8 in at its left and 10 at its right, its dot 6,
  // 6 from the words.
  bucket: { height: 24, padLeft: 8, padRight: 12, gap: 6, dot: 6 },
  // Semte Git: 20 inside, 30 round, the words and the gate 12 apart, the lines 7 apart, the dot 7
  // and 6 from the eyebrow, the button 8 more under the note with its arrow 16. The gate a 106 ×
  // 128 sticker 16 round in a 3 white edge, turned 4°, in a 112 × 136 place; a 32 × 42 buddy 14 out
  // of its left and 6 under its foot.
  district: {
    pad: 20,
    radius: 28,
    gap: 12,
    lineGap: 7,
    dot: 7,
    eyebrowGap: 6,
    buttonTop: 8,
    chevron: 16,
    art: { width: 112, height: 136 },
    door: { width: 106, height: 128, radius: 16, edge: 3, tilt: '4deg' },
    buddy: { width: 32, height: 42, left: -14, bottom: -6 },
    // At 320 dp or the largest text (lib/narrow.ts) the art at this share.
    narrowArt: 0.68,
  },
  // The map (KesfetHarita): the head 20 from the sides, the chips 10 under the search; no fades. The
  // venue's card (`.vc`) 26 over the tab bar's top, 20 from the sides, 22 round, 14 inside, 18
  // between its parts, 96 at least, its picture 56 at 16; the round to the venue 44. The round over
  // the card (`.loc`) 48, 12 over the card's room, 20 from the right; the sources' line (`.attr`)
  // 22 from the left at the round's foot; the legend (`.lg`) 20 over it, 20 from the left, 12 in
  // and 6 above and under, 10 between its parts, each dot 9 and 5 from its word.
  map: {
    headGap: 12,
    side: 20,
    cardBottom: 24,
    cardRadius: 24,
    cardPad: 16,
    cardGap: 20,
    cardMinHeight: 96,
    picture: 56,
    pictureRadius: 16,
    // The card as a ticket (`.vc .bl`, `.pf`): the picture's block 94 wide at the left edge, 6 and
    // then the 18 gap before the 56 picture; the perforation 104 from the left: a notch of 10.5 at
    // top and foot and a dashed 2 line between them, 14 in from both.
    ticket: {
      block: 94,
      blockGap: 6,
      cut: 104,
      notch: 10.5,
      line: 2,
      lineIn: 14,
      dash: [6, 4],
      lineLight: 'rgba(3, 27, 11, 0.35)',
      lineDark: 'rgba(255, 255, 255, 0.3)',
    },
    goIcon: 18,
    // The map's rounds as big as the head's list round (the field's 44; the owner's ask, 6 Aralık).
    control: 44,
    controlOver: 12,
    // The two rounds at the right 12 apart (the spacing scale).
    controlGap: 12,
    attrSide: 24,
    legendOver: 20,
    legend: { padX: 12, padY: 6, gap: 12, itemGap: 5, dot: 9, radius: 12 },
  },
  light: {
    // `.glass` (the venue page's empty card, Mesajlar's tabs).
    glass: LIGHT_GLASS,
    // `.card` (iskelet.md → 2.2): white 86 %, a white edge, two shadows and the top light.
    card: {
      fill: 'rgba(255, 255, 255, 0.86)',
      edge: 'rgba(255, 255, 255, 0.95)',
      inset: 'inset 0px 1px 0px #FFFFFF',
      shadow: '0px 1px 2px rgba(3, 27, 11, 0.04), 0px 14px 34px rgba(3, 27, 11, 0.07)',
    },
    // The search field, the map's chips and its card (`.sr .field`, `.ch .chip` on the map, `.vc`):
    // white on the board's glass edge, top light and shadow.
    solid: {
      fill: '#FFFFFF',
      edge: 'rgba(255, 255, 255, 0.86)',
      inset: 'inset 0px 1px 0px #FFFFFF',
      shadow: '0px 18px 44px rgba(4, 73, 35, 0.10), 0px 2px 6px rgba(4, 73, 35, 0.05)',
    },
    // On the white ground (the owner's pick, 6 Aralık, A: X's light theme): a chip not chosen
    // as the search (the owner's picture, 6 Aralık).
    // The owner's picture, 6 Aralık: a light grey fill in a thin grey line, no shadow.
    search: {
      fill: '#F2F2F2',
      edge: '#D9D9D9',
      inset: '',
      shadow: '',
    },
    outline: {
      fill: '#F2F2F2',
      edge: '#D9D9D9',
      inset: '',
      shadow: '',
    },
    pictureShadow: '0px 4px 12px rgba(3, 27, 11, 0.12)',
    calm: { bg: '#E3F4E9', fg: '#0B5E30', dot: '#0E8745' },
    // Semte Git's ink ground: a deep green to the ink, a green glow at its top right.
    district: {
      ground: 'linear-gradient(160deg, #0B2B17 0%, #031B0B 100%)',
      glow: 'radial-gradient(90% 120% at 100% 0%, #1E5C36 0%, rgba(30, 92, 54, 0) 60%)',
      shadow: '0px 18px 40px rgba(3, 27, 11, 0.28)',
      inset: 'inset 0px 1px 0px rgba(255, 255, 255, 0.12)',
      eyebrow: '#3DDC84',
      title: '#FFFFFF',
      note: 'rgba(255, 255, 255, 0.72)',
      doorShadow: '0px 12px 26px rgba(0, 0, 0, 0.35)',
    },
    // The map's pins by how lively (`--lv-s`, `--lv-m`, `--lv-c`), the crowded one's glow, the
    // sources' line (`--m-lab`).
    level: { calm: '#C3D0C7', lively: '#FFB547', buzzing: '#FF4F8B' },
    mapLabel: '#4A6550',
  },
  dark: {
    glass: DARK_GLASS,
    card: DARK_GLASS,
    solid: DARK_GLASS,
    // The owner's picture, 6 Aralık: the search and a chip not chosen a dark grey in a thin grey
    // line.
    search: DARK_RAISED,
    outline: DARK_RAISED,
    pictureShadow: '',
    calm: { bg: 'rgba(61, 220, 132, 0.14)', fg: '#93EBB9', dot: '#3DDC84' },
    // The dark scheme keeps its own feature card (theme.ts → feature).
    district: null,
    level: { calm: '#4A5550', lively: '#FFB547', buzzing: '#FF4F8B' },
    mapLabel: '#7D8C85',
  },
} as const;

export type ExploreFace = { fill: string; edge: string; inset: string; shadow: string };
