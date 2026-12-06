// What the tab bar shows behind it: skall's own glass (modules/skall-glass), the screen behind
// drawn under the bar, frosted (0.9.0, the owner's call, 29 Ekim; 0.7.0 to 0.8.0 a liquid lens).
// It replaced expo-blur's frosted glass (Dimezis BlurView, which drew every tab screen a second
// time into its buffer and laid a grain over it): this one replays the screen's own drawing, small.
//
// Android draws the glass from 12 (API 31: RenderEffect). Below 12 nothing shows through, so the
// bar is drawn opaque there: the screen ground under its gradient (the owner's decision,
// docs/SPEC_V4.md §4.C).
const ANDROID_BLUR_SDK = 31;

export function blursBehind(os: string, version: number | string): boolean {
  return os !== 'android' || Number(version) >= ANDROID_BLUR_SDK;
}

// One switch for the glass: false draws the bar on its solid ground everywhere, as below Android 12.
// Off (the owner's call, 6 Kasım: smoothness over the live glass, docs/decisions/cam-kapali.md): the
// tab bar's glass only ever showed the still ground under the fade, and every frosted control
// re-blurred the screen on each frame; everything takes its drawn, not live, look.
export const TAB_BAR_GLASS = false;

// The buttons' own glass (the owner's call, 22 Kasım: "sadece butonları cam modülüne geçir"): the
// clear buttons (Btn glassy, the clear round) frost the screen's backdrop behind them, with the
// tab bar, the message bar, the cards and the chips still drawn. The backdrop a button looks
// through is drawn again only where what is under the button changes (GlassTargetView). `fill`
// is the button's own colour over the frost: see-through, so the frost shows.
// Off (the owner's call, 6 Aralık): the buttons are a flat grey in a thin line now, the frost
// under their 94 % fill no longer showed; every button takes its drawn fill.
export const BUTTON_FROST = {
  on: false,
  fill: { light: 'rgba(242, 242, 242, 0.94)', dark: 'rgba(20, 20, 20, 0.94)' },
} as const;

// skall's glass under the tab bar and the message bar: frosted (the owner's call, 29 Ekim: frosted
// instead of the liquid lens, everywhere the glass was; the native view is modules/skall-glass).
// The screen behind is blurred as docs/design/aura's `.glass` blurs it, backdrop-filter:
// blur(24px) saturate(170%): `blur` the deviation in dp, `saturation` the colours' strength. The
// face's gradient (GLASS_FACE) is drawn over it at `overlay` of its strength; the edge and its inner
// light stay whole.
export const TAB_GLASS = {
  blur: 24,
  saturation: 1.7,
  overlay: 0.45,
} as const;

// Every button's glass look (the owner's call, 27 Ekim: one design language). A clear button (on
// the screen's ground) takes the tab bar's glass: its own fill at `clearFill`, v46's light gradient
// over it, the white edge and the inner light (GLASS_FACE). A coloured one keeps its colour whole,
// so its label reads, with a gloss from the top, a light edge and the inner light. Drawn, not live:
// the ground behind an in-page button is still (only floating parts carry the live glass,
// components/LiquidGlass.tsx).
export const BUTTON_GLASS = {
  clearFill: 0.55,
  gloss: {
    light: 'linear-gradient(180deg, rgba(255, 255, 255, 0.34), rgba(255, 255, 255, 0) 58%)',
    // No gloss in the dark (the owner's call, 28 Ekim: no white shine on objects).
    dark: 'linear-gradient(180deg, rgba(255, 255, 255, 0), rgba(255, 255, 255, 0) 58%)',
  },
  edge: { light: 'rgba(255, 255, 255, 0.42)', dark: 'rgba(255, 255, 255, 0.16)' },
  inner: {
    light: 'inset 0px 1px 0px 0px rgba(255, 255, 255, 0.55)',
    dark: 'inset 0px 1px 0px 0px rgba(255, 255, 255, 0)',
  },
} as const;

// The face drawn over the frosted glass of the message bar and the clear buttons: a light gradient,
// the edge and the inner light (v46's tab bar, kept as it was when v46 was removed, 30 Ekim).
export const GLASS_FACE = {
  light: {
    gradient: 'linear-gradient(135deg, rgba(255, 255, 255, 0.62), rgba(255, 255, 255, 0.2))',
    border: { width: 1, color: 'rgba(255, 255, 255, 0.78)' },
    inset: 'inset 0px 1.5px 1px 0px rgba(255, 255, 255, 0.95)',
  },
  dark: {
    // `.dark.pA`: the flat glass #141414 and its 9 % white edge.
    gradient: 'linear-gradient(135deg, rgba(20, 20, 20, 0.62), rgba(20, 20, 20, 0.2))',
    border: { width: 1, color: 'rgba(255, 255, 255, 0.09)' },
    inset: 'inset 0px 1.5px 1px 0px rgba(255, 255, 255, 0.067)',
  },
} as const;

// The long-press menu's scrim (MesajlarUzunBas `.ubs`: backdrop-filter blur(6px)): the screen
// behind, copied once when it opens, blurred by `blur` (the deviation in dp) under the scrim's
// colour (modules/skall-glass → BackdropBlurView; components/SheetScrim.tsx → hold). Off unless
// Çizim ölçümü's switch turns it on (lib/drawLab.ts → scrimGlass; docs/decisions/scrim-glass.md).
// The sheets' and the dialog's scrims are flat (ortak-temel-plan.md A.8).
export const SCRIM_GLASS = { blur: 6 } as const;

// The sheets' and the menus' cards are flat surfaces (yeni arayüz tuvali, ortak-temel-plan.md
// A.9–A.11): no live glass on them (it was SHEET_GLASS and MENU_GLASS, 28, until 17 Kasım).
