import { memo, type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import type Reanimated from 'react-native-reanimated';
import type { AnimatedRef } from 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Portal } from 'react-native-teleport';

import { InSheet, T, useKit } from '@/aura/kit';
import { Peek, type PeekKind } from '@/aura/Peek';
import { AppIcon } from '@/components/AppIcon';
import type { IconName } from '@/components/Button';
import { InSheetLoops, useSheetsOpen } from '@/components/Loader';
import { Quiet } from '@/components/Quiet';
import { SheetCard, type SheetLook } from '@/components/SheetCard';
import { SheetScrim } from '@/components/SheetScrim';
import { tr } from '@/i18n/tr';
import { ACTIVITIES } from '@/theme/activities';
import { KIT, type KitTextVariant } from '@/theme/auraKit';
import { runSheetSlide } from '@/lib/sheetSlide';
import { useLeaveKeyboard } from '@/lib/modalKeyboard';
import { useOverlaySlot } from '@/lib/useOverlaySlot';
import { useTheme } from '@/theme/ThemeProvider';
import { ICON } from '@/theme/tokens';

import { OVERLAY_HOST, OVERLAY_PORTAL } from './OverlayWindow';
import { NATIVE_SHEET, NativeSheet } from './NativeSheet';
import { useSheetMotion } from './useSheetMotion';

// A closing slide that never reports its end: off the screen this long after it should have ended.
const SLIDE_FALLBACK_MS = 250;
// A Modal window whose `onShow` never comes: the opening starts this long after the render.
const WINDOW_FALLBACK_MS = 300;
// What stands over the card's top edge leaves the screen with it (the buddies, Peek).
const LEAVE_OVER = 96;
const ICON_DISC = 56;
const SUBTITLE_GAP = 4;
// The title's line with a picture (`titleArt`): only the game's sheet has one (tuval Sohbet).
const ART = ACTIVITIES.sheet;

export type SheetProps = {
  visible: boolean;
  // Without it the sheet can only be left through its own buttons (the join request).
  onClose?: () => void;
  // Unset: the content starts under the handle (a person's card opens with their face).
  title?: string;
  // Beside the title, small (skall tuvali, MasaKisiler: "Masadakiler 6 kişi").
  titleNote?: string;
  // Under the title, 4 apart (U24, Masadakiler: "12 kişi · …").
  subtitle?: string;
  icon?: IconName;
  // Aura v71 (SikayetEt): a 24 icon in the title's line, 10 before it, no disc.
  titleIcon?: IconName;
  // A picture in the title's line before it, the title and the subtitle beside it (iskelet.md →
  // 5.3: a game's picture over its record).
  titleArt?: ReactNode;
  // A round button before the title, 12 before it (yeni arayüz tuvali, MasaKurGorsel: the back
  // button of a page inside the sheet); the title's type and line stay.
  lead?: ReactNode;
  // Centered text for a single decision (the join request); menus stay left-aligned.
  centered?: boolean;
  // Buddies looking over the sheet's top edge (docs/design/aura → CheckIn, Bildirimler).
  peek?: PeekKind;
  // The title larger (Masa kur: 24).
  titleLarge?: boolean;
  // The sheet reaches this far from the screen's top whatever its content (Masa kur: 96), which
  // then fills it; a `flexGrow` spacer in it keeps the last button at its foot.
  top?: number;
  // Buttons and notes that stay at the sheet's foot under the scrolling content (Masa kur, aura v47):
  // what scrolls fades out into them only while it does not fit.
  footer?: ReactNode;
  // The content's scroll, for a sheet that moves it itself (Kapsülünü süsle's pack chips).
  scrollRef?: AnimatedRef<Reanimated.ScrollView>;
  // A board's own sheet (SheetCard → look; tuval Dm's block).
  look?: SheetLook;
  // The title's type where a board gives one (tuval Mekan's invite: 22/800).
  titleType?: KitTextVariant;
  // Once it has left the screen: a screen that mounts its sheet only while it is open takes it
  // down here, after its leaving (Masa kur, Lobiye aç).
  onGone?: () => void;
  children: ReactNode;
};

// While the sheet leaves it keeps what it last showed: the screen that closes it often clears the
// state its title and content are read from in the same render, and the sheet slid away empty, or
// as another sheet (docs/denetim/pano-fark-2026-11.md → PF-57: a block confirmation left as
// "Arkadaşlıktan çıkar").
const Held = memo(
  function Held({ children }: { frozen: boolean; children: ReactNode }) {
    return children;
  },
  (_before, next) => next.frozen,
);

// The sheet's title block under its handle: the icon disc, the picture or the round button before
// the title, the note beside it and the line under it.
function SheetHead({
  title,
  titleNote,
  subtitle,
  icon,
  titleIcon,
  titleArt,
  lead,
  centered,
  titleLarge,
  titleType,
}: Pick<
  SheetProps,
  | 'title'
  | 'titleNote'
  | 'subtitle'
  | 'icon'
  | 'titleIcon'
  | 'titleArt'
  | 'lead'
  | 'centered'
  | 'titleLarge'
  | 'titleType'
>) {
  const { colors, shape } = useTheme();
  const { c: kit } = useKit();
  return (
    <View className={`gap-3 ${centered ? 'items-center' : ''}`}>
      {icon ? (
        <View
          className="mt-2 items-center justify-center"
          style={{
            width: ICON_DISC,
            height: ICON_DISC,
            borderRadius: shape.radius.pill,
            backgroundColor: colors.surface2,
          }}
        >
          <AppIcon name={icon} size={ICON.lg} color={colors.accent} />
        </View>
      ) : null}
      {title ? (
        <View
          style={
            titleArt
              ? { flexDirection: 'row', alignItems: 'center', gap: ART.artGap }
              : lead
                ? { flexDirection: 'row', alignItems: 'center', gap: KIT.size.rowGap }
                : { alignSelf: 'stretch' }
          }
        >
          {titleArt ?? lead}
          {/* With a picture (tuval Sohbet, the game's sheet): the title 22/800, its line 13/600,
                3 apart. */}
          <View
            style={{
              gap: titleArt ? ART.titleGap : SUBTITLE_GAP,
              alignSelf: 'stretch',
              flex: titleArt || lead ? 1 : undefined,
              justifyContent: 'center',
            }}
          >
            <View className="flex-row items-center" style={{ gap: KIT.size.titleIconGap }}>
              {titleIcon ? (
                <AppIcon name={titleIcon} size={KIT.size.titleIcon} color={colors.accent} />
              ) : null}
              <View className="flex-1">
                <T
                  v={
                    titleType ??
                    (titleArt ? 'sheetGame' : titleLarge ? 'sheetTitleLg' : 'sheetTitle')
                  }
                  center={centered}
                  accessibilityRole="header"
                >
                  {title}
                  {titleNote ? <T v="fine">{`  ${titleNote}`}</T> : null}
                </T>
              </View>
            </View>
            {subtitle ? (
              <T
                v={titleArt ? 'exploreCount' : 'fine'}
                color={titleArt ? kit.muted : undefined}
                center={centered}
              >
                {subtitle}
              </T>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

// A bottom sheet over a scrim (iskelet.md → 3.5): menus, confirmations and the join request.
// Always a trust surface (`Quiet`): hairlines, one clear action. Its handle and title stay put; no close
// button (the owner's call, 18 Kasım), no "Tamam" or "Kapat" of its own. It opens on springs.sheet
// from 80 below and faded to 0.3 (useSheetMotion), the scrim fading in; it leaves down off the
// screen; with reduce motion it appears and goes at once. A tap outside, Android's back button and a
// pull down close it. Its card is the flat surface over a flat scrim (yeni
// arayüz tuvali: SikayetEt, Masadakiler).
function JsSheet({
  visible,
  onClose,
  title,
  titleNote,
  subtitle,
  icon,
  titleIcon,
  titleArt,
  lead,
  centered,
  peek,
  titleLarge,
  top,
  footer,
  scrollRef,
  look,
  titleType,
  onGone,
  children,
}: SheetProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [travel, setTravel] = useState(0);
  const motion = useSheetMotion(travel);
  const [mounted, setMounted] = useState(visible);
  // The Modal is a window of its own, made as the sheet opens; its first frame comes well after the
  // render (~170 ms measured on the emulator, 5 Aralık). The opening waits for it (`onShow`): started
  // at once, most of the spring ran before anything was drawn and the sheet appeared already half
  // open. Telegram Android's sheet, a dialog window too, also starts its opening once it is shown.
  const [modalShown, setWindowShown] = useState(false);
  const windowShown = OVERLAY_PORTAL ? mounted : modalShown;
  useLeaveKeyboard(visible);
  // While the sheet is on the screen the screen behind holds its loops (Loader.tsx → useLoopActive).
  useEffect(() => {
    if (!mounted) return undefined;
    useSheetsOpen.setState((s) => ({ count: s.count + 1 }));
    return () => useSheetsOpen.setState((s) => ({ count: Math.max(0, s.count - 1) }));
  }, [mounted]);
  if (visible && !mounted) setMounted(true);
  // One open at a time (lib/overlayStore.ts): another opening, or closeAllSheets, closes it as a
  // tap outside does.
  useOverlaySlot('sheet', visible, onClose);

  // The latest `onGone`, read when the sheet has left: a new one each render must not start the
  // slide again.
  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  }, [onGone]);
  const { show, hide, reset, leaveMs, reduce } = motion;
  useEffect(() => {
    if (!mounted) return undefined;
    if (visible && !windowShown) {
      // A window that never reports itself shown still opens, a little late.
      const timer = setTimeout(() => setWindowShown(true), WINDOW_FALLBACK_MS);
      return () => clearTimeout(timer);
    }
    // Closing, it leaves the screen even when the slide was cut short (sheetSlide.ts).
    return runSheetSlide(
      visible ? show(reduce) : hide(reduce),
      !visible,
      // Only off the screen here: putting the motion back to its start while the sheet is still
      // drawn showed it once more at the opening's first frame, faded, a moment after it had left
      // (docs/denetim/pano-fark-2026-11.md → PF-25).
      () => {
        setMounted(false);
        gone.current?.();
      },
      leaveMs + SLIDE_FALLBACK_MS,
    );
  }, [visible, mounted, windowShown, reduce, show, hide, leaveMs]);
  // Gone: the next opening starts from below again, in a new window.
  if (!mounted && modalShown) setWindowShown(false);
  useEffect(() => {
    if (!mounted) reset();
  }, [mounted, reset]);
  // In the root's window Android's back comes to the app, not to a Modal.
  useEffect(() => {
    if (!OVERLAY_PORTAL || !visible) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose?.();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  const head =
    title || icon ? (
      <SheetHead
        title={title}
        titleNote={titleNote}
        subtitle={subtitle}
        icon={icon}
        titleIcon={titleIcon}
        titleArt={titleArt}
        lead={lead}
        centered={centered}
        titleLarge={titleLarge}
        titleType={titleType}
      />
    ) : undefined;

  const body = (
    <>
      <SheetScrim opacity={motion.scrim} />
      <Pressable
        accessibilityRole={onClose ? 'button' : undefined}
        accessibilityLabel={onClose ? tr.common.close : undefined}
        disabled={!onClose}
        onPress={onClose}
        className="absolute inset-0"
      />
      <Animated.View
        accessibilityViewIsModal
        onLayout={(e) => setTravel(Math.ceil(e.nativeEvent.layout.height) + LEAVE_OVER)}
        // iskelet.md → 3.5, down to the screen's foot as Telegram Android's sheets (the owner's
        // call, 30 Ekim). Pulled down, it closes like a tap outside (SheetCard).
        style={{
          ...(top !== undefined ? { height: height - top } : { maxHeight: '90%' }),
          opacity: motion.opacity,
          transform: [{ translateY: motion.translateY }],
        }}
      >
        <Held frozen={!visible}>
          <SheetCard
            onClose={onClose}
            bottomInset={insets.bottom}
            above={peek ? <Peek kind={peek} /> : null}
            head={
              head ? (
                <InSheet>
                  <Quiet value>{head}</Quiet>
                </InSheet>
              ) : undefined
            }
            fill={top !== undefined}
            scrollRef={scrollRef}
            look={look}
            footer={
              footer ? (
                <InSheet>
                  <Quiet value>{footer}</Quiet>
                </InSheet>
              ) : undefined
            }
          >
            <InSheet>
              <Quiet value>
                <View
                  style={{
                    gap: KIT.size.rowGap,
                    flexGrow: top !== undefined ? 1 : undefined,
                  }}
                >
                  {children}
                </View>
              </Quiet>
            </InSheet>
          </SheetCard>
        </Held>
      </Animated.View>
    </>
  );
  if (OVERLAY_PORTAL) {
    if (!mounted) return null;
    return (
      <Portal hostName={OVERLAY_HOST}>
        <InSheetLoops.Provider value>
          <View style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end' }]}>{body}</View>
        </InSheetLoops.Provider>
      </Portal>
    );
  }
  return (
    <Modal
      transparent
      animationType="none"
      visible={mounted}
      onShow={() => setWindowShown(true)}
      onRequestClose={onClose ?? (() => undefined)}
    >
      {/* A Modal is a window of its own: the sheet's pull needs its own gesture root there. */}
      <InSheetLoops.Provider value>
        <GestureHandlerRootView style={{ flex: 1, justifyContent: 'flex-end' }}>
          {body}
        </GestureHandlerRootView>
      </InSheetLoops.Provider>
    </Modal>
  );
}

export function Sheet(props: SheetProps) {
  // On Android the system's own bottom sheet (NativeSheet.tsx); the buddies over the edge and a
  // scroll the screen moves itself stay with the app's own.
  if (!NATIVE_SHEET || props.peek || props.scrollRef) return <JsSheet {...props} />;
  const { visible, onClose, footer, children, title, icon, top, look, onGone } = props;
  return (
    <NativeSheet
      visible={visible}
      onClose={onClose}
      footer={footer}
      top={top}
      look={look}
      onGone={onGone}
      head={title || icon ? <SheetHead {...props} /> : undefined}
    >
      {children}
    </NativeSheet>
  );
}
