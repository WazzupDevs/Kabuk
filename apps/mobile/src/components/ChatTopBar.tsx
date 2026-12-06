import type { ReactNode } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { Glass, Round, T } from '@/aura/kit';
import { CoverRound } from '@/motion/TopBar';
import { FxMoves } from '@/components/FxSvg';
import { tr } from '@/i18n/tr';
import { isNarrow } from '@/lib/narrow';
import { KIT } from '@/theme/auraKit';
import { CHAT_LOOK } from '@/theme/chatLook';
import { DM } from '@/theme/dm';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACING } from '@/theme/tokens';

type Props = {
  title: string;
  // At most this many lines; a longer title shrinks to fit rather than ending in "…" (a room's
  // name at 320 dp). Unset: it wraps freely.
  titleLines?: number;
  subtitle?: string;
  // An avatar (or two) before the name.
  leading?: ReactNode;
  onBack?: () => void;
  // Tapping the avatar and the name: the other side's profile, where there is one.
  onPressTitle?: () => void;
  titleAccessibilityLabel?: string;
  // The last writers' faces: the first thing to go when the bar is narrow (320 dp, the largest text).
  stack?: ReactNode;
  // Small faces on a second line under the title (the venue chat's last
  // writers, the owner's call, 8 Kasım): the title keeps its full size. Gone when narrow, as `stack`.
  under?: ReactNode;
  // Who the viewer writes as (IdentityToggle), just left of the actions.
  toggle?: ReactNode;
  // Bare icon buttons at the capsule's right end (⋯).
  actions?: ReactNode;
  // The group chats' menu (yeni arayüz tuvali, MekanSohbet, MasaSohbet, SemtSohbet `.round.soft`): a
  // round of its own outside the capsule, at the bar's right end.
  more?: ReactNode;
  // The DM's own bar (yeni arayüz tuvali, DmSohbet; theme/dm.ts): 16 from the sides, the soft back
  // round 44, the capsule 52, the face (40) 6 in and 10 from the name (16/600) over its line (12/16),
  // the menu's 44 round 2 from the capsule's right.
  dm?: boolean;
};

// The top of every chat (the owner's call, 8 Kasım; Telegram Android's chat top): the back button a
// frosted round of its own, then one frosted capsule: the avatar and the name on
// the left, the writers' faces, the identity toggle and the menu on the right. Narrow, the faces go
// first and then the name shrinks; the back, the toggle and the menu never move. No capsule in the
// bar moves (its accessories drawn still, the owner's call, 8 Kasım).
export function ChatTopBar({
  title,
  titleLines,
  subtitle,
  leading,
  onBack,
  onPressTitle,
  titleAccessibilityLabel,
  stack,
  under,
  toggle,
  actions,
  more,
  dm = false,
}: Props) {
  const { width, fontScale } = useWindowDimensions();
  const narrow = isNarrow(width, fontScale);
  const faces = narrow ? null : (stack ?? null);
  const below = narrow ? null : (under ?? null);
  const who = (
    <>
      {leading}
      <View style={{ flex: 1 }}>
        {/* Wraps rather than ending in "…" (CLAUDE.md → Ekran davranışı): "12 Ekim'den beri
            arkadaşsınız". */}
        <View className="flex-row items-center" style={{ gap: SPACING[1.5] }}>
          <T
            // U25, U26, U28: the name h3 in every bar; the DM's 16.5/800 (tuval Dm).
            v={dm ? 'dmName' : 'h3'}
            accessibilityRole="header"
            lines={titleLines}
            fit={titleLines !== undefined}
            style={{ flexShrink: 1 }}
          >
            {title}
          </T>
        </View>
        {below && !subtitle ? (
          <View className="flex-row items-center" style={{ gap: SPACING[1.5] }}>
            {below}
          </View>
        ) : null}
        {subtitle ? (
          <View className="flex-row items-center" style={{ gap: SPACING[1.5] }}>
            <T v={dm ? 'dmSub' : 'fine'} style={{ flexShrink: 1 }}>
              {subtitle}
            </T>
          </View>
        ) : null}
      </View>
    </>
  );
  // The DM's capsule (yeni arayüz tuvali, DmSohbet `.who`): 52 high.
  const pill = dm ? DM.bar.pill : PILL;
  const disc = KIT.coverDisc[useTheme().scheme];
  // The avatar and the name sit straight in the capsule's row: a two-line name grows the capsule,
  // never spills out of it.
  const whoStyle = {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    minHeight: pill,
    paddingVertical: dm ? 0 : PILL_INSET,
    gap: dm ? DM.bar.nameGap : SPACING[2.5],
  };
  const right = faces !== null || !!toggle || !!actions || !!more;
  return (
    <FxMoves on={false}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: dm ? DM.bar.gap : SPACING[2],
          paddingHorizontal: dm ? DM.bar.side : KIT.size.side,
          // DmSohbet `.top`: 52 from the board's top, 5 under its 47 status bar.
          paddingTop: dm ? DM.bar.top : SPACING[1.5],
          paddingBottom: SPACING[1.5],
        }}
      >
        {onBack ? (
          // Over the chat's wallpaper (not a flat ground): the see-through disc behind the round
          // (the owner's ask, 6 Aralık). The DM's 44 (`.round.soft`), the group chats' 48.
          <CoverRound side={dm ? KIT.size.round : ROUND}>
            <Round
              glassy
              side={dm ? KIT.size.round : ROUND}
              icon="back"
              label={tr.common.back}
              onPress={onBack}
              testID="chat-back"
            />
          </CoverRound>
        ) : null}
        {/* As see-through as the back button beside it, over the wallpaper (6 Aralık). */}
        <Glass
          face={{ fill: disc.fill, edge: disc.edge, inset: '', shadow: '' }}
          radius={pill / 2}
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            minHeight: pill,
            paddingLeft: leading
              ? dm
                ? DM.bar.faceIn
                : PILL_INSET
              : dm
                ? // The group chats' capsule (`.who` override): the words 14 in with the toggle, 18
                  // without.
                  toggle
                  ? CHAT_LOOK.bar.titleIn
                  : CHAT_LOOK.bar.plainIn
                : SPACING[4],
            // The DM's menu (its 44 round) 2 from the capsule's right; the toggle 4.
            paddingRight: right
              ? dm
                ? toggle && !more
                  ? CHAT_LOOK.bar.toggleIn
                  : DM.bar.moreIn
                : 0
              : dm && !leading
                ? CHAT_LOOK.bar.plainIn
                : PILL_PAD_RIGHT,
            gap: dm ? (toggle ? CHAT_LOOK.bar.gap : 0) : SPACING[1],
          }}
        >
          {onPressTitle ? (
            <Pressable
              testID="chat-title"
              accessibilityRole="button"
              accessibilityLabel={titleAccessibilityLabel}
              onPress={onPressTitle}
              style={whoStyle}
            >
              {who}
            </Pressable>
          ) : (
            <View style={whoStyle}>{who}</View>
          )}
          {faces}
          {toggle}
          {actions}
          {/* The menu inside the capsule in every chat (the owner's call, 19 Kasım). */}
          {more}
        </Glass>
      </View>
    </FxMoves>
  );
}

// The capsule (44: the kit's 36 face 4 in) and the round back button beside it (44), docs/design/
// aura → Dm.
export const SPLIT_PILL = KIT.size.dmPill;
const PILL = SPLIT_PILL;
const ROUND = KIT.size.roundLg;
// The avatar in it 36 (`member`), 4 in.
const PILL_INSET = (PILL - KIT.size.av.member) / 2;
const PILL_PAD_RIGHT = 14;
