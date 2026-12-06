import { router } from 'expo-router';
import { createContext, type ReactNode, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { InTopBar, Round, T } from '@/aura/kit';
import { Text } from '@/components/Text';
import { tr } from '@/i18n/tr';
import { AURA, barBandCss, MOTION } from '@/theme/aura';
import { KIT } from '@/theme/auraKit';
import { gradientStyle } from '@/theme/gradient';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACING } from '@/theme/tokens';

import { arriveAt, bandReachAt, fadeAt } from './scrollMath';
import { useScreenScroll } from './ScrollScreen';

// The top bars (docs/design/iskelet.md → 3.1): screens do not write their own. `buyukBaslik` (a
// tab's own screen): the large title scrolls with the content and fades over MOTION.scroll's
// titleFade, shrinking to 0.94 from its lower left. `sayfa` (Arkadaşlar, the settings pages): the
// 46 glass back button on the bar, the 34/800 large title under it; scrolled, the title fades over
// 5 to 50, the band comes in and the bar's centred small title over 40 to 70. The band and the bar
// stay; everything here follows the finger one to one on the UI thread (4.1). `sohbet` and `kapak`
// take the band and the back button from here (their own screens come later).
export type TopBarKind = 'buyukBaslik' | 'sayfa';

const t = AURA.topBar;

// The ranges of each kind: the large title's fade (and the band's arrival), the bar title's.
export const TOP_BAR: Record<
  TopBarKind,
  { title: readonly [number, number]; barTitle: readonly [number, number]; scale: number }
> = {
  buyukBaslik: {
    title: MOTION.scroll.titleFade,
    barTitle: [MOTION.scroll.titleFade[1] - t.largeBarTitlePx, MOTION.scroll.titleFade[1]],
    scale: t.largeTitleScale,
  },
  sayfa: { title: t.pageTitleFade, barTitle: t.pageBarTitle, scale: 1 },
};

// Which part of a `sayfa` top (PageTop) Screen draws where: on a scrolling screen the bar's row over
// the content and the large title as the content's first part; on a still one both, in place.
export const PageTopPart = createContext<'whole' | 'bar' | 'title'>('whole');

// The bar's row: the back button's height, 8 over it and 4 under it.
export const TOP_BAR_ROW = SPACING[2] + KIT.size.topBtn + SPACING[1];

// The band behind the bar (118 high with the status bar; the ground at 84 %, its foot fading out):
// drawn once, only its opacity moves with the scroll (0 → 1 over `from`–`to`). Under a pinned field
// it reaches below the field (StickyField). Nothing on a screen that does not scroll.
export function BarBand({ from, to }: { from: number; to: number }) {
  const scroll = useScreenScroll();
  const { scheme } = useTheme();
  const reach = scroll?.reach ?? 0;
  const style = useAnimatedStyle(() => {
    if (!scroll) return { opacity: 0 };
    const y = scroll.y.get();
    return {
      opacity: arriveAt(y, from, to),
      transform: [{ translateY: bandReachAt(y, scroll.stickyAt.get(), reach) }],
    };
  });
  if (!scroll) return null;
  const height = t.bandHeight + reach;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: 'absolute', left: 0, right: 0, top: 0, height },
        gradientStyle(barBandCss(scheme, height)),
        style,
      ]}
    />
  );
}

// A bar's round over what is not a flat ground (the owner's ask, 6 Aralık): a see-through disc
// behind it. Over a cover, as the band comes in over `from`–`to` (the white or black ground under
// it) the disc fades out and the icon stands bare, like the bar's other rounds; only the disc's
// opacity moves. Without `from`–`to` (a chat's wallpaper, which never scrolls away) it stays.
export function CoverRound({
  from,
  to,
  side,
  children,
}: {
  from?: number;
  to?: number;
  side: number;
  children: ReactNode;
}) {
  const scroll = useScreenScroll();
  const { scheme } = useTheme();
  const disc = KIT.coverDisc[scheme];
  const fades = from !== undefined && to !== undefined;
  const style = useAnimatedStyle(() => ({
    opacity: scroll && fades ? 1 - arriveAt(scroll.y.get(), from, to) : 1,
  }));
  return (
    <View style={{ width: side, height: side }}>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            left: 0,
            top: 0,
            width: side,
            height: side,
            borderRadius: side / 2,
            backgroundColor: disc.fill,
            borderWidth: KIT.size.edge,
            borderColor: disc.edge,
          },
          style,
        ]}
      />
      <InTopBar>{children}</InTopBar>
    </View>
  );
}

// The bar's glass back button (44, iskelet.md → 2.1; a board's own side where it gives one).
export function BarBack({ onBack, side }: { onBack?: () => void; side?: number }) {
  return (
    <Round
      icon="back"
      side={side ?? KIT.size.topBtn}
      label={tr.common.back}
      onPress={onBack ?? (() => router.back())}
    />
  );
}

// A page whose title stands on the bar beside its back button, still (yeni arayüz tuvali,
// Ayarlar.dc.html `.ptop`: a 48 row, the 44 round back button, the title 12 beside it at 21/700).
export type InlineTop = { row: number; back: number; gap: number };

// The bar: the back button at the left, `trailing` at the right and the small title centred
// between them, coming in over `kind`'s range. Without a scroll the small title never shows (the
// large one stays in place). `inline`: the title beside the back button instead, never moving.
// Its rounds stand bare on the bar's ground (kit → InTopBar).
export function TopBarRow(props: Parameters<typeof TopBarRowParts>[0]) {
  return (
    <InTopBar>
      <TopBarRowParts {...props} />
    </InTopBar>
  );
}

function TopBarRowParts({
  kind,
  title,
  back = true,
  onBack,
  trailing,
  inline,
  sub,
}: {
  kind: TopBarKind;
  title: string;
  // With `inline`: a line under the title (MasaDavet `.pt2 span`, 13/18 500).
  sub?: string;
  back?: boolean;
  onBack?: () => void;
  trailing?: ReactNode;
  inline?: InlineTop;
}) {
  const scroll = useScreenScroll();
  const [side, setSide] = useState<number>(KIT.size.topBtn);
  const [from, to] = TOP_BAR[kind].barTitle;
  const titleStyle = useAnimatedStyle(() => ({
    opacity: scroll ? arriveAt(scroll.y.get(), from, to) : 0,
  }));
  if (inline) {
    return (
      <View className="flex-row items-center" style={{ minHeight: inline.row, gap: inline.gap }}>
        {back ? <BarBack onBack={onBack} side={inline.back} /> : null}
        {/* Wraps rather than cut at the largest text (CLAUDE.md → Ekran davranışı). */}
        <View style={{ flex: 1 }}>
          <T v="pageBarTitle" ink accessibilityRole="header">
            {title}
          </T>
          {sub ? <T v="fine">{sub}</T> : null}
        </View>
        {/* In a box, centred on the row as the back button is: a Btn keeps to its column's start
        (aura/kit → Btn) and stood at the row's top, 4 over the back button (the owner's report,
        23 Kasım, Süsle's Kaydet). */}
        {trailing ? <View>{trailing}</View> : null}
      </View>
    );
  }
  return (
    <View
      className="flex-row items-center justify-between"
      style={{ minHeight: KIT.size.topBtn, gap: SPACING[3] }}
    >
      {back ? <BarBack onBack={onBack} /> : <View />}
      {scroll ? (
        <Animated.View
          pointerEvents="none"
          // The large title is what a screen reader reads; this is its copy on the bar.
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[
            {
              position: 'absolute',
              left: side + SPACING[2],
              right: side + SPACING[2],
              top: 0,
              bottom: 0,
              justifyContent: 'center',
            },
            titleStyle,
          ]}
        >
          {/* At most two lines, smaller if it does not fit (as the room's title, ChatTopBar). */}
          <Text variant="heading" align="center" numberOfLines={2} adjustsFontSizeToFit>
            {title}
          </Text>
        </Animated.View>
      ) : null}
      {trailing ? (
        <View
          onLayout={(e) =>
            setSide(Math.max(KIT.size.topBtn, Math.ceil(e.nativeEvent.layout.width)))
          }
        >
          {trailing}
        </View>
      ) : null}
    </View>
  );
}

// What comes into the bar over [from, to] of the scroll (the `kapak` bar's small picture and name
// beside the back button, 5.2): its opacity follows the finger; never pressed, and a copy of what
// the screen reader reads on the page.
export function BarArrive({
  from,
  to,
  rise = 0,
  children,
}: {
  from: number;
  to: number;
  // How far it rises into place as it comes in (tuval Detay: the venue's name, 8).
  rise?: number;
  children: ReactNode;
}) {
  const scroll = useScreenScroll();
  const style = useAnimatedStyle(() => {
    const a = scroll ? arriveAt(scroll.y.get(), from, to) : 0;
    return { opacity: a, transform: [{ translateY: (1 - a) * rise }] };
  });
  return (
    <Animated.View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={style}
    >
      {children}
    </Animated.View>
  );
}

// The large title (and a quieter line under it): it scrolls with the content and fades over
// `kind`'s range, a tab's shrinking from its lower left. Still on a screen that does not scroll.
// `children` stand for the title where a screen draws its own (Keşfet's line of the day over its
// question, 5.1); they fade the same way.
export type LargeTitleLook = {
  // In from the page's side.
  titleIn: number;
  // The line under the title: how far under it, and its colour.
  subTop?: number;
  subColor?: string;
};

export function LargeTitle({
  kind,
  title,
  sub,
  look,
  children,
}: {
  kind: TopBarKind;
  title?: string;
  sub?: string;
  // A board's own title (PageTop → `look`).
  look?: LargeTitleLook;
  children?: ReactNode;
}) {
  const scroll = useScreenScroll();
  const { title: range, scale: scaleTo } = TOP_BAR[kind];
  const [from, to] = range;
  const style = useAnimatedStyle(() => {
    if (!scroll) return { opacity: 1, transform: [{ scale: 1 }] };
    const f = fadeAt(scroll.y.get(), from, to, scaleTo);
    return { opacity: f.opacity, transform: [{ scale: f.scale }] };
  });
  if (look && !children) {
    return (
      <Animated.View
        style={[{ transformOrigin: 'left bottom', paddingHorizontal: look.titleIn }, style]}
      >
        <T v="pageTitle" ink accessibilityRole="header">
          {title}
        </T>
        {sub ? (
          <View style={{ marginTop: look.subTop }}>
            <T v="pageSub" color={look.subColor}>
              {sub}
            </T>
          </View>
        ) : null}
      </Animated.View>
    );
  }
  return (
    <Animated.View style={[{ transformOrigin: 'left bottom' }, style]}>
      {children ?? (
        <Text variant="largeTitle" accessibilityRole="header">
          {title}
        </Text>
      )}
      {sub ? <Text variant="fine">{sub}</Text> : null}
    </Animated.View>
  );
}
