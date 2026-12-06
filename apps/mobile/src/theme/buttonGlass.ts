// No imports: the root typecheck reads it through contrast.test.ts (auraKit.ts brings React
// Native's types). The kit reads it as KIT.button.
// The buttons (docs/design/iskelet.md → 2.1; the new interface's canvas, 16 Kasım, skall.css `.btn`):
// `prominent` the main action in the ink (in the dark a 94 % white with the dark ink, no shadow),
// darker while pressed; `clear` a light grey (`.btn.soft`; the owner's picture, 6 Aralık); `danger` the soft red (`.btn.danger`;
// in the dark the dialog's red at 12 %); `ghost` no fill, the text's colour ("Vazgeç"). `solid` is the
// fill with the system's "reduce transparency" on (iskelet.md → 6.6): opaque, the same tone over the
// scheme's ground. `off` is the disabled fill and words, no icon (`.btn.off`, `.btn.primary.off`).
// `green` is the old green glass the send rounds keep (Composer, the venue chat card's strip): the
// primary green stays for the send, a key, a badge and the live dot. `cover` a round over a picture
// (the profile's cover, `.tp .round`): a see-through white, in the dark a see-through #141414.
// In the dark the soft button is flat #1E1E1E in a 1 px line at 8 % (`.dark .st .btn.soft`).
const GREEN = 'linear-gradient(180deg, rgba(40, 170, 100, 0.92), rgba(14, 135, 69, 0.92))';
const GREEN_SOLID = 'linear-gradient(180deg, #28AA64, #0E8745)';
const GREEN_INSET =
  'inset 0px 1px 0px rgba(255, 255, 255, 0.45), inset 0px -1px 0px rgba(0, 40, 15, 0.25), inset 0px 0px 0px 1px rgba(255, 255, 255, 0.18)';
const OFF_LIGHT = { fill: '#EBEBEB', ink: '#4A6550' } as const;

export const BUTTON_GLASS = {
  light: {
    prominent: {
      fill: '#031B0B',
      solid: '#031B0B',
      pressed: '#14301C',
      edge: 'transparent',
      inset: '',
      shadow: '0px 8px 18px rgba(3, 27, 11, 0.22)',
      ink: '#FFFFFF',
      off: OFF_LIGHT,
    },
    // The owner's picture, 6 Aralık: a light grey in a thin grey line with no shadow.
    clear: {
      fill: '#F2F2F2',
      solid: '#F2F2F2',
      pressed: '',
      edge: '#D9D9D9',
      inset: '',
      shadow: '',
      ink: '#031B0B',
      off: OFF_LIGHT,
    },
    danger: {
      fill: '#FBE1DB',
      solid: '#FBE1DB',
      pressed: '',
      edge: 'transparent',
      inset: '',
      shadow: '',
      ink: '#A8301A',
      off: OFF_LIGHT,
    },
    ghost: {
      fill: 'transparent',
      solid: 'transparent',
      pressed: '',
      edge: 'transparent',
      inset: '',
      shadow: '',
      ink: '#031B0B',
      // No board draws a disabled ghost: it keeps no fill, its words the muted colour.
      off: { fill: 'transparent', ink: '#4A6550' },
    },
    green: {
      fill: GREEN,
      solid: GREEN_SOLID,
      pressed: '',
      edge: 'transparent',
      inset: GREEN_INSET,
      shadow: '0px 8px 20px rgba(14, 135, 69, 0.30)',
      ink: '#FFFFFF',
      off: OFF_LIGHT,
    },
    cover: {
      fill: 'rgba(255, 255, 255, 0.78)',
      solid: '#FFFFFF',
      pressed: '',
      edge: 'rgba(255, 255, 255, 0.90)',
      inset: '',
      shadow: '',
      ink: '#031B0B',
      off: OFF_LIGHT,
    },
  },
  dark: {
    prominent: {
      fill: 'rgba(255, 255, 255, 0.94)',
      // The 94 % white over the dark scheme's black ground.
      solid: '#F0F0F0',
      pressed: '#D6DED9',
      edge: 'transparent',
      inset: '',
      shadow: '',
      ink: '#0D0D0D',
      off: { fill: '#1E1E1E', ink: 'rgba(238, 243, 240, 0.4)' },
    },
    // The owner's picture, 6 Aralık: a dark grey in a thin grey line.
    clear: {
      fill: '#141414',
      solid: '#141414',
      pressed: '',
      edge: '#2A2A2A',
      inset: '',
      shadow: '',
      ink: '#EEF3F0',
      off: { fill: '#1E1E1E', ink: 'rgba(238, 243, 240, 0.4)' },
    },
    danger: {
      fill: '#3A221D',
      // The 12 % red over the dialog's surface (#171717).
      solid: '#312924',
      pressed: '',
      edge: 'transparent',
      inset: '',
      shadow: '',
      ink: '#FF977E',
      off: { fill: '#1E1E1E', ink: 'rgba(238, 243, 240, 0.4)' },
    },
    ghost: {
      fill: 'transparent',
      solid: 'transparent',
      pressed: '',
      edge: 'transparent',
      inset: '',
      shadow: '',
      ink: '#EEF3F0',
      off: { fill: 'transparent', ink: 'rgba(238, 243, 240, 0.4)' },
    },
    green: {
      fill: GREEN,
      solid: GREEN_SOLID,
      pressed: '',
      edge: 'transparent',
      inset: 'inset 0px -1px 0px rgba(0, 40, 15, 0.25)',
      shadow: '0px 10px 22px rgba(0, 0, 0, 0.35)',
      ink: '#FFFFFF',
      off: { fill: '#1E1E1E', ink: 'rgba(238, 243, 240, 0.4)' },
    },
    cover: {
      fill: 'rgba(20, 20, 20, 0.72)',
      solid: '#141414',
      pressed: '',
      edge: 'rgba(255, 255, 255, 0.12)',
      inset: '',
      shadow: '',
      ink: '#EEF3F0',
      off: { fill: '#1E1E1E', ink: 'rgba(238, 243, 240, 0.4)' },
    },
  },
} as const;
export type ButtonGlassKind = keyof typeof BUTTON_GLASS.light;

// A clear button (and the clear round) inside a dialog, a sheet or on a card (the owner's report,
// 22 Kasım: the soft white button did not show on the white dialog): the sheets' quiet track, a
// tone the surface under it is not; in the dark a white at 8 % over the #1E1E1E sheet.
export const CLEAR_ON_SHEET = {
  light: { fill: '#F2F2F2', edge: '#D9D9D9' },
  dark: { fill: 'rgba(255, 255, 255, 0.08)', edge: 'rgba(255, 255, 255, 0.10)' },
} as const;
