import { upperTr } from '@shared/trText.ts';
import { Image as PhotoView } from 'expo-image';
import Reanimated, {
  Easing as ReEasing,
  Keyframe,
  LayoutAnimationConfig,
} from 'react-native-reanimated';
import {
  Children,
  createContext,
  isValidElement,
  type ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Image,
  type ImageSourcePropType,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';

import { FacePattern } from '@/components/FacePattern';
import { BusyRing, ButtonSweep, sweepColor } from '@/components/ButtonWait';
import { boxShadowParts, shadowParts } from '@/components/NativeShadow';
import { useLabOff } from '@/lib/drawLab';
import { useNarrow } from '@/lib/useNarrow';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { useReduceTransparency } from '@/lib/useReduceTransparency';
import { AURA, MOTION } from '@/theme/aura';
import {
  BTN_STRONG,
  type ButtonGlassKind,
  EYEBROW_NARROW,
  KIT,
  KIT_TYPE,
  type KitTextVariant,
} from '@/theme/auraKit';
import type { ExploreFace } from '@/theme/explore';
import { gradientStyle } from '@/theme/gradient';
import { BUTTON_FROSTED, Frost, FROSTED } from '@/components/LiquidGlass';
import { CLEAR_ON_SHEET } from '@/theme/buttonGlass';
import { BUTTON_FROST } from '@/theme/glass';
import { BADGE_ROLL } from '@/theme/waits';
import { useTheme } from '@/theme/ThemeProvider';

import { CapIcon, type CapIconName } from './CapIcon';
import { springConfig, SWAP_RN } from './motion';
import { photoCacheKey } from '@/lib/usePhoto';
import { BtnInk } from '@/motion/BtnInk';
import { LiveShine } from '@/motion/LiveShine';
import { holdAfter, PRESS_DELAY, usePress } from '@/motion/Tap';

// The canvas's component kit (docs/design/aura/project/aura.css), class for class. Values from
// theme/auraKit.ts; nothing is measured here.

export function useKit() {
  const { scheme } = useTheme();
  return { scheme, c: KIT[scheme], tags: scheme === 'dark' ? KIT.tagsDark : KIT.tags };
}

// Text: .display, .title, .h3, .body, .fine, .eyebrow, .stamp; `strong` is .strong (ink, 600).
// .body, .fine, .eyebrow and .stamp are muted unless `ink` or `strong`; `color` wins over both.
// `note` too: a description under a title is quieter than it (the owner's report, 2 Kasım, 3.4).
// A section's label is muted everywhere (the owner's call, 19 Kasım: one section head, grey).
const MUTED: readonly KitTextVariant[] = [
  'body',
  'fine',
  'eyebrow',
  'stamp',
  'member',
  'note',
  'sectionHead',
];
export function T({
  v = 'body',
  ink,
  strong,
  color,
  center,
  lines,
  clip,
  fit,
  tabular,
  style,
  children,
  testID,
  accessibilityRole,
  accessibilityLiveRegion,
}: {
  v?: KitTextVariant;
  ink?: boolean;
  strong?: boolean;
  color?: string;
  center?: boolean;
  lines?: number;
  // Its last line cut at the edge, no "…" (a preview that fades out: tuval Mesajlar `.pv`).
  clip?: boolean;
  // Shrinks to fit its lines rather than ending in "…" (CLAUDE.md → Ekran davranışı).
  fit?: boolean;
  // Digits of one width (a time at a list row's right, iskelet.md → 5.3).
  tabular?: boolean;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  testID?: string;
  accessibilityRole?: 'header' | 'text';
  accessibilityLiveRegion?: 'polite' | 'assertive' | 'none';
}) {
  const { c } = useKit();
  const narrow = useNarrow();
  const tone = color ?? (MUTED.includes(v) && !ink && !strong ? c.muted : c.ink);
  return (
    <Text
      testID={testID}
      accessibilityRole={accessibilityRole}
      accessibilityLiveRegion={accessibilityLiveRegion}
      numberOfLines={lines}
      ellipsizeMode={clip ? 'clip' : undefined}
      adjustsFontSizeToFit={fit}
      minimumFontScale={fit ? MIN_FIT : undefined}
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      style={[
        v === 'eyebrow' && narrow ? EYEBROW_NARROW : KIT_TYPE[v],
        strong ? KIT_TYPE.strong : null,
        { color: tone, textAlign: center ? 'center' : undefined },
        tabular ? TABULAR : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
}
// The canvas's type grows with the system's text size up to this much.
const MAX_FONT_SCALE = 1.3;
const MIN_FIT = 0.5;
const TABULAR: TextStyle = { fontVariant: ['tabular-nums'] };

// .glass (.sm, .pad, .pad-lg): frosted white, a white edge, the soft green shadow and a light top
// line; in the dark flat #141414 with a 9 % white edge.
// Inside a sheet a glass card lies flat: the sheet is the surface, and its scroll clips a card's
// soft shadow into square corners outside the round ones (the owner's report, 28 Ekim).
const FlatGlass = createContext(false);
export function InSheet({ children }: { children: ReactNode }) {
  return <FlatGlass.Provider value>{children}</FlatGlass.Provider>;
}

// On a card (a Glass) a button lies on the card, not on the screen's backdrop: it keeps its own
// fill over the card, unfrosted (a frost there would show the clouds through the card).
const OnCard = createContext(false);

// In a screen's top bar, on its plain ground (the owner's call, 6 Aralık): a clear round there is
// its icon alone, no fill, line nor shadow (X's and Instagram's bars).
const OnBar = createContext(false);
export function InTopBar({ children }: { children: ReactNode }) {
  return <OnBar.Provider value>{children}</OnBar.Provider>;
}

// Whether a clear button here is frosted (ui/LiquidGlass → Frost): where the glass blurs, straight
// on the screen (not on a card, not in a sheet). Çizim ölçümü's `buzlu` (lib/drawLab.ts) unfrosts it:
// the control keeps its own fill, as where the glass does not blur. With the system's "reduce
// transparency" on nothing is frosted (iskelet.md → 6.6).
export function useFrost(): boolean {
  const onCard = useContext(OnCard);
  const flat = useContext(FlatGlass);
  const labOff = useLabOff('buzlu');
  const solid = useReduceTransparency();
  return FROSTED && !onCard && !flat && !labOff && !solid;
}

// Whether a clear button here is frosted (theme/glass.ts → BUTTON_FROST): as useFrost, on the
// buttons' own switch.
export function useButtonFrost(): boolean {
  const onCard = useContext(OnCard);
  const flat = useContext(FlatGlass);
  const labOff = useLabOff('buzlu');
  const solid = useReduceTransparency();
  return BUTTON_FROSTED && !onCard && !flat && !labOff && !solid;
}

export function Glass({
  sm,
  pad,
  radius: round,
  frost,
  face,
  keepFace,
  style,
  children,
  testID,
}: {
  sm?: boolean;
  pad?: 'pad' | 'lg';
  // Its own roundness (a pill: half its height), the shadow drawn to the same.
  radius?: number;
  // A control on glass (a field, a switch): the screen's backdrop frosted under its fill (the
  // owner's call, 30 Ekim). A card stays as it is.
  frost?: boolean;
  // A face of a board's own (Keşfet's `.glass` and `.card`, theme/explore.ts): its fill, edge, top
  // light and shadow in place of the kit's glass; inside a sheet the sheet's card as ever.
  face?: ExploreFace;
  // The board's face inside a sheet too (tuval Ayarlar, Mekan's invite: the sheet's own white
  // card, its edge and shadow).
  keepFace?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  testID?: string;
}) {
  const { c: kitColors, scheme } = useKit();
  const inSheet = useContext(FlatGlass);
  const flat = inSheet && !(face && keepFace);
  const c =
    face && !flat
      ? {
          ...kitColors,
          glass: face.fill,
          glassEdge: face.edge,
          glassInset: face.inset,
          glassShadow: face.shadow,
        }
      : kitColors;
  const shadowOff = useLabOff('golge');
  // Çizim ölçümü's `kart`, and the system's "reduce transparency" (iskelet.md → 6.6) outside a
  // sheet (a card there is already opaque): the toned opaque fill instead of the translucent glass.
  const labFlat = useLabOff('kart');
  const solid = useReduceTransparency();
  const flatFill = labFlat || (solid && !flat);
  const canFrost = useFrost();
  const frosted = !!frost && canFrost;
  const radius = round ?? (sm ? KIT.size.glassRadiusSm : KIT.size.glassRadius);
  // In a sheet the card takes the sheet's card colour (U2: #1E1E1E in the dark).
  const fill = flat ? c.glassInSheet : c.glass;
  const shadow = shadowParts(
    shadowOff,
    flat ? undefined : c.glassShadow,
    c.glassInset,
    radius,
    StyleSheet.flatten(style)?.overflow !== 'hidden',
    KIT.size.edge,
  );
  return (
    <View
      testID={testID}
      style={[
        frosted ? null : flatFill ? { backgroundColor: c.sheetBase } : gradientStyle(fill),
        {
          borderRadius: radius,
          borderWidth: KIT.size.edge,
          borderColor: flat ? c.glassInSheetEdge : c.glassEdge,
          boxShadow: shadow.boxShadow,
          padding: pad === 'pad' ? KIT.size.pad : pad === 'lg' ? KIT.size.padLg : undefined,
        },
        style,
      ]}
    >
      {shadow.node}
      {frosted ? (
        <>
          <Frost radius={radius} ground={AURA[scheme].ground} />
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { borderRadius: radius },
              flatFill ? { backgroundColor: c.sheetBase } : gradientStyle(fill),
            ]}
          />
        </>
      ) : null}
      <OnCard.Provider value>{children}</OnCard.Provider>
    </View>
  );
}

// A clear button's frost (ui/LiquidGlass → Frost; the owner's call, 30 Ekim), round at its height.
function FrostOf({ height, fill }: { height: number; fill?: string }) {
  const { scheme } = useTheme();
  if (!useFrost()) return null;
  return <Frost radius={height / 2} ground={AURA[scheme].ground} fill={fill} />;
}

// A clear button's frost on the buttons' own switch (theme/glass.ts → BUTTON_FROST).
function ButtonFrost({ height }: { height: number }) {
  const { scheme } = useTheme();
  return (
    <Frost
      button
      radius={height / 2}
      ground={AURA[scheme].ground}
      fill={BUTTON_FROST.fill[scheme]}
    />
  );
}

// The press (iskelet.md → 2.3) is the motion kit's (src/motion/Tap.tsx): one source for Tap and
// every button here.
export { PRESS_DELAY, usePress };

// .btn (.primary, .glassy, .dark; .sm; .block): a capsule, its icon before its label. Busy (the
// owner's pick, 1 Aralık; tuval BekHepsi 3B): a light passes over it, its words stay (a sending
// button says "Gönderiliyor" with `loadingLabel`), still one line and its width kept; a second
// press is ignored.
// A button sits in a row's middle (Li, Row): its own `alignSelf` would otherwise put it at the
// row's top. In a column it keeps to the start, its own width.
const InRow = createContext(false);

export function Btn({
  label,
  onPress,
  variant = 'primary',
  sm,
  bar,
  block,
  snug,
  icon,
  lead,
  strong,
  loading,
  loadingLabel,
  disabled,
  tint,
  fill,
  trail,
  look,
  testID,
  accessibilityLabel,
  hitSlop,
  style,
}: {
  label: string;
  onPress?: () => void;
  // `ghost`: no fill, the text's colour ("Vazgeç" under a dialog's action).
  variant?: 'primary' | 'glassy' | 'dark' | 'danger' | 'ghost';
  // Two heights (the owner's call, 19 Kasım, docs/decisions/temel.md): the main 44 and `sm` 32.
  sm?: boolean;
  // In a top bar of round buttons: as tall as they are (the owner's report, 29 Ekim: Masa's
  // "Bitir" stood shorter than the rounds beside it), the small one's words and room.
  bar?: boolean;
  block?: boolean;
  // As wide as its words beside a wider button: 16 inside, its icon 20 (Aura v76 ProfilBaskasi,
  // "Arkadaşlıktan çıkar"; F1).
  snug?: boolean;
  icon?: CapIconName;
  // Something before the words in the icon's place (Profil's "N arkadaş": the friends' faces).
  lead?: ReactNode;
  // A clear button's words at 800 (the bar's Kaydet with something to save, iskelet.md → 2.1).
  strong?: boolean;
  loading?: boolean;
  // Its words while it waits; "Gönderiliyor" by default.
  loadingLabel?: string;
  disabled?: boolean;
  // The label's colour where the canvas gives one (Bitir, Ayrıl in red).
  tint?: string;
  // A flat fill where the canvas gives one (Kinshi's Doğru on --signal, a team's Katıl), with
  // `tint` for its words; no shadow.
  fill?: string;
  // Something after the words (Kinshi's count in Sonraki tura geç, its pass count).
  trail?: ReactNode;
  // A board's own words and room where it draws them (tuval Detay's "Mekana dön" 17/800, Aktivite's
  // "Paketlere bak", Sohbet's "Ekle"): the words' type, the room at either side, the gap and the
  // icon's size; the height stays the kit's (iskelet.md → 2.1).
  look?: BtnLook;
  testID?: string;
  accessibilityLabel?: string;
  // A small button's touch reaching past its face (components/Button: 36 high, touched at 44).
  hitSlop?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { c, scheme } = useKit();
  const inRow = useContext(InRow);
  const [down, setDown] = useState(false);
  // The width it had before it began to wait: "Gönderiliyor" (and no icon) never moves what is
  // next to it; the words shrink to fit instead.
  const [restWidth, setRestWidth] = useState(0);
  const press = usePress();
  const shadowOff = useLabOff('golge');
  const solid = useReduceTransparency();
  // iskelet.md → 2.1 (the new interface, 16 Kasım): the primary in the ink, darker while pressed;
  // the glassy the soft white; the danger the soft red; the ghost without a fill; no live blur.
  // Disabled takes the disabled fill and words, no icon, its touch off (never faded). "dark" (a
  // chip-like button) stays as it was.
  const off = disabled && !loading;
  const glass = variant !== 'dark';
  const kind: ButtonGlassKind =
    variant === 'danger'
      ? 'danger'
      : variant === 'glassy'
        ? 'clear'
        : variant === 'ghost'
          ? 'ghost'
          : 'prominent';
  const g = KIT.button[scheme][kind];
  const fg =
    variant === 'dark'
      ? (tint ?? (off ? c.onDisabled : c.onChipOn))
      : off
        ? g.off.ink
        : (tint ?? g.ink);
  const pressedFill = down && !off && !fill && g.pressed ? g.pressed : null;
  const buttonFrost = useButtonFrost();
  const frosted = buttonFrost && variant === 'glassy' && !off && !fill && !pressedFill;
  // On a dialog, a sheet or a card the soft white would not show: the sheets' quiet tone.
  const onCard = useContext(OnCard);
  const inSheet = useContext(FlatGlass);
  const onSurface = onCard || inSheet;
  const onSheet = variant === 'glassy' && onSurface && !off && !fill && !pressedFill;
  const height = bar ? KIT.size.topBtn : sm ? KIT.size.btnSm : KIT.size.btn;
  const small = sm || !!bar;
  const padX = snug ? KIT.size.btnPadXSnug : small ? KIT.size.btnPadXSm : KIT.size.btnPadX;
  const labelType = look?.type ? KIT_TYPE[look.type] : small ? KIT_TYPE.btnSm : KIT_TYPE.btn;
  // The soft outer shadow drawn natively (NativeShadow.tsx); the top light, the bottom line and the
  // white edge inside are inset shadows. A flat `fill` has none.
  const shadow =
    glass && !fill && !off
      ? shadowParts(
          shadowOff,
          g.shadow || undefined,
          g.inset || undefined,
          height / 2,
          true,
          KIT.size.edge,
        )
      : null;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      disabled={disabled || loading}
      onPress={onPress}
      hitSlop={hitSlop}
      unstable_pressDelay={press.delay}
      onPressIn={() => {
        press.onPressIn();
        setDown(true);
      }}
      onPressOut={() => {
        press.onPressOut();
        setDown(false);
      }}
      // Round like the button: a shadow a screen gives it (Paketler's Aç) drew a box round it.
      style={[
        {
          alignSelf: block ? 'stretch' : inRow ? 'center' : 'flex-start',
          borderRadius: KIT.size.btn,
        },
        style,
      ]}
    >
      <Animated.View
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          if (!loading && w !== restWidth) setRestWidth(w);
        }}
        style={[
          loading && restWidth > 0 ? { width: restWidth } : null,
          glass
            ? off
              ? { backgroundColor: g.off.fill }
              : fill
                ? { backgroundColor: fill }
                : {
                    ...(pressedFill
                      ? { backgroundColor: pressedFill }
                      : frosted
                        ? null
                        : onSheet
                          ? { backgroundColor: CLEAR_ON_SHEET[scheme].fill }
                          : gradientStyle(solid ? g.solid : g.fill)),
                    borderWidth: KIT.size.edge,
                    borderColor: onSheet ? CLEAR_ON_SHEET[scheme].edge : g.edge,
                    boxShadow: shadow?.boxShadow,
                  }
            : { backgroundColor: off ? c.disabledOnCard : c.chipOn },
          {
            height,
            paddingLeft: look?.padLeft ?? padX,
            paddingRight: look?.padRight ?? padX,
            borderRadius: height / 2,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: look?.gap ?? KIT.size.btnGap,
            transform: [{ scale: press.scale }],
          },
        ]}
      >
        {shadow?.node}
        {frosted ? <ButtonFrost height={height} /> : null}
        {loading && variant !== 'ghost' ? (
          <ButtonSweep color={sweepColor(fg)} radius={height / 2} />
        ) : null}
        <BtnInk gap={look?.gap ?? KIT.size.btnGap}>
          {loading ? null : lead ? (
            lead
          ) : icon && !off ? (
            // Disabled, no icon (Aura v65 `.btn.off`; the owner's report, 2 Kasım, 10.1).
            <CapIcon
              name={icon}
              color={fg}
              soft={kind === 'prominent' ? PRIMARY_SOFT : CLEAR_SOFT}
              size={look?.icon ?? (sm ? KIT.size.iconSm : snug ? KIT.size.iconSnug : KIT.size.icon)}
            />
          ) : null}
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={MIN_LABEL_SCALE}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
            style={[
              labelType,
              look?.type ? null : strong ? BTN_STRONG : null,
              { color: fg, flexShrink: 1 },
            ]}
          >
            {loading ? (loadingLabel ?? label) : label}
          </Text>
          {trail && !loading ? trail : null}
        </BtnInk>
      </Animated.View>
    </Pressable>
  );
}
export type BtnLook = {
  type?: KitTextVariant;
  padLeft?: number;
  padRight?: number;
  gap?: number;
  icon?: number;
};
const PRIMARY_SOFT = 0.62;
const CLEAR_SOFT = 0.5;
// A disabled switch (not a button: U10 is for buttons) still fades.
const DISABLED = 0.45;
const MIN_LABEL_SCALE = 0.6;

// .round (.glassy): a round icon button, 44.
export function Round({
  icon,
  label,
  onPress,
  glassy = true,
  color,
  badge,
  testID,
  disabled,
  loading,
  primary,
  big,
  light,
  side,
  onHold,
  glass,
  dot,
  dotLook,
  iconSize,
  children,
}: {
  icon?: CapIconName;
  label: string;
  onPress?: () => void;
  // Pressed and held: true while a finger is on it, false when it lifts (Krot's "Rolüm").
  onHold?: (on: boolean) => void;
  glassy?: boolean;
  color?: string;
  badge?: number;
  testID?: string;
  disabled?: boolean;
  // Pressed and waiting: a thin ring turns in the icon's place (BekHepsi 3B), a second press does
  // nothing.
  loading?: boolean;
  // The main action of a row (accept, join): the primary's round.
  primary?: boolean;
  // The venue page's back button: 44.
  big?: boolean;
  // Over a picture (U17): light glass, a white edge, the ink, in both schemes.
  light?: boolean;
  // Its own size (Masa's bar: 48, or 44 on a narrow phone).
  side?: number;
  // The buttons' glass (iskelet.md → 2.1) on a round: `prominent` (Mesajlar's new chat) or
  // `clear` (a bar's bell); no live blur.
  glass?: ButtonGlassKind;
  // A pink dot on its corner instead of a count (Mesajlar's bell, 5.4).
  dot?: boolean;
  // A board's own dot (tuval Mesajlar: 10, 9 from the top, 10 from the right, in a white ring).
  dotLook?: DotLook;
  // The icon's own size (tuval Mesajlar's bell: 21).
  iconSize?: number;
  children?: ReactNode;
}) {
  const { c, scheme } = useKit();
  const press = usePress();
  const s = side ?? (big ? KIT.size.roundLg : KIT.size.round);
  const shadowOff = useLabOff('golge');
  const solid = useReduceTransparency();
  const frost = useButtonFrost();
  const onCard = useContext(OnCard);
  const inSheet = useContext(FlatGlass);
  const onSurface = onCard || inSheet;
  const off = disabled && !loading;
  const bare = useContext(OnBar) && !onSurface && !primary && !light && glass !== 'prominent';
  // DENEME (19 Kasım, temel): three looks. `primary` is the main button's ink (not the green), and
  // the `clear` glass is the raised round itself.
  const g = primary || glass === 'prominent' ? KIT.button[scheme].prominent : null;
  const frosted = frost && glassy && !off && !light && !g && !bare;
  const fg = off
    ? c.onDisabled
    : g
      ? (color ?? g.ink)
      : primary
        ? KIT.onPrimary
        : light
          ? KIT.sceneRound.ink
          : (color ?? c.ink);
  const shadow = off
    ? null
    : g
      ? shadowParts(
          shadowOff,
          g.shadow || undefined,
          g.inset || undefined,
          s / 2,
          true,
          KIT.size.edge,
        )
      : primary
        ? shadowParts(shadowOff, c.primaryShadow, c.primaryInset, s / 2)
        : glassy && !bare
          ? shadowParts(
              shadowOff,
              c.raisedShadow || undefined,
              undefined,
              s / 2,
              true,
              KIT.size.edge,
            )
          : null;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }}
      onPress={onPress}
      disabled={disabled || loading}
      unstable_pressDelay={press.delay}
      onPressIn={() => {
        press.onPressIn();
        onHold?.(true);
      }}
      onPressOut={() => {
        press.onPressOut();
        onHold?.(false);
      }}
    >
      <Animated.View
        style={[
          {
            width: s,
            height: s,
            borderRadius: s / 2,
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ scale: press.scale }],
          },
          // Disabled (U10): the neutral fill, not faded.
          off
            ? { backgroundColor: frost ? c.disabled : c.disabledOnCard }
            : g
              ? {
                  ...gradientStyle(solid ? g.solid : g.fill),
                  borderWidth: KIT.size.edge,
                  borderColor: g.edge,
                  boxShadow: shadow?.boxShadow,
                }
              : primary
                ? { backgroundColor: KIT.primary, boxShadow: shadow?.boxShadow }
                : light
                  ? {
                      backgroundColor: KIT.sceneRound.bg,
                      borderWidth: KIT.size.edge,
                      borderColor: KIT.sceneRound.edge,
                    }
                  : glassy && !bare
                    ? {
                        backgroundColor: frosted
                          ? undefined
                          : onSurface
                            ? CLEAR_ON_SHEET[scheme].fill
                            : c.raisedRound,
                        borderWidth: KIT.size.edge,
                        borderColor: onSurface ? CLEAR_ON_SHEET[scheme].edge : c.raisedRoundEdge,
                        boxShadow: shadow?.boxShadow,
                      }
                    : null,
        ]}
      >
        {shadow?.node}
        {frosted ? <ButtonFrost height={s} /> : null}
        {loading ? (
          <BusyRing size={KIT.size.icon} color={KIT.pink} ink={fg} />
        ) : (
          (children ??
          (icon ? (
            <CapIcon
              name={icon}
              color={fg}
              size={iconSize ?? (s >= KIT.size.round ? KIT.size.roundIcon : KIT.size.icon)}
            />
          ) : null))
        )}
        {badge && !dot ? (
          <View style={{ position: 'absolute', top: -BADGE_OUT, right: -BADGE_OUT }}>
            <Badge count={badge} />
          </View>
        ) : null}
        {dot && dotLook ? (
          // `side` across with its ring inside (`.nd`, border-box: 9 with a 2 ring, the pink 5).
          <View
            style={{
              position: 'absolute',
              top: dotLook.top,
              right: dotLook.right,
              width: dotLook.side,
              height: dotLook.side,
              borderRadius: dotLook.side / 2,
              borderWidth: dotLook.ring,
              borderColor: dotLook.ringColor,
              backgroundColor: dotLook.color,
            }}
          />
        ) : dot ? (
          <View
            style={{
              position: 'absolute',
              top: DOT_IN,
              right: DOT_IN,
              width: KIT.size.dot,
              height: KIT.size.dot,
              borderRadius: KIT.size.dot / 2,
              backgroundColor: KIT.pink,
            }}
          />
        ) : null}
      </Animated.View>
    </Pressable>
  );
}
export type DotLook = {
  side: number;
  top: number;
  right: number;
  ring: number;
  color: string;
  ringColor: string;
};
const BADGE_OUT = 4;
// The dot sits inside the round's corner, on its edge's curve.
const DOT_IN = 9;

// .badge: a pink count; `green`: in the primary (Mesajlar's unread conversation, 5.4). A new count
// rolls up from under the old one (the owner's pick, 1 Aralık; tuval OrtHepsi 6B, "Sayı
// yuvarlanır"); the first count is simply there, and with reduce motion every count.
export function Badge({
  count,
  large,
  green,
}: {
  count: number;
  large?: boolean;
  green?: boolean;
}) {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const side = large ? KIT.size.badgeLg : KIT.size.badge;
  const label = count > 99 ? '99+' : String(count);
  // `.badge`, `.cnt`: --on-buzz on --buzz; white on the primary.
  const textStyle = [
    large ? KIT_TYPE.badgeLg : KIT_TYPE.badge,
    { color: green ? KIT.white : colors.onBuzz },
  ];
  const roll = badgeRoll(side);
  return (
    <View
      style={{
        minWidth: side,
        height: side,
        paddingHorizontal: KIT.size.badgePadX,
        borderRadius: side / 2,
        backgroundColor: green ? KIT.primary : KIT.pink,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {reduce ? (
        <Text maxFontSizeMultiplier={1} style={textStyle}>
          {label}
        </Text>
      ) : (
        <LayoutAnimationConfig skipEntering>
          <Reanimated.Text
            key={label}
            entering={roll.in}
            exiting={roll.out}
            maxFontSizeMultiplier={1}
            style={textStyle}
          >
            {label}
          </Reanimated.Text>
        </LayoutAnimationConfig>
      )}
    </View>
  );
}
const ROLL_EASE = ReEasing.bezier(...BADGE_ROLL.ease);
type Roll = { in: InstanceType<typeof Keyframe>; out: InstanceType<typeof Keyframe> };
const rolls = new Map<number, Roll>();
// The roll for a badge's height, made once per height.
function badgeRoll(side: number): Roll {
  const made = rolls.get(side);
  if (made) return made;
  const roll = {
    in: new Keyframe({
      0: { transform: [{ translateY: side }] },
      100: { transform: [{ translateY: 0 }], easing: ROLL_EASE },
    }).duration(BADGE_ROLL.ms),
    out: new Keyframe({
      0: { transform: [{ translateY: 0 }] },
      100: { transform: [{ translateY: -side }], easing: ROLL_EASE },
    }).duration(BADGE_ROLL.ms),
  };
  rolls.set(side, roll);
  return roll;
}

// .chip (.on): a filter. `tall`: Keşfet's kind chips (38 high, 15). It sinks when pressed like every
// button (hareket.json → press).
export function Chip({
  label,
  on,
  onPress,
  testID,
  tall,
  lg,
  md,
  narrow,
  filter,
  icon,
  accessibilityLabel,
  fixed,
}: {
  label: string;
  on?: boolean;
  onPress?: () => void;
  testID?: string;
  tall?: boolean;
  // Where the board draws a 40 chip (Keşfet, MekanLobiAc `.chip`): 40 high, 16 inside, 14/18.
  lg?: boolean;
  // U19: Mekan's spot, 40 high, 16 inside, 14.
  md?: boolean;
  // Aura v75 KesfetHaritaDar: 320 dp or the largest text (src/lib/narrow.ts), 46 high and 15.
  narrow?: boolean;
  // Süsle's filter (`.flt span`): 28 high, 11 inside, 12/16; --surface2 without a line or shadow,
  // its words muted (in the dark 60 %); chosen as every chosen chip.
  filter?: boolean;
  // U35: a worn part's chip leads with its close icon, 10 in on that side.
  icon?: CapIconName;
  accessibilityLabel?: string;
  // Its words keep their size in any system text size (a chip inside a fixed-height pill, as
  // Kinshi's turn chip beside the score's numbers).
  fixed?: boolean;
}) {
  const { c } = useKit();
  const press = usePress();
  // A clear chip frosts on the buttons' own switch (theme/glass.ts → BUTTON_FROST; the owner's
  // call, 23 Kasım: every pressable clear control).
  const frosted = useButtonFrost() && !on && !filter;
  const h = filter
    ? KIT.size.chipFilter
    : narrow
      ? KIT.size.chipNarrow
      : lg
        ? KIT.size.chipLg
        : md
          ? KIT.size.chip
          : tall
            ? KIT.size.chipTall
            : KIT.size.chip;
  // Its soft shadow natively (NativeShadow.tsx).
  const shadowOff = useLabOff('golge');
  const shadow = shadowParts(
    shadowOff,
    on || filter ? undefined : c.chipShadow || undefined,
    undefined,
    h / 2,
    true,
    KIT.size.edge,
  );
  return (
    <Pressable
      testID={testID}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={onPress ? { selected: !!on } : undefined}
      disabled={!onPress}
      onPress={onPress}
      unstable_pressDelay={press.delay}
      onPressIn={press.onPressIn}
      onPressOut={press.onPressOut}
    >
      <Animated.View
        style={{
          height: h,
          paddingLeft: icon ? KIT.size.chipIconPadLeft : undefined,
          paddingHorizontal: filter
            ? KIT.size.chipFilterPadX
            : md
              ? KIT.size.chipMdPadX
              : lg
                ? KIT.size.chipLgPadX
                : tall
                  ? KIT.size.chipTallPadX
                  : KIT.size.chipPadX,
          borderRadius: h,
          flexDirection: 'row',
          alignItems: 'center',
          gap: KIT.size.chipGap,
          backgroundColor: on ? c.chipOn : filter ? c.infoRow : frosted ? undefined : c.raisedChip,
          borderWidth: filter ? 0 : KIT.size.edge,
          borderColor: on ? c.chipOn : c.chipEdge,
          boxShadow: shadow.boxShadow,
          transform: [{ scale: press.scale }],
        }}
      >
        {shadow.node}
        {frosted ? <ButtonFrost height={h} /> : null}
        {icon ? (
          // A chosen chip's icon as clear as its words (the owner's call, 19 Kasım).
          <CapIcon
            name={icon}
            color={on ? c.onChipOn : c.muted}
            soft={on ? 1 : undefined}
            size={KIT.size.iconSm}
          />
        ) : null}
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={fixed ? 1 : MAX_FONT_SCALE}
          style={[
            filter
              ? KIT_TYPE.chipFilter
              : md
                ? KIT_TYPE.chipMd
                : lg
                  ? KIT_TYPE.chipMd
                  : tall || narrow
                    ? KIT_TYPE.chipLg
                    : KIT_TYPE.chip,
            { color: on ? c.onChipOn : filter ? c.filterInk : c.ink },
          ]}
        >
          {label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

export type TagTone =
  | 'purple'
  | 'pink'
  | 'amber'
  | 'green'
  | 'glassy'
  | 'art'
  | 'artLit'
  | 'artOk'
  | 'scene'
  | 'sceneCalm'
  | 'event'
  | 'eventTime';

// .tag: a small capsule of a colour, its dot or icon first.
export function Tag({
  label,
  tone = 'glassy',
  lead,
  height,
  large,
  fit,
  colors: own,
}: {
  label: string;
  tone?: TagTone;
  lead?: ReactNode;
  height?: number;
  // A venue page's tags over its scene: 30 high, 14.
  large?: boolean;
  // Within a narrow place: the words shrink to fit rather than end in "…".
  fit?: boolean;
  // A ground and ink of the canvas's own (Kinshi's team labels, Doğru, Pas, Yasak!).
  colors?: { bg: string; fg: string; edge?: string };
}) {
  const { c, tags } = useKit();
  const frosted = useFrost() && tone === 'glassy' && !own;
  // `art`: dark glass over a picture (Masa's game cards); `artLit` white there (the person's vote);
  // `artOk` white with the success green (the owner's "Aç": the green tag did not read over the
  // posters, the owner's report, 6 Kasım, round 3).
  const colors = own
    ? own
    : tone === 'glassy'
      ? { bg: c.raisedRound, fg: c.ink }
      : tone === 'art'
        ? { bg: KIT.artTag, fg: KIT.white }
        : tone === 'artLit'
          ? { bg: KIT.white, fg: KIT.light.ink }
          : tone === 'artOk'
            ? { bg: KIT.white, fg: KIT.tags.green.fg }
            : tone === 'scene'
              ? KIT.sceneTag
              : tone === 'sceneCalm'
                ? KIT.sceneTagCalm
                : tone === 'event'
                  ? KIT.eventTag
                  : tone === 'eventTime'
                    ? KIT.eventTimeTag
                    : { bg: tags[tone].bg, fg: tags[tone].fg };
  return (
    <View
      style={{
        height: height ?? (large ? KIT.size.tagLg : KIT.size.tag),
        paddingHorizontal: large
          ? KIT.size.tagLgPadX
          : height
            ? KIT.size.chipPadX - 1
            : KIT.size.tagPadX,
        borderRadius: KIT.size.chip,
        flexDirection: 'row',
        alignItems: 'center',
        gap: KIT.size.tagGap,
        backgroundColor: frosted ? undefined : colors.bg,
        borderWidth: own ? (own.edge ? KIT.size.edge : 0) : tone === 'glassy' ? KIT.size.edge : 0,
        borderColor: own?.edge ?? c.raisedEdge,
        alignSelf: 'flex-start',
      }}
    >
      {tone === 'glassy' && !own ? (
        <FrostOf height={height ?? (large ? KIT.size.tagLg : KIT.size.tag)} fill={colors.bg} />
      ) : null}
      {lead}
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit={fit}
        minimumFontScale={fit ? MIN_TAG_SCALE : undefined}
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[
          large ? KIT_TYPE.tagLg : KIT_TYPE.tag,
          { color: colors.fg },
          fit ? { flexShrink: 1 } : null,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const MIN_TAG_SCALE = 0.7;

// .live: the live dot and its words (the dot: motion/LiveDot, "Yörünge", 30 Kasım).
export function Live({
  label,
  large,
  soft,
}: {
  label: string;
  // Mekan's "Mekandasın" at 14; the venue chat's "şu an aktif" at 500 in the muted ink (U20).
  large?: boolean;
  soft?: boolean;
}) {
  const { c } = useKit();
  const type = large ? KIT_TYPE.liveLg : soft ? KIT_TYPE.liveSoft : KIT_TYPE.live;
  // The words themselves shine (canlılık noktası M, 2 Aralık): no dot.
  return (
    <LiveShine
      text={label}
      style={type}
      color={soft ? c.muted : c.ink}
      light={c.link}
      maxFontSizeMultiplier={MAX_FONT_SCALE}
    />
  );
}

// A board's own dot where it draws one (`.here i`, `.semt .ey i`): its colour and size, a ring only
// where the board gives one (`darkRing`: kept in the dark too, `.semt.in .ey i`).
export function PulseDot({
  color = KIT.pink,
  ring,
  size = KIT.size.dot,
  darkRing,
}: {
  color?: string;
  ring?: string;
  size?: number;
  darkRing?: boolean;
}) {
  const { scheme } = useKit();
  // The core's still ring natively (NativeShadow.tsx). None in the dark: there it stood as a grey
  // disc round the dot (the owner's report, 2 Kasım, 2.2; skall.css K13). The dot does not move
  // (yeni arayüz tuvali: 8, the ring still).
  const glow = boxShadowParts(
    useLabOff('golge'),
    !ring || (scheme === 'dark' && !darkRing)
      ? undefined
      : `0px 0px 0px ${KIT.size.dotRing}px ${ring}`,
    size / 2,
  );
  return (
    <View
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
      accessible={false}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          boxShadow: glow.boxShadow,
        }}
      >
        {glow.node}
      </View>
    </View>
  );
}

// .sec: a section's heading and its note at the right, on a baseline.
export function Sec({ title, note, large }: { title: string; note?: string; large?: boolean }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        paddingTop: KIT.size.secPadTop,
      }}
    >
      {/* U4: a section's head at h3 (Mekan's lobby still 21, its note 14). */}
      <T v={large ? 'secXl' : 'h3'} accessibilityRole="header">
        {title}
      </T>
      {note ? <T v={large ? 'fineLg' : 'fine'}>{note}</T> : null}
    </View>
  );
}

// .glass.list with .li rows: a hairline between rows.
export function GlassList({ children, testID }: { children: ReactNode; testID?: string }) {
  const { c } = useKit();
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <Glass testID={testID} style={{ paddingVertical: KIT.size.listPadY }}>
      {rows.map((row, i) => (
        <View
          key={i}
          style={i > 0 ? { borderTopWidth: KIT.size.hair, borderTopColor: c.hair } : undefined}
        >
          {row}
        </View>
      ))}
    </Glass>
  );
}

// A list: the rows in one glass card (`.glass.sm.lst`; the owner's report, 2 Kasım, 16.1: the rows
// stood bare on the ground; each row a card of its own looked heavy, 30 Ekim), a hairline between
// them from where the text starts to the row's inner right edge (16.2). `inset`: how far in the
// hairline starts (the row's picture and the gap after it): a settings list's icon 24 + 12 = 36,
// a person's list `person` (the face 44 + 12 = 56).
const ROW_INSET = KIT.size.av.row + KIT.size.liGap;

export function RowList({
  children,
  testID,
  inset = ROW_INSET,
  person,
  plain,
}: {
  children: ReactNode;
  testID?: string;
  inset?: number;
  // A person's list (aura v71, `.av` 44): the hairline from the 44 face; the default stays.
  person?: boolean;
  // Already on a card (Keşfet's map card): no card of its own, the rows to the card's padding.
  plain?: boolean;
}) {
  const { c } = useKit();
  const rows = Children.toArray(children).filter(Boolean);
  const Card = plain ? PlainRows : Glass;
  return (
    <Card sm testID={testID} style={plain ? undefined : { overflow: 'hidden' }}>
      {rows.map((row, i) => (
        <View key={isValidElement(row) && row.key !== null ? row.key : i}>
          {i > 0 ? (
            <View
              style={{
                height: KIT.size.hair,
                marginLeft: KIT.size.liPadX + (person ? KIT.size.avPerson + KIT.size.liGap : inset),
                marginRight: KIT.size.liPadX,
                backgroundColor: c.hair,
              }}
            />
          ) : null}
          {row}
        </View>
      ))}
    </Card>
  );
}
function PlainRows({ testID, children }: { sm?: boolean; testID?: string; children: ReactNode }) {
  return (
    <View testID={testID} style={{ marginHorizontal: -KIT.size.liPadX }}>
      {children}
    </View>
  );
}

// .li: a list row.
export function Li({
  children,
  onPress,
  onLongPress,
  testID,
  accessibilityLabel,
  padY = KIT.size.liPadY,
  padX = KIT.size.liPadX,
  gap = KIT.size.liGap,
  top,
  minHeight,
}: {
  children: ReactNode;
  onPress?: () => void;
  // The row's menu (Mesajlar: a conversation's Sabitle, Arşivle, Sohbeti sil); a screen reader
  // reaches it as the row's long press action.
  onLongPress?: () => void;
  testID?: string;
  accessibilityLabel?: string;
  // Above and under (Mesajlar's rows: 12).
  padY?: number;
  // Inside (Profil's rows: 18).
  padX?: number;
  // Between the picture and the words (Aktiviteler's rows: 14).
  gap?: number;
  // The picture at the top rather than in the middle (the lobby's narrow row).
  top?: boolean;
  // The row's least height (a settings row: 64).
  minHeight?: number;
}) {
  const style: ViewStyle = {
    minHeight,
    flexDirection: 'row',
    alignItems: top ? 'flex-start' : 'center',
    gap,
    paddingVertical: padY,
    paddingHorizontal: padX,
  };
  const row = <InRow.Provider value>{children}</InRow.Provider>;
  if (!onPress)
    return (
      <View testID={testID} style={style}>
        {row}
      </View>
    );
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={holdAfter(PRESS_DELAY)}
      accessibilityActions={onLongPress ? LONG_PRESS_ACTION : undefined}
      onAccessibilityAction={
        onLongPress
          ? (e) => {
              if (e.nativeEvent.actionName === 'longpress') onLongPress();
            }
          : undefined
      }
      // A row under a scrolling finger never looks pressed (iskelet.md → 2.3, 6.4).
      unstable_pressDelay={PRESS_DELAY}
    >
      {/* The style on an inner View: NativeWind drops a function `style` on Pressable in release
          (docs/arsiv/DECISIONS.md). */}
      {/* Pressed, the row dims as one picture: dimmed part by part, a face's photo went see-through
          and the coloured ground under it showed (the owner's report, 8 Aralık). */}
      {({ pressed }) => (
        <View
          needsOffscreenAlphaCompositing={pressed}
          style={[style, pressed ? { opacity: PRESSED_ROW } : null]}
        >
          {row}
        </View>
      )}
    </Pressable>
  );
}
const PRESSED_ROW = 0.7;
const LONG_PRESS_ACTION = [{ name: 'longpress' as const }];

// A settings row's icon (iskelet.md → 2.4): white on a coloured square, 32 and 10 round.
export function IconSquare({
  name,
  tone,
  size = KIT.size.iconSm,
}: {
  name: CapIconName;
  tone: string;
  // The icon's own size where a board gives one (tuval Ayarlar: 17).
  size?: number;
}) {
  return (
    <View
      style={{
        width: KIT.rowIcon.side,
        height: KIT.rowIcon.side,
        borderRadius: KIT.rowIcon.radius,
        backgroundColor: tone,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <CapIcon name={name} color={KIT.white} soft={1} size={size} />
    </View>
  );
}

// .thumb: a picture with rounded corners and a soft shadow (60, 18).
export function Thumb({
  source,
  size = KIT.size.thumb,
  radius = KIT.size.thumbRadius,
  accessibilityLabel,
}: {
  source: ImageSourcePropType | undefined;
  size?: number;
  radius?: number;
  accessibilityLabel?: string;
}) {
  const { c } = useKit();
  // Its soft shadow natively (NativeShadow.tsx).
  const shadow = boxShadowParts(useLabOff('golge'), KIT.thumbShadow, radius);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        boxShadow: shadow.boxShadow,
        backgroundColor: c.raisedRound,
      }}
    >
      {shadow.node}
      {source ? (
        <Image
          fadeDuration={0}
          source={source}
          accessibilityLabel={accessibilityLabel}
          style={{ width: size, height: size, borderRadius: radius }}
        />
      ) : null}
    </View>
  );
}

// .av (.sm, .lg, .xl; c1 … c5): a face. A photo when there is one, else the name's first letter on
// a flat colour picked from the name. A ring in the surface's colour and a soft shadow (none in the
// dark; yeni arayüz tuvali ekran.css `.av`).
export function Av({
  name,
  photoUrl,
  size = 'md',
  board,
  children,
}: {
  name: string;
  photoUrl?: string | null;
  size?:
    | 'xs'
    | 'roomFace'
    | 'sm'
    | 'member'
    | 'bar'
    | 'list'
    | 'md'
    | 'row'
    | 'inbox'
    | 'seat'
    | 'lg'
    | 'xl'
    | 'big'
    | 'hero'
    | 'edit';
  // A board's own face (tuval Mesajlar, Dm): its ring inside the face's size, its colour and its
  // shadow.
  board?: AvBoard;
  // Something else in the ring (a capsule).
  children?: ReactNode;
}) {
  const { scheme } = useTheme();
  const side = KIT.size.av[size];
  const shadowOff = useLabOff('golge');
  // The outer ring only on the large faces (a profile's own page); a list's and a small face has
  // none (the owner's call, 27 Kasım).
  const big = size === 'xl' || size === 'big' || size === 'hero' || size === 'edit';
  if (board) {
    // The ring inside the face's size (ekran.css `.av`, border-box: a 48 face is 48 across, its
    // picture 44); `outside`, around it (`.fcs .av`: a 2 px shadow ring).
    const ringPx = big ? board.ring : 0;
    const out = board.outside ? ringPx : 0;
    const outer = side + 2 * out;
    const inset = board.outside ? 0 : ringPx;
    const inner = side - 2 * inset;
    const boardShadow = boxShadowParts(
      shadowOff,
      big ? board.shadow || undefined : undefined,
      outer / 2,
    );
    return (
      <View style={{ width: side, height: side }}>
        <View
          style={{
            position: 'absolute',
            left: -out,
            top: -out,
            width: outer,
            height: outer,
            borderRadius: outer / 2,
            backgroundColor: big ? board.ringColor : 'transparent',
            boxShadow: boardShadow.boxShadow,
          }}
        >
          {boardShadow.node}
        </View>
        <View
          style={[
            {
              position: 'absolute',
              left: inset,
              top: inset,
              width: inner,
              height: inner,
              borderRadius: inner / 2,
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
            },
            children || photoUrl ? null : gradientStyle(avatarGround(name, scheme)),
          ]}
        >
          {children ? (
            children
          ) : photoUrl ? (
            <>
              {/* Under the photo while it comes (OrtHepsi 7A): the ground and its capsules. */}
              {board.copy ? null : (
                <View
                  style={[
                    {
                      position: 'absolute',
                      top: 1,
                      left: 1,
                      right: 1,
                      bottom: 1,
                      borderRadius: inner / 2,
                      overflow: 'hidden',
                    },
                    gradientStyle(avatarGround(name, scheme)),
                  ]}
                >
                  <FacePattern side={inner - 2} />
                </View>
              )}
              <PhotoView
                source={{ uri: photoUrl, cacheKey: photoCacheKey(photoUrl) }}
                recyclingKey={photoCacheKey(photoUrl)}
                cachePolicy="memory-disk"
                transition={0}
                style={{ width: inner, height: inner }}
                accessibilityIgnoresInvertColors
              />
            </>
          ) : (
            <Text
              maxFontSizeMultiplier={1}
              style={[board.letter ?? KIT_TYPE.av[size], { color: KIT.white }]}
            >
              {initial(name)}
            </Text>
          )}
        </View>
      </View>
    );
  }
  const ring = !big ? 0 : size === 'hero' ? KIT.size.avRingHero : KIT.size.avRingXl;
  // The ring in the surface's colour (yeni arayüz tuvali ekran.css `.av`: --surface, #171717 in the
  // dark). U31: the profile's face in the dark sits in a ring of the dark card (#141414).
  const ringColor = size === 'hero' && scheme === 'dark' ? KIT.dark.raised : KIT[scheme].faceRing;
  const pick = avatarGround(name, scheme);
  // The face clips its photo, so its native shadow sits beside it in a box of the same size; none
  // in the dark (--shadow-raised).
  const shadow = shadowParts(
    shadowOff,
    big ? KIT[scheme].faceShadow || undefined : undefined,
    undefined,
    side / 2,
  );
  const face = (
    <View
      style={[
        {
          width: side,
          height: side,
          borderRadius: side / 2,
          borderWidth: ring,
          borderColor: ringColor,
          boxShadow: shadow.boxShadow,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
        },
        // Under a photo the ground stays a pixel inside the edge (it bled through the photo's
        // softened rim as a faint ring).
        children || photoUrl ? null : gradientStyle(pick),
      ]}
    >
      {children ? (
        children
      ) : photoUrl ? (
        // Kept in memory and on disk under the photo's own path, not its signed address
        // (PhotoImage): a new signature or a new render never loads it again or blinks it white.
        // Under it while it comes, the ground and its capsules (OrtHepsi 7A).
        <>
          <View
            style={[
              {
                position: 'absolute',
                top: 1,
                left: 1,
                right: 1,
                bottom: 1,
                borderRadius: side / 2,
                overflow: 'hidden',
              },
              gradientStyle(pick),
            ]}
          >
            <FacePattern side={side - 2 * ring - 2} />
          </View>
          <PhotoView
            source={{ uri: photoUrl, cacheKey: photoCacheKey(photoUrl) }}
            recyclingKey={photoCacheKey(photoUrl)}
            cachePolicy="memory-disk"
            transition={0}
            style={{ width: side, height: side }}
            accessibilityIgnoresInvertColors
          />
        </>
      ) : (
        <>
          <FacePattern side={side - 2 * ring} />
          <Text maxFontSizeMultiplier={1} style={[KIT_TYPE.av[size], { color: KIT.white }]}>
            {initial(name)}
          </Text>
        </>
      )}
    </View>
  );
  // The same structure with or without the shadow (the Çizim ölçümü's shadow step turns it off):
  // a wrapper that came and went remounted the photo, which went white and loaded again (the
  // owner's report, 29 Ekim).
  return (
    <View style={{ width: side, height: side }}>
      {shadow.node}
      {face}
    </View>
  );
}

export type AvBoard = {
  ring: number;
  ringColor: string;
  shadow: string;
  outside?: boolean;
  // The initial's own type (tuval Mesajlar `.rw .av`: 17).
  letter?: TextStyle;
  // A copy of a face already on the screen (a held row raised over its scrim): no coloured ground
  // under its photo, which showed for the frames the copy's photo took to come (the owner's
  // report, 8 Aralık: a green flash on the face as the long press opened).
  copy?: boolean;
};

function initial(name: string): string {
  return upperTr(name.trim().charAt(0)) || '?';
}

// A face without a photo: its flat colour from the name (ekran.css `.c1` … `.c5`), the scheme's own.
export function avatarGround(name: string, scheme: 'light' | 'dark'): string {
  const colors = scheme === 'dark' ? KIT.avColorsDark : KIT.avColors;
  return colors[colorIndex(name)] ?? colors[0];
}

function colorIndex(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return h % KIT.avColors.length;
}

// Masa's tabs (docs/design/aura → Masa): a glass capsule, the chosen tab raised white, the other's
// words muted; a count as a pink badge.
export function Seg<V extends string>({
  value,
  onChange,
  options,
  accessibilityLabel,
  narrow,
  board,
  settle,
}: {
  value: V;
  onChange: (v: V) => void;
  // Tell the screen only once the slide has ended: a choice that remakes the whole app (the
  // theme) would share the slide's frames.
  settle?: boolean;
  // `lead`: something before the words (Keşfet's Semt: the beating live dot, 26 Kasım).
  options: readonly {
    value: V;
    label: string;
    badge?: number;
    testID?: string;
    lead?: ReactNode;
  }[];
  accessibilityLabel?: string;
  // One height (the owner's call, 19 Kasım, docs/decisions/temel.md): 32 parts in a 40 pill.
  // Aura v75 AktivitelerDar: 320 dp or the largest text (src/lib/narrow.ts), tabs 52 high.
  narrow?: boolean;
  // A board's own tabs (tuval Aktivite: 40 parts in a 24 round, 15/700 words, its glass and the
  // chosen part's shadow); narrow still makes the parts 52.
  board?: SegBoard;
}) {
  const { c } = useKit();
  const flat = useContext(FlatGlass);
  const reduce = useReduceMotion();
  const item = narrow ? KIT.size.segItemNarrow : board ? board.item : KIT.size.segItem;
  const radius = board ? board.radius : KIT.size.seg;
  // The chosen tab's soft shadow natively (NativeShadow.tsx).
  const onShadow = boxShadowParts(
    useLabOff('golge'),
    board ? board.onShadow : c.segShadow || undefined,
    item / 2,
  );
  const indexOf = (v: V) =>
    Math.max(
      0,
      options.findIndex((o) => o.value === v),
    );
  // The white disk slides to the chosen tab on the swap curve (aktarim-31: Sohbetler / İstekler).
  // It starts on the press itself (the owner's report, 26 Kasım: started after the screen had
  // drawn the new tab, the slide shared its frames with the new content's and stuttered on every
  // tab). The chosen words follow the press at once (`pick`); a value set from outside slides the
  // disk too.
  const [width, setWidth] = useState(0);
  const [pick, setPick] = useState(value);
  const [at] = useState(() => new Animated.Value(indexOf(value)));
  const slide = useRef<Animated.CompositeAnimation | null>(null);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    setPick(value);
  }
  useEffect(() => {
    const to = indexOf(value);
    if (reduce) {
      at.setValue(to);
      return undefined;
    }
    slide.current?.stop();
    const anim = Animated.timing(at, {
      toValue: to,
      duration: SEG_SLIDE_MS,
      easing: SWAP_RN,
      useNativeDriver: true,
    });
    slide.current = anim;
    anim.start();
    return undefined;
    // Only a value from outside: a press has already slid the disk there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduce, at]);
  useEffect(() => () => slide.current?.stop(), []);
  const choose = (v: V) => {
    if (v === pick) return;
    setPick(v);
    slide.current?.stop();
    if (reduce) {
      at.setValue(indexOf(v));
      onChange(v);
      return;
    }
    const anim = Animated.timing(at, {
      toValue: indexOf(v),
      duration: SEG_SLIDE_MS,
      easing: SWAP_RN,
      useNativeDriver: true,
    });
    slide.current = anim;
    // A tab's pages stay built (TabPane): the screen hears of the choice on the slide's first
    // frame. A choice that remakes the whole app (the theme) waits for the slide to end (`settle`).
    if (settle) {
      anim.start(({ finished }) => {
        if (finished) onChange(v);
      });
      return;
    }
    anim.start();
    requestAnimationFrame(() => onChange(v));
  };
  const n = options.length;
  const gap = board?.gap ?? KIT.size.segGap;
  const cell = n > 0 ? (width - gap * (n - 1)) / n : 0;
  const frame: ViewStyle = {
    flexDirection: 'row',
    padding: board?.pad ?? KIT.size.segPad,
    gap,
    borderRadius: radius,
  };
  // A board's sunk track (tuval Ayarlar): a flat fill, no glass, no edge.
  const track = board?.track;
  const tabs = (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ flex: 1, flexDirection: 'row', gap }}
    >
      {width > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: cell,
            height: item,
            borderRadius: item / 2,
            backgroundColor: c.segOn,
            boxShadow: onShadow.boxShadow,
            transform: [
              {
                translateX: at.interpolate({
                  inputRange: [0, Math.max(1, n - 1)],
                  outputRange: [0, Math.max(1, n - 1) * (cell + gap)],
                }),
              },
            ],
          }}
        >
          {onShadow.node}
        </Animated.View>
      ) : null}
      {options.map((o) => {
        const on = o.value === pick;
        return (
          <Pressable
            key={o.value}
            testID={o.testID}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => choose(o.value)}
            style={{
              flex: 1,
              height: item,
              borderRadius: item,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: board?.badgeGap ?? KIT.size.tagGap,
            }}
          >
            {o.lead ?? null}
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={MIN_LABEL_SCALE}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              // U27: the tabs' words 14/600 at either size (`.seg span`).
              style={[
                board ? KIT_TYPE[board.type] : KIT_TYPE.btnSm,
                { color: on ? c.segOnInk : c.muted, flexShrink: 1 },
              ]}
            >
              {o.label}
            </Text>
            {o.badge ? <Badge count={o.badge} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
  return track ? (
    <View style={[frame, { backgroundColor: track }]}>{tabs}</View>
  ) : (
    <Glass
      frost
      radius={radius}
      face={board?.face}
      style={[flat ? gradientStyle(c.segTrackInSheet) : null, frame]}
    >
      {tabs}
    </Glass>
  );
}
export type SegBoard = {
  item: number;
  radius: number;
  type: KitTextVariant;
  face: ExploreFace;
  onShadow: string | undefined;
  // A sunk track instead of the glass (tuval Ayarlar: a flat fill) and the gap between the parts.
  track?: string;
  gap?: number;
  // Its padding inside the glass's edge (tuval Mesajlar `.sg`: 44 high in all, the edge counted)
  // and the room between a tab's words and its badge (`.sg span{gap:6}`).
  pad?: number;
  badgeGap?: number;
};
// hareket.json gives the swap curve no length: the disk's slide takes this long.
const SEG_SLIDE_MS = 300;

// Masa kur's switch (docs/design/aura → MasaKur): 56 × 34, off a sunk lilac track, on the primary;
// the white knob 3 in, sliding on the press spring (hareket.json). At once when motion is reduced.
// Only the knob; the row around it is the control (its label, its role and its press).
// `look`: a board's own track and knob colours (Ayarlar ailesi `.toggle`, theme/settings.ts).
export type SwitchLook = { off: string; on: string; knob: string; knobOn: string };
export function Switch({
  on,
  disabled,
  look,
}: {
  on: boolean;
  disabled?: boolean;
  look?: SwitchLook;
}) {
  const { c } = useKit();
  const reduce = useReduceMotion();
  const [x] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    if (reduce) {
      x.setValue(on ? 1 : 0);
      return undefined;
    }
    const anim = Animated.spring(x, { ...springConfig(MOTION.springs.press), toValue: on ? 1 : 0 });
    anim.start();
    return () => anim.stop();
  }, [on, reduce, x]);
  const inset = (KIT.size.switchH - KIT.size.switchKnob) / 2;
  const travel = KIT.size.switchW - KIT.size.switchKnob - 2 * inset;
  const knob = boxShadowParts(
    useLabOff('golge'),
    c.switchKnobShadow || undefined,
    KIT.size.switchKnob / 2,
  );
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        width: KIT.size.switchW,
        height: KIT.size.switchH,
        borderRadius: KIT.size.switchH / 2,
        backgroundColor: on ? (look?.on ?? KIT.primary) : (look?.off ?? c.switchOff),
        boxShadow: on ? undefined : c.switchInset || undefined,
        padding: inset,
        opacity: disabled ? DISABLED : 1,
      }}
    >
      <Animated.View
        style={{
          width: KIT.size.switchKnob,
          height: KIT.size.switchKnob,
          borderRadius: KIT.size.switchKnob / 2,
          backgroundColor: look ? (on ? look.knobOn : look.knob) : c.switchKnob,
          boxShadow: knob.boxShadow,
          transform: [
            { translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, travel] }) },
          ],
        }}
      >
        {knob.node}
      </Animated.View>
    </View>
  );
}
