// Mekan, value for value from the new interface boards (yeni arayüz tuvali, 16 Kasım:
// MekanMasaYok, MekanMasa, MekanLobiAc, MekanMasaDolu, MekanKaydir, MasaIstekBekliyor,
// MasaIstekMusaitDegil, MasaBuradayim; 390 × 844, the status bar 47 high). The main and small
// buttons' heights (2.1), the top round (46), the bar band, the fold's 104, 72, 52, 54, 170 and 70
// (AURA.venueCollapse) and MOTION stay iskelet's. The venue chat's card keeps the earlier board's
// values (chat, chatCard); Masana davet et is theme/room.ts's.
import { type ExploreFace } from './explore';

export const VENUE = {
  // The page 20 from the sides (`.mt`). The bar's rounds 13 under the status bar, as Mesajlar's and
  // Aktiviteler's (the owner's call, 24 Kasım): the screen's top stands 8 under it, 4 more, and the
  // row (the identity toggle 40, as the rounds) stands 1 lower. The wordmark at the side. The
  // venue's name 14 under the bar's row (4 of the screen's top under it, then 10).
  side: 20,
  headTop: 5,
  wordmarkIn: 0,
  padTop: 10,
  titleIn: 0,
  // The row's parts 8 apart (`.hr`). The identity toggle as tall as the round beside it (40: its
  // slots 36 in a 2 rim), both faces 32, the chosen one's ring right round its face, inside the
  // slot (the owner's call, 25 Kasım: nothing grows with the choice, no gap in the ring).
  headGap: 8,
  // Bare since 6 Aralık, as in the chats: no track, an arrow between the faces (the owner's call).
  toggle: { slot: 36, pad: 2, faceIn: 2, ringIn: true, bare: true },
  // The name and "Mekandasın" 8 apart; the tag 28 high, 12 in, its dot 7 and 6 from the words; the
  // spot's chip 8 after it.
  titleGap: 8,
  here: { height: 28, padLeft: 12, padRight: 12, gap: 6, dot: 7 },
  hereRowGap: 8,
  // The feed's one line (Akış · sıkı üst): 4 between the dot and "Mekandasın", 4 between wrapped
  // lines.
  compactHereGap: 4,
  compactRowGap: 4,
  // Scrolled (`.sbar .sv`): the name small on one line and "Mekandasın" 2 under it, its dot 7 and 6
  // from the words; it takes the wordmark's place once the name has gone under the bar.
  bar: { lineGap: 2, dot: 7, dotGap: 6 },
  // Between the parts: the name's block and the table card 24, the table card and the chat 16 (12 on
  // the board; the owner's ask, 24 Kasım: the two cards read as one), the
  // chat and "Açık masalar" 20.
  gaps: { card: 24, chat: 16, lobby: 20 },
  // The table card: 24 round (22 once folded), the glass.
  card: { radius: 24, stripRadius: 20 },
  // No table (`.yk`): the picture on the whole width, 152 high, the words under it 14 / 16 / 16
  // inside, the note 4 under the title; the two buttons 14 under them, 8 apart, 10 in.
  none: {
    picture: 152,
    padTop: 14,
    padX: 16,
    padBottom: 16,
    noteTop: 4,
    buttonsTop: 14,
    gap: 8,
    buttonPadX: 10,
    // The owner's design (27 Kasım): a vector scene, not a picture: a violet-to-pink ground with soft
    // glows, the words and "Masa kur" at its left (60 % of it), the hero crew standing at its right
    // (AURA.crew, on a 196 high scene); the button in the logo's purple with its glow.
    hero: {
      height: 196,
      words: '60%',
      pad: 22,
      noteTop: 8,
      buttonTop: 18,
      light: {
        top: '#F7F3FF',
        bottom: '#FFF7FB',
        glows: [
          { color: 'rgba(170, 146, 255, 0.55)', cx: '10%', cy: '0%', rx: '85%', ry: '80%' },
          { color: 'rgba(255, 166, 206, 0.55)', cx: '95%', cy: '10%', rx: '75%', ry: '80%' },
          { color: 'rgba(255, 214, 160, 0.35)', cx: '50%', cy: '115%', rx: '70%', ry: '55%' },
        ],
        title: '#1A1433',
        note: '#5A5470',
      },
      dark: {
        top: '#1B1438',
        bottom: '#2A1636',
        glows: [
          { color: 'rgba(123, 92, 255, 0.45)', cx: '10%', cy: '0%', rx: '85%', ry: '80%' },
          { color: 'rgba(255, 79, 139, 0.30)', cx: '95%', cy: '10%', rx: '75%', ry: '80%' },
          { color: 'rgba(255, 181, 71, 0.16)', cx: '50%', cy: '115%', rx: '70%', ry: '55%' },
        ],
        title: '#FFFFFF',
        note: '#C9C2E0',
      },
      button: { fill: '#6E4BFF', ink: '#FFFFFF', glow: '0px 12px 26px rgba(110, 75, 255, 0.38)' },
      // The venue chat's strip square on the same ground, its group icon in the logo's purple (27
      // Kasım: the two squares alike, the chat's no longer lost on the page's colour).
      chatInk: { light: '#6E4BFF', dark: '#C9B8FF' },
    },
    // As a glass module (the owner's call, 24 Kasım; shorter, the same night): the scene on the
    // card's width (drawn 900 × 825), lifted 28 so its lamp and table stand in the 112 open over the
    // pane;
    // the pane 8 in from the card's sides and foot, 20 round, 14 inside, its edge the kit's
    // hairline, the scene's frost under a tint of the scheme.
    glass: {
      sceneShow: 112,
      sceneLift: 28,
      sceneAspect: 825 / 900,
      inset: 8,
      radius: 20,
      pad: 14,
      // The card's outline over the scene (`.mi.fl`'s edge).
      outline: 2,
      light: {
        outline: 'rgba(3, 27, 11, 0.22)',
        fill: 'rgba(255, 255, 255, 0.58)',
        edge: 'rgba(255, 255, 255, 0.75)',
        note: '#3E5446',
      },
      dark: {
        outline: 'rgba(255, 255, 255, 0.18)',
        fill: 'rgba(10, 14, 12, 0.6)',
        edge: 'rgba(255, 255, 255, 0.14)',
        note: '#B9C4BD',
      },
    },
  },
  // A table (`.ms`): the picture 6 inside the card, 20 round in a 2 edge, at least 250 high; the
  // panel on its foot 8 inside it (56 at its top), 16 round in a 2 edge, 10 / 12 inside; the faces
  // 8 under the name's row, the fill 10 under them, the sentence 6 under it. The state 12 from the
  // corner, 28 high, 12 in, its dot 7, 6 from the words. The name's row: the count, then the menu's
  // place.
  table: {
    inset: 6,
    radius: 20,
    edge: 2,
    minHeight: 250,
    pad: 8,
    padTop: 56,
    panel: { radius: 16, edge: 2, padX: 12, padY: 10, facesTop: 8, meterTop: 10, noteTop: 6 },
    status: { inset: 12, height: 28, padLeft: 12, padRight: 12, gap: 6, dot: 7 },
    rowGap: 8,
    // The faces 32 in a 2.5 ring of the panel's ground, 25 apart; no empty chair (30 Kasım).
    face: { side: 32, ring: 2.5, pitch: 25 },
    // The thin fill 6 high, 3 round.
    meter: 6,
    // The buttons under the picture (`.bt2`): 10 in and under, 10 under the picture, 8 apart, 10
    // inside, their icons 18 and 6 from the words. Their height is the kit's small button (36,
    // KIT.size.btnSm; the board draws 40).
    buttons: { pad: 10, gap: 8, padX: 10, icon: 18, iconGap: 6 },
    // The owner's design (27 Kasım): the table on the no-table card's ground (none.hero), "Masan"
    // over its name at the left, a pill for each phone, the state under them; the table's picture in
    // a round at the right in a white ring; its people in one row under (all of them on the card);
    // "Lobiye aç" in the logo's purple and "Davet et" white under them.
    // As tall as the no-table card (SPACE.height, 214; the owner's call, 6 Aralık): the gaps a
    // little tighter and the buttons the kit's small 32; more (an intent, a tag) still grows it.
    hero: {
      pad: 16,
      nameTop: 2,
      pillsTop: 6,
      pill: { width: 9, height: 20, gap: 4 },
      stateTop: 6,
      round: 88,
      ring: 5,
      roundShadow: '0px 10px 24px rgba(60, 30, 120, 0.22)',
      facesTop: 10,
      buttonsTop: 10,
      // Both buttons this wide: "Lobiden çek" with its icon at the small button's words.
      buttonWidth: 132,
      // One colour a phone, none twice (the owner's call, 27 Kasım), for the table's twelve.
      pills: [
        '#7B5CFF',
        '#FF4F8B',
        '#FFB547',
        '#1FB58F',
        '#3FA9F5',
        '#FF7A3D',
        '#B05CFF',
        '#F2C230',
        '#22C7C7',
        '#E8447A',
        '#7DCB4F',
        '#5C6BFF',
      ],
      pillOff: { light: 'rgba(110, 75, 255, 0.14)', dark: 'rgba(255, 255, 255, 0.14)' },
      ring_color: { light: '#FFFFFF', dark: 'rgba(255, 255, 255, 0.85)' },
      invite: { light: '#FFFFFF', dark: 'rgba(255, 255, 255, 0.12)' },
      // The white buttons raised off the ground so they read as buttons (27 Kasım): a purple edge
      // and a soft shadow.
      raised: {
        light: {
          borderWidth: 1.5,
          borderColor: 'rgba(110, 75, 255, 0.28)',
          boxShadow: '0px 6px 16px rgba(60, 30, 120, 0.16)',
        },
        dark: {
          borderWidth: 1.5,
          borderColor: 'rgba(201, 184, 255, 0.35)',
          boxShadow: '0px 6px 16px rgba(0, 0, 0, 0.35)',
        },
      },
      // A full table's two buttons, faded (27 Kasım).
      offOpacity: 0.45,
    },
  },
  // The strip it folds into (`.mc`): 8 in at its left and 10 at its right, 12 between its parts;
  // the picture 14 round in a 2 edge; its lines 2 apart, the own face 20 and 6 from the words; the
  // owner's two rounds 40, their icons 20.
  strip: {
    padLeft: 8,
    padRight: 10,
    gap: 12,
    radius: 16,
    edge: 2,
    lineGap: 2,
    face: 20,
    faceGap: 6,
    round: 40,
    roundIcon: 20,
    // Its button, one width in both pinned strips ("Masa kur", "Sohbete git"; the owner's ask, 27
    // Kasım: the two strips alike).
    action: 116,
  },
  // The venue chat: 27 round; open, 16 inside, 12 apart, the head's chevron 18 and 8 from the
  // words; the field 44 high, 16 in at its left and 6 at its right, its send 36. Folded (54): 18 in
  // at its left and 7 at its right, 10 apart, its send 38.
  chat: {
    radius: 28,
    pad: 16,
    gap: 12,
    chevron: 18,
    headGap: 8,
    field: { height: 44, padLeft: 16, padRight: 6, send: 36, arrow: 16 },
    // Its strip in the pinned stack (the owner's design, 24 Kasım): the chat's tile 44, 12 round,
    // its icon 20; the name over the last line; the send round 32.
    // The icon a group chat's (27 Kasım), as large in its tile as the table's picture is.
    strip: { padLeft: 8, padRight: 10, gap: 12, send: 32, tile: 44, tileRadius: 12, icon: 28 },
  },
  // "Açık masalar" (`.oh`): its count 10 after it. A row (`.orw`): 8 above and under, 12 between
  // its parts; the picture 60, 16 round in a 2 edge; the name and its line 2 apart, the line's
  // parts 8 apart; the intent's tag 22 high, 8 in, 58 wide; Katıl 76 wide, Bu masadayım 14 in.
  // "Süren masalar" 22 under the rows (the list's 12 and 10), its note 4 under it (`.rnote`).
  lobby: {
    headGap: 10,
    row: { padY: 8, gap: 12, picture: 60, radius: 16, edge: 2, lineGap: 2, partGap: 8 },
    tag: { height: 22, padX: 8, width: 58 },
    join: 76,
    herePadX: 14,
    runningTop: 10,
    noteTop: 4,
  },
  // The pinned stack (the owner's design, 24 Kasım): the switch 8 under the bar (the switch stands
  // where Mesajlar's does, 61 under the status bar), its
  // parts 8 apart, 24 under the last strip (its shadow's room: cut at 8 it drew a line across the
  // ground, the owner's report, 27 Kasım) and a 24 fade to the page under it.
  pinned: { padTop: 4, padBottom: 24, gap: 8 },
  // "Masalar  Akış" as title words (Mekan · Masalar / Akış anahtarı, C; 2 Aralık): 36 high, 18
  // apart, the other one at 55 %.
  // A dot before a word, a count after it, 6 from it.
  // Following the swipe, the other word is the ink at 40 % (as quiet as the muted at 55 %).
  viewSwitch: { height: 36, gap: 18, quiet: 0.55, quietInk: 0.4, inner: 6 },
  // Mekan's switch as words over a line (Mekan · Masalar / Akış anahtarı, A; the owner's pick,
  // 2 Aralık): 15 words 24 apart, 10 over and 9 under them, the shown one's 2 green line on the
  // hairline under both; 40 high with the hairline.
  viewSwitchLine: {
    height: 40,
    gap: 24,
    padTop: 10,
    line: 2,
    // The lively line (every screen's; sekme başlığı E, the owner's pick, 12 Aralık): the shown word 1.2
    // times its size from its left, the line 3 thick and as wide as the grown word; between two
    // words its front edge runs over the first 60 % of the way and its back edge over the last
    // 60 %, so it stretches across both and gathers.
    lively: { grow: 1.2, line: 3, lead: 0.6 },
  },
  // The views side by side (TabPager): a sideways run of 24 takes the swipe (12 up or down leaves
  // it to the scroll), past 30 % of the page or a 500 px/s flick turns it, the row settles in 260
  // ms, and past the first or the last page it follows the finger at 30 %.
  pager: { start: 24, failY: 12, turnShare: 0.3, flick: 500, settleMs: 260, edge: 0.3 },
  // The request's notice over the tab bar (`.snk`): 16 above it, its loader 22.
  notice: { above: 16, lead: 22 },
  // The menu's first row: 14 / 16 / 12 inside, 8 between its line and its bar; the bar 5 high.
  stay: { padTop: 14, padX: 16, padBottom: 12, gap: 8, bar: 5 },
  light: {
    segFace: {
      fill: '#FFFFFF',
      edge: 'rgba(255, 255, 255, 0.90)',
      inset: 'inset 0px 1px 0px rgba(255, 255, 255, 0.95)',
      shadow: '0px 10px 30px rgba(3, 27, 11, 0.08)',
    },
    segOnShadow: '0px 3px 10px rgba(3, 27, 11, 0.10)',
    // The table card's face: the board's `.glass` (skall.css --glass-bg, --glass-line,
    // --glass-shadow).
    card: {
      fill: 'linear-gradient(180deg, rgba(255, 255, 255, 0.80), rgba(255, 255, 255, 0.54))',
      edge: 'rgba(255, 255, 255, 0.86)',
      inset: 'inset 0px 1px 0px #FFFFFF',
      shadow: '0px 18px 44px rgba(4, 73, 35, 0.10), 0px 2px 6px rgba(4, 73, 35, 0.05)',
    } satisfies ExploreFace,
    // Milk glass (the owner's call, 24 Kasım): a see-through white of one tone (no gradient, the
    // owner's call the same night), the page's ground faintly through it; a bright edge and a top
    // light. Nothing blurs live (glass.ts).
    chatCard: {
      fill: 'rgba(255, 255, 255, 0.6)',
      edge: 'rgba(255, 255, 255, 0.95)',
      inset: 'inset 0px 1px 0px #FFFFFF',
      shadow: '0px 10px 26px rgba(3, 27, 11, 0.08)',
    } satisfies ExploreFace,
    // "Mekandasın" (--success-soft, --on-success-soft; the dot in the words' colour).
    here: { fill: '#CDEFD9', ink: '#0F5C31', dot: '#0F5C31' },
    // The pictures' edge (the table's picture, its panel, the strip's and the lobby's pictures).
    frame: 'rgba(3, 27, 11, 0.22)',
    panel: { fill: 'rgba(255, 255, 255, 0.95)', shadow: '0px 6px 18px rgba(0, 0, 0, 0.18)' },
    status: { fill: '#FFFFFF', ink: '#031B0B', shadow: '0px 4px 12px rgba(0, 0, 0, 0.18)' },
    dot: { off: '#9AA8A0', open: '#0E8745', full: '#FF4F8B' },
    faceRing: '#FFFFFF',
    faceShadow: '0px 2px 6px rgba(3, 27, 11, 0.16)',
    meter: { track: '#F2F2F2', free: '#0E8745', full: '#FF4F8B' },
    sentence: '#4A6550',
    clearInk: '#0B5A2D',
    // The soft buttons' icons (--accent) and a passive one's words (--muted).
    accent: '#0B783D',
    off: '#4A6550',
    stripSub: '#4A6550',
    // The lobby's intent tag (--surface2, --text).
    tag: { bg: '#F2F2F2', fg: '#031B0B' },
    chevron: '#9AAEA1',
    // The chat strip's tile (the pinned stack).
    chatTile: '#EEF3F0',
    field: '#F2F2F2',
    hint: '#6B7E71',
    count: '#4A6550',
    // The menu's first row.
    stayLabel: '#4A6550',
    stayValue: '#031B0B',
    stayTrack: 'rgba(3, 27, 11, 0.08)',
  },
  // The dark scheme is not drawn on the board: the kit's dark card and inks.
  dark: {
    segFace: { fill: '#171717', edge: 'rgba(255, 255, 255, 0.09)', inset: '', shadow: '' },
    segOnShadow: '',
    // `.dark .st`: #141414 in a 1 white 8 % edge, no shadow.
    card: {
      fill: '#141414',
      edge: 'rgba(255, 255, 255, 0.08)',
      inset: '',
      shadow: '',
    } satisfies ExploreFace,
    // Milk glass in the dark: a faint white of one tone over the black, a soft edge and a top light.
    chatCard: {
      fill: 'rgba(255, 255, 255, 0.08)',
      edge: 'rgba(255, 255, 255, 0.16)',
      inset: 'inset 0px 1px 0px rgba(255, 255, 255, 0.12)',
      shadow: '',
    } satisfies ExploreFace,
    here: { fill: 'rgba(61, 220, 132, 0.14)', ink: '#93EBB9', dot: '#93EBB9' },
    frame: 'rgba(255, 255, 255, 0.18)',
    panel: { fill: 'rgba(20, 20, 20, 0.95)', shadow: '' },
    status: { fill: '#141414', ink: '#EEF3F0', shadow: '0px 4px 12px rgba(0, 0, 0, 0.18)' },
    dot: { off: '#9AA8A0', open: '#3DDC84', full: '#FF4F8B' },
    faceRing: '#141414',
    faceShadow: '',
    meter: { track: '#1E1E1E', free: '#3DDC84', full: '#FF4F8B' },
    sentence: '#A6BFAB',
    clearInk: '#EEF3F0',
    accent: '#3DDC84',
    off: 'rgba(238, 243, 240, 0.36)',
    stripSub: '#A6BFAB',
    tag: { bg: '#1E1E1E', fg: '#EEF3F0' },
    chevron: '#A3AEA8',
    chatTile: '#1E1E1E',
    field: 'rgba(61, 220, 132, 0.10)',
    hint: '#A3AEA8',
    count: '#A3AEA8',
    stayLabel: '#A3AEA8',
    stayValue: '#EEF3F0',
    stayTrack: 'rgba(255, 255, 255, 0.08)',
  },
} as const;
