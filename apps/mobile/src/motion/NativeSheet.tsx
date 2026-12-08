import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { memo, type ReactNode, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InSheet, useKit } from '@/aura/kit';
import { InSheetLoops, useSheetsOpen } from '@/components/Loader';
import { shadowParts } from '@/components/NativeShadow';
import { Quiet } from '@/components/Quiet';
import type { SheetLook } from '@/components/SheetCard';
import { useLabOff } from '@/lib/drawLab';
import { useLeaveKeyboard } from '@/lib/modalKeyboard';
import { useOverlaySlot } from '@/lib/useOverlaySlot';
import { KIT } from '@/theme/auraKit';
import { colorAndOpacity } from '@/theme/contrast';
import { gradientStyle } from '@/theme/gradient';

// The owner's call, 8 Aralık (tried on the phone with five sheets first): every sheet opens in the
// system's own bottom sheet on Android (Material's BottomSheetBehavior through
// @lodev09/react-native-true-sheet): its opening, closing, pull, scrim and back button are the
// platform's. Elsewhere, and a sheet with `peek` or its own `scrollRef`, is the app's own
// (Sheet.tsx).
export const NATIVE_SHEET = Platform.OS === 'android';

// As Sheet.tsx → Held: while the sheet leaves it keeps what it last showed.
const Held = memo(
  function Held({ children }: { frozen: boolean; children: ReactNode }) {
    return children;
  },
  (_before, next) => next.frozen,
);

type Props = {
  visible: boolean;
  onClose?: () => void;
  head?: ReactNode;
  footer?: ReactNode;
  // As Sheet's: this far from the screen's top whatever its content, which then fills it.
  top?: number;
  look?: SheetLook;
  // The buddies over the card's top edge (RouteSheet → peek).
  above?: ReactNode;
  // Between the content's blocks (RouteSheet with a footer: 16).
  gap?: number;
  // A route's sheet (RouteSheet): it holds its place in the one store while it is drawn, and
  // nothing opening over it closes it.
  route?: boolean;
  // Once it has left the screen, however it was closed.
  onGone?: () => void;
  testID?: string;
  children: ReactNode;
};

// The card is drawn by the app inside a clear native sheet, so it keeps its look: 8 from the
// screen's sides and foot, 28 round, the handle and the title put, the content scrolling under them.
export function NativeSheet({
  visible,
  onClose,
  head,
  footer,
  top,
  look,
  above,
  gap,
  route,
  onGone,
  testID,
  children,
}: Props) {
  const k = useKit();
  const { height } = useWindowDimensions();
  const shadowOff = useLabOff('golge');
  const insets = useSafeAreaInsets();
  const sheet = useRef<TrueSheet>(null);
  const scroller = useRef<ScrollView>(null);
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  useLeaveKeyboard(visible);
  useOverlaySlot('sheet', route ? true : visible, route ? undefined : onClose);
  useEffect(() => {
    if (!mounted) return undefined;
    useSheetsOpen.setState((s) => ({ count: s.count + 1 }));
    return () => useSheetsOpen.setState((s) => ({ count: Math.max(0, s.count - 1) }));
  }, [mounted]);
  // Closed by the screen: the native sheet leaves, then it is taken down (onDidDismiss).
  useEffect(() => {
    if (mounted && !visible) void sheet.current?.dismiss().catch(() => setMounted(false));
  }, [mounted, visible]);

  if (!mounted) return null;
  const layer = KIT.layer[k.scheme];
  const scrim = colorAndOpacity(layer.scrim);
  const padX = look?.padX ?? KIT.size.sheetPadX;
  const foot = Math.max(
    KIT.size.sheetPadBottom + insets.bottom,
    look?.padBottom ?? KIT.size.sheetPadBottomMin,
  );
  const radius = KIT.layer.size.sheetRadius;
  const shadow = shadowParts(shadowOff, layer.sheetShadow, undefined, radius);
  const fill = top !== undefined;
  const size = fill ? { height: height - top - KIT.size.sheetInset } : { flexShrink: 1 };
  return (
    <TrueSheet
      ref={sheet}
      detents={['auto']}
      initialDetentIndex={0}
      backgroundColor="transparent"
      elevation={0}
      cornerRadius={0}
      grabber={false}
      dimColor={scrim.color}
      dimOpacity={scrim.opacity}
      dismissible={!!onClose}
      draggable={!!onClose}
      dismissThreshold="short"
      insetAdjustment="never"
      scrollableRef={scroller}
      scrollableOptions={{ contentInsetAdjustment: 'never' }}
      onBackPress={() => {
        // Back leaves as a pull does: the sheet goes first, then the screen hears it
        // (onDidDismiss), so a screen that takes its sheet down at once still sees it leave.
        if (onClose) void sheet.current?.dismiss().catch(() => onClose());
        return true;
      }}
      onDidDismiss={() => {
        setMounted(false);
        // Pulled down or tapped outside: the screen hears it as a tap outside.
        if (visible) onClose?.();
        onGone?.();
      }}
    >
      <InSheetLoops.Provider value>
        <Held frozen={!visible}>
          {above ? <View style={{ marginHorizontal: KIT.size.sheetInset }}>{above}</View> : null}
          <View
            testID={testID}
            style={{
              ...size,
              marginHorizontal: KIT.size.sheetInset,
              marginBottom: KIT.size.sheetInset,
              borderRadius: radius,
              boxShadow: shadow.boxShadow,
            }}
          >
            {shadow.node}
            <View
              style={{
                ...(look
                  ? {
                      ...(look.ground ? gradientStyle(look.ground) : null),
                      backgroundColor: look.base,
                    }
                  : { backgroundColor: layer.sheet }),
                ...(fill ? { flex: 1 } : { flexShrink: 1 }),
                borderRadius: radius,
                overflow: 'hidden',
              }}
            >
              <View style={{ flexShrink: 0, paddingTop: KIT.size.sheetPadTop }}>
                <View
                  style={{
                    alignSelf: 'center',
                    width: KIT.size.grabW,
                    height: KIT.size.grabH,
                    borderRadius: KIT.size.grabH,
                    backgroundColor: layer.sheetGrab,
                  }}
                />
                {head ? (
                  <View
                    style={{
                      marginTop: look?.headTop ?? KIT.size.sheetHeadGap,
                      paddingLeft: padX + (look?.titleIn ?? 0),
                      paddingRight: padX,
                    }}
                  >
                    <InSheet>
                      <Quiet value>{head}</Quiet>
                    </InSheet>
                  </View>
                ) : null}
              </View>
              <ScrollView
                ref={scroller}
                bounces={false}
                overScrollMode="never"
                showsHorizontalScrollIndicator={false}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                fadingEdgeLength={KIT.size.sheetFade}
                style={fill ? { flex: 1 } : { flexShrink: 1 }}
                contentContainerStyle={{
                  flexGrow: fill ? 1 : undefined,
                  paddingTop: head ? (look?.bodyTop ?? KIT.size.rowGap) : KIT.size.sheetGap,
                  paddingHorizontal: padX,
                  paddingBottom: footer ? KIT.size.sheetGap + KIT.size.tagGap : foot,
                }}
              >
                <InSheet>
                  <Quiet value>
                    <View style={{ gap: gap ?? KIT.size.rowGap, flexGrow: fill ? 1 : undefined }}>
                      {children}
                    </View>
                  </Quiet>
                </InSheet>
              </ScrollView>
              {footer ? (
                <View style={{ flexShrink: 0, paddingHorizontal: padX, paddingBottom: foot }}>
                  <InSheet>
                    <Quiet value>{footer}</Quiet>
                  </InSheet>
                </View>
              ) : null}
            </View>
          </View>
        </Held>
      </InSheetLoops.Provider>
    </TrueSheet>
  );
}
