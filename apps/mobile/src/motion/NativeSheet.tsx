import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { memo, type ReactNode, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { InSheet, useKit } from '@/aura/kit';
import { InSheetLoops, useSheetsOpen } from '@/components/Loader';
import { Quiet } from '@/components/Quiet';
import { useLeaveKeyboard } from '@/lib/modalKeyboard';
import { useOverlaySlot } from '@/lib/useOverlaySlot';
import { KIT } from '@/theme/auraKit';

// Deneme (8 Aralık, the owner's call): the sheets that ask for it (`Sheet native`) open in the
// system's own bottom sheet on Android (Material's BottomSheetBehavior through
// @lodev09/react-native-true-sheet): its opening, closing, pull, scrim and back button are the
// platform's. Off: every sheet is the app's own (Sheet.tsx).
export const NATIVE_SHEET = Platform.OS === 'android';

// As Sheet.tsx → Held: while the sheet leaves it keeps what it last showed.
const Held = memo(
  function Held({ children }: { frozen: boolean; children: ReactNode }) {
    return children;
  },
  (_before, next) => next.frozen,
);

// 'rgba(r, g, b, a)' → the colour and its opacity, as the native scrim takes them apart.
function scrimParts(rgba: string): { color: string; opacity: number } {
  const m = /rgba?\(([^)]+)\)/.exec(rgba);
  const parts = m?.[1]?.split(',').map((v) => Number(v.trim())) ?? [];
  const [r = 0, g = 0, b = 0, a = 1] = parts;
  return { color: `rgb(${r}, ${g}, ${b})`, opacity: a };
}

type Props = {
  visible: boolean;
  onClose?: () => void;
  head?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
};

// The card is drawn by the app inside a clear native sheet, so it keeps its look: 8 from the
// screen's sides and foot, 28 round, the handle and the title put, the content scrolling under them.
export function NativeSheet({ visible, onClose, head, footer, children }: Props) {
  const k = useKit();
  const insets = useSafeAreaInsets();
  const sheet = useRef<TrueSheet>(null);
  const scroller = useRef<ScrollView>(null);
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  useLeaveKeyboard(visible);
  useOverlaySlot('sheet', visible, onClose);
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
  const scrim = scrimParts(layer.scrim);
  const padX = KIT.size.sheetPadX;
  const foot = Math.max(KIT.size.sheetPadBottom + insets.bottom, KIT.size.sheetPadBottomMin);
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
        onClose?.();
        return true;
      }}
      onDidDismiss={() => {
        setMounted(false);
        // Pulled down or tapped outside: the screen hears it as a tap outside.
        if (visible) onClose?.();
      }}
    >
      <InSheetLoops.Provider value>
        <Held frozen={!visible}>
          <View
            style={{
              marginHorizontal: KIT.size.sheetInset,
              marginBottom: KIT.size.sheetInset,
              borderRadius: KIT.layer.size.sheetRadius,
              backgroundColor: layer.sheet,
              overflow: 'hidden',
              flexShrink: 1,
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
                    marginTop: KIT.size.sheetHeadGap,
                    paddingHorizontal: padX,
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
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              fadingEdgeLength={KIT.size.sheetFade}
              style={{ flexShrink: 1 }}
              contentContainerStyle={{
                paddingTop: head ? KIT.size.rowGap : KIT.size.sheetGap,
                paddingHorizontal: padX,
                paddingBottom: footer ? KIT.size.sheetGap + KIT.size.tagGap : foot,
              }}
            >
              <InSheet>
                <Quiet value>
                  <View style={{ gap: KIT.size.rowGap }}>{children}</View>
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
        </Held>
      </InSheetLoops.Provider>
    </TrueSheet>
  );
}
