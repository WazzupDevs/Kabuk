import { useEffect, useEffectEvent } from 'react';
import { AccessibilityInfo, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Btn, InSheet, T, useKit } from '@/aura/kit';
import { CapIcon } from '@/aura/CapIcon';
import { tr } from '@/i18n/tr';
import type { ConfirmOptions } from '@/lib/overlayStore';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { type Bezier, MOTION } from '@/theme/aura';
import { KIT, KIT_TYPE } from '@/theme/auraKit';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACING } from '@/theme/tokens';

import { DialogScene, hasDialogScene } from './DialogScene';

const curve = (b: Bezier) => Easing.bezier(b[0], b[1], b[2], b[3]);
const L = KIT.layer.size;

const ARRIVE = curve(MOTION.curves.arrive);
const LEAVE = curve(MOTION.curves.leave);

type Props = {
  options: ConfirmOptions;
  visible: boolean;
  // One of its ways runs: that button waits, nothing else closes the dialog.
  running: 'confirm' | 'other' | null;
  onConfirm: () => void;
  onOther: () => void;
  onCancel: () => void;
  // Off the screen after its leave (OverlayHost unmounts its window).
  onHidden: () => void;
  // Its window is on the screen (OverlayHost → the Modal's onShow): the arrival waits for it, or it
  // ran mostly before the window's first frame (Sheet.tsx → windowShown).
  ready?: boolean;
};

// The centred confirmation (yeni arayüz tuvali, Ortak kurallar C1; AyarlarCikis, MesajlarSohbetSil,
// EngelleOnay): over a flat scrim (C2, no blur), a card 28 in from either side, the optional icon
// disc, the title, one sentence, what the caller puts under it, the action, a third way if any
// (SusleCikis: 8 under the action) and the way out without a fill; a little over the middle (the
// boards' `.dlg` top, KIT.layer.size.dialogAbove). A failed try's error is the host's top notice
// (Ortak kurallar C4), not written here. Hareket tablosu A2: it arrives on MOTION.dissolve (the
// scrim and the card fade in, the card from 0.97 and 12 below, 240 on the arriving curve) and
// leaves in 150 on the leaving curve (faded, back to 0.97); with reduce motion at once. When it does not fit (320 dp, the largest text) the
// card scrolls inside itself; nothing is cut.
export function Dialog({
  options,
  visible,
  running,
  onConfirm,
  onOther,
  onCancel,
  onHidden,
  ready = true,
}: Props) {
  const { scheme, colors } = useTheme();
  const { c: kit } = useKit();
  const look = KIT.layer[scheme];
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const d = MOTION.dissolve;
  const shown = useSharedValue(0);
  const rise = useSharedValue<number>(d.rise);
  const gone = useEffectEvent(() => onHidden());

  useEffect(() => {
    if (visible) {
      if (!ready) return;
      if (reduce) {
        shown.value = 1;
        rise.value = 0;
      } else {
        rise.value = d.rise;
        shown.value = withTiming(1, { duration: d.inMs, easing: ARRIVE });
        rise.value = withTiming(0, { duration: d.inMs, easing: ARRIVE });
      }
      return;
    }
    if (reduce) {
      shown.value = 0;
      gone();
      return;
    }
    shown.value = withTiming(0, { duration: d.outMs, easing: LEAVE }, (finished) => {
      if (finished) runOnJS(gone)();
    });
  }, [visible, ready, reduce, shown, rise, d]);

  const title = options.title;
  // The screen reader says what it asks as it opens.
  useEffect(() => {
    if (visible) AccessibilityInfo.announceForAccessibility(title);
  }, [visible, title]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: shown.value }));
  const cardStyle = useAnimatedStyle(() => ({
    opacity: shown.value,
    transform: [
      { translateY: rise.value },
      { scale: d.fromScale + (1 - d.fromScale) * shown.value },
    ],
  }));

  const danger = options.tone === 'danger';
  const pending = running !== null;
  const other = options.other;
  const testID = options.testID;
  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + L.dialogInset,
          paddingBottom: insets.bottom + L.dialogInset,
          paddingHorizontal: L.dialogInset,
        },
      ]}
    >
      <Reanimated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          // Opened from a long-press menu, the menu's lighter scrim (Ortak kurallar C2; its still
          // copy's blur stays off, docs/decisions/cam-kapali.md).
          { backgroundColor: options.scrim === 'hold' ? look.holdScrim : look.scrim },
          scrimStyle,
        ]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr.common.close}
        disabled={pending}
        onPress={onCancel}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={{ flexGrow: L.dialogAbove }} />
      <Reanimated.View
        accessibilityViewIsModal
        style={[
          styles.card,
          {
            backgroundColor: look.dialog,
            borderRadius: L.dialogRadius,
            boxShadow: look.dialogShadow,
          },
          cardStyle,
        ]}
      >
        <ScrollView
          bounces={false}
          overScrollMode="never"
          showsVerticalScrollIndicator={false}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingTop: L.dialogPadTop,
            paddingHorizontal: L.dialogPadX,
            paddingBottom: L.dialogPadBottom,
            alignItems: 'center',
          }}
        >
          {options.face ? (
            <View style={{ marginBottom: L.dialogTitleGap }}>{options.face}</View>
          ) : options.icon && hasDialogScene(options.icon) ? (
            // A scene in the disc's place (the owner's pick, 1 Aralık; tuval OrtHepsi 5A).
            <View style={{ marginBottom: SPACING[2] }}>
              <DialogScene icon={options.icon} />
            </View>
          ) : options.icon ? (
            <View
              style={[
                styles.disc,
                {
                  backgroundColor: danger
                    ? options.settings
                      ? look.dialogDanger
                      : look.dialogDisc
                    : colors.surface2,
                },
                { marginBottom: L.dialogTitleGap },
              ]}
            >
              <CapIcon
                name={options.icon}
                size={options.settings ? L.dialogDiscIconSm : L.dialogDiscIcon}
                color={danger ? look.dialogIcon : colors.accent}
                // MesajlarSohbetSil `.ei`: the red's body at 35 % (--ci-b); the settings' disc and
                // the accent's draw one tone.
                second={danger && !options.settings ? look.holdDangerBody : undefined}
                soft={danger && !options.settings ? look.holdDangerSoft : 1}
              />
            </View>
          ) : null}
          <T
            v="title"
            center
            color={kit.ink}
            style={options.settings ? KIT_TYPE.dialogTitle : KIT_TYPE.pageBarTitle}
            accessibilityRole="header"
          >
            {title}
          </T>
          {options.note ? (
            <T v="body" center style={[KIT_TYPE.dialogText, { marginTop: L.dialogTextTop }]}>
              {options.note}
            </T>
          ) : null}
          {options.children ? (
            <View style={{ alignSelf: 'stretch', marginTop: L.dialogTextBottom }}>
              <InSheet>{options.children}</InSheet>
            </View>
          ) : null}
          <View
            style={{ alignSelf: 'stretch', marginTop: L.dialogTextBottom, gap: L.dialogButtonGap }}
          >
            <Btn
              block
              variant={danger ? 'danger' : 'primary'}
              icon={options.confirmIcon}
              look={BUTTON_LOOK}
              testID={testID}
              label={options.confirmLabel}
              onPress={onConfirm}
              loading={running === 'confirm'}
              disabled={options.confirmDisabled}
            />
            {other ? (
              <Btn
                block
                variant={other.tone === 'danger' ? 'danger' : 'glassy'}
                look={BUTTON_LOOK}
                testID={other.testID}
                label={other.label}
                onPress={onOther}
                loading={running === 'other'}
              />
            ) : null}
            {options.cancelLabel ? (
              // `.dlg .btn.ghost`: no fill, no line, no shadow, the text's colour.
              <Btn
                block
                variant="ghost"
                testID={testID ? `${testID}-cancel` : undefined}
                label={options.cancelLabel}
                onPress={onCancel}
              />
            ) : null}
          </View>
          {options.footnote ? (
            <T v="fine" center style={{ marginTop: L.dialogTextTop + SPACING[1] }}>
              {options.footnote}
            </T>
          ) : null}
        </ScrollView>
      </Reanimated.View>
      <View pointerEvents="none" style={{ flexGrow: 1 - L.dialogAbove }} />
    </View>
  );
}

// The icon in its buttons 24 (`.dlg .btn .ci`).
const BUTTON_LOOK = { icon: L.dialogButtonIcon };

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { maxHeight: '100%', flexShrink: 1 },
  disc: {
    width: L.dialogDisc,
    height: L.dialogDisc,
    borderRadius: L.dialogDisc / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
