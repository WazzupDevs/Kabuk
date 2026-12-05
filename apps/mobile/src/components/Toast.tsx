import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, Text, View } from 'react-native';

import { T } from '@/aura/kit';
import { CachedSvg } from '@/components/CachedSvg';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { KIT, KIT_TYPE } from '@/theme/auraKit';
import { EASE_BACK, TOAST } from '@/theme/gameMotion';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACING } from '@/theme/tokens';
import { TOAST_PEEK, TOAST_PEEK_XML } from '@/theme/waits';

// A notice: a new `id` shows it again, even with the same words.
export type ToastMessage = {
  id: number | string;
  title: string;
  // The line under the title, at 70 %.
  sub?: string;
  // The button at the end ("Tekrar dene"). With a button the notice stays until the caller clears
  // `message` or the button is pressed; without one it goes after TOAST.showMs.
  action?: { label: string; onPress: () => void; testID?: string };
  // Something before the words (an icon, 22).
  lead?: ReactNode;
  // Stays without a button too, until the caller clears or replaces it (a request waiting for its
  // answer, MasaIstekBekliyor).
  stay?: boolean;
  // The buddy over its edge: surprised on a failure, smiling otherwise. A notice with a button is a
  // failure unless it says otherwise.
  tone?: 'error' | 'ok';
  // Words at the end, in fixed-width figures (a request's seconds left, "46 sn").
  trail?: string;
  // A line along its foot that shortens until `endsAt` (ms) out of `totalMs` (the owner's pick B
  // for a waiting request, 5 Aralık).
  countdown?: { endsAt: number; totalMs: number };
};

type Props = {
  message: ToastMessage | null;
  // Where it floats from the top of its parent.
  top?: number;
  // Or from its parent's foot (Mekan's request notice over the tab bar, MasaIstekBekliyor `.snk`):
  // it then comes up into place rather than down.
  bottom?: number;
  // A capsule in the middle, as wide as its one line (tuval MesajlarSilindi `.snk`: "Sohbet
  // silindi"); for a notice without a line under it, an icon or a button.
  pill?: boolean;
  testID?: string;
};

export const TOAST_TOP = SPACING[16] - SPACING[0.5];

// The top notice (yeni arayüz tuvali, 16 Kasım; ortak-temel-plan.md → A12, C4; the earlier game
// notice's motion): the ink with white words, turned over in the dark; 20 from the sides, 20
// round, title 14/600, a line under it, a 36 button at the end. It sits over the content and lets
// touches through except on its own button. Screen readers hear it once, announced. Its values
// are KIT.layer's.
export function Toast({ message, top = TOAST_TOP, bottom, pill, testID }: Props) {
  const { scheme } = useTheme();
  const reduce = useReduceMotion();
  const layer = KIT.layer[scheme];
  const size = KIT.layer.size;
  // The notice that was dismissed or timed out; a new id shows again.
  const [gone, setGone] = useState<ToastMessage['id'] | null>(null);
  const [progress] = useState(() => new Animated.Value(0));
  const shown = message && message.id !== gone ? message : null;
  // Only a new id starts it again: a screen re-renders every second and may pass a new object
  // with the same id.
  const id = message?.id;
  const said = useRef('');
  const stays = useRef(false);
  useEffect(() => {
    said.current = message ? [message.title, message.sub].filter(Boolean).join('. ') : '';
    stays.current = !!message?.action || !!message?.stay;
  }, [message]);

  useEffect(() => {
    if (id === undefined) return undefined;
    // Said once per notice: a live region on a view mounted just now is not always read.
    AccessibilityInfo.announceForAccessibility(said.current);
    progress.setValue(reduce ? 1 : 0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: reduce ? 0 : TOAST.inMs,
      easing: (u) => EASE_BACK(u),
      useNativeDriver: true,
    });
    anim.start();
    const hide = stays.current ? null : setTimeout(() => setGone(id), TOAST.showMs);
    return () => {
      anim.stop();
      if (hide) clearTimeout(hide);
    };
  }, [id, progress, reduce]);

  if (!shown) return null;
  const { action, lead } = shown;
  const tone = shown.tone ?? (action ? 'error' : 'ok');
  return (
    <Animated.View
      pointerEvents={action ? 'box-none' : 'none'}
      testID={testID}
      style={{
        position: 'absolute',
        ...(bottom === undefined ? { top } : { bottom }),
        left: size.toastSide,
        right: size.toastSide,
        alignItems: pill ? 'center' : undefined,
        opacity: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [0, 1],
          extrapolate: 'clamp',
        }),
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [bottom === undefined ? TOAST.fromY : -TOAST.fromY, 0],
            }),
          },
          {
            scale: progress.interpolate({ inputRange: [0, 1], outputRange: [TOAST.fromScale, 1] }),
          },
        ],
      }}
    >
      <View
        style={
          pill
            ? {
                flexDirection: 'row',
                alignItems: 'center',
                minHeight: size.toastPill,
                paddingHorizontal: size.toastPillPadX,
                borderRadius: size.toastPill / 2,
                backgroundColor: layer.toast,
                boxShadow: layer.toastShadow,
              }
            : {
                flexDirection: 'row',
                alignItems: 'center',
                gap: size.toastGap,
                paddingVertical: size.toastPad,
                paddingRight: size.toastPad,
                paddingLeft: size.toastPadLeft,
                borderRadius: size.toastRadius,
                backgroundColor: layer.toast,
                boxShadow: layer.toastShadow,
              }
        }
      >
        <PeekBuddy
          key={shown.id}
          tone={tone}
          right={pill ? TOAST_PEEK.pillRight : TOAST_PEEK.right}
        />
        {lead}
        <View style={pill ? { flexShrink: 1 } : { flex: 1 }}>
          <T v={pill ? 'toastPill' : 'toastTitle'} color={layer.onToast}>
            {shown.title}
          </T>
          {shown.sub ? (
            <T v="toastSub" color={layer.onToast} style={{ opacity: size.toastSubOpacity }}>
              {shown.sub}
            </T>
          ) : null}
        </View>
        {shown.trail ? (
          <T v="toastTitle" color={layer.onToast} style={{ fontVariant: ['tabular-nums'] }}>
            {shown.trail}
          </T>
        ) : null}
        {shown.countdown ? (
          <TimeLine
            key={shown.id}
            endsAt={shown.countdown.endsAt}
            totalMs={shown.countdown.totalMs}
            color={layer.toastBar}
            radius={size.toastRadius}
          />
        ) : null}
        {action ? (
          <Pressable
            testID={action.testID}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            onPress={() => {
              setGone(shown.id);
              action.onPress();
            }}
            style={{
              height: size.toastButton,
              paddingHorizontal: size.toastButtonPadX,
              borderRadius: size.toastButton / 2,
              backgroundColor: layer.toastButton,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.5}
              maxFontSizeMultiplier={1.3}
              style={[KIT_TYPE.toastBtn, { color: layer.onToast }]}
            >
              {action.label}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

// The time left as a line along the notice's foot, shortening from the right on the native driver
// (one timing for the whole wait, not a step a second). Clipped to the notice's rounded corners.
function TimeLine({
  endsAt,
  totalMs,
  color,
  radius,
}: {
  endsAt: number;
  totalMs: number;
  color: string;
  radius: number;
}) {
  const [left] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const remaining = Math.max(0, endsAt - Date.now());
    left.setValue(totalMs > 0 ? Math.min(1, remaining / totalMs) : 0);
    const anim = Animated.timing(left, {
      toValue: 0,
      duration: remaining,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [left, endsAt, totalMs]);
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        borderRadius: radius,
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: KIT.layer.size.toastBar,
          backgroundColor: color,
          transformOrigin: 'left',
          transform: [{ scaleX: left }],
        }}
      />
    </View>
  );
}

// A buddy putting its head over the notice's top edge, its hands on it (the owner's pick, 1 Aralık;
// tuval OrtHepsi 4C, "Kenardan kanki"): it rises from behind the edge once the notice is in. Clipped
// at the edge, so it never lies over the words; on the native driver, in place with reduce motion.
function PeekBuddy({ tone, right }: { tone: 'error' | 'ok'; right: number }) {
  const reduce = useReduceMotion();
  const P = TOAST_PEEK;
  const [rise] = useState(() => new Animated.Value(reduce ? 1 : 0));
  useEffect(() => {
    if (reduce) {
      rise.setValue(1);
      return undefined;
    }
    const e = P.ease;
    const anim = Animated.timing(rise, {
      toValue: 1,
      duration: P.inMs,
      delay: TOAST.inMs + P.delayMs,
      easing: Easing.bezier(e[0], e[1], e[2], e[3]),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [rise, reduce, P]);
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: P.top,
        right,
        width: P.width,
        height: -P.top,
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={{
          transform: [
            { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [P.rise, 0] }) },
          ],
        }}
      >
        <CachedSvg xml={TOAST_PEEK_XML[tone]} width={P.width} height={P.height} />
      </Animated.View>
    </View>
  );
}
