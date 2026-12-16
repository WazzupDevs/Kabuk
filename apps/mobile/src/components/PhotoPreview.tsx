import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Round } from '@/aura/kit';
import { springConfig } from '@/aura/motion';
import { tr } from '@/i18n/tr';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { MOTION } from '@/theme/aura';
import { KIT } from '@/theme/auraKit';
import { SPACING } from '@/theme/tokens';
import { useLeaveKeyboard } from '@/lib/modalKeyboard';
import { OVERLAY_PORTAL, OverlayWindow } from '@/motion/OverlayWindow';

// A profile photo opened large (the owner's call, 28 Ekim; docs/design/aura → Profil fotoğrafı):
// over a dark ground, a card 22 from the sides, it pops in 300 ms after the ground; a tap, the
// close button at the top, a swipe down (as Telegram's photo viewer; the owner's report, 2 Kasım,
// 18.3) or the back button closes it. The picture is rounded itself, so no ground shows at its edge
// (18.2).
// Zoom (the owner's call, 16 Aralık, as X's and Telegram's photo viewers): two fingers zoom about
// the point between them, up to MAX_SCALE; a double tap zooms in at the tap or back out. Zoomed,
// one finger moves the picture inside the screen (flung, it glides and stops at the edge) and a
// tap does not close. Let go under the card's own size, it springs back.
export function PhotoPreview({
  url,
  visible,
  onClose,
}: {
  url: string | null;
  visible: boolean;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const reduce = useReduceMotion();
  useLeaveKeyboard(visible);
  const [grow] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!visible) return undefined;
    if (reduce) {
      grow.setValue(1);
      return undefined;
    }
    grow.setValue(0);
    const anim = Animated.sequence([
      Animated.delay(MOTION.cardOpen.contentAfterMs),
      Animated.spring(grow, { ...springConfig(MOTION.springs.pop), toValue: 1 }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [visible, reduce, grow]);
  const insets = useSafeAreaInsets();
  const side = width - KIT.photoCard.side * 2;

  // The picture's scale and offset from the screen's middle; the gestures' starting values.
  const scale = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  // The pinch's last reading, and which gestures are under way.
  const lastScale = useSharedValue(1);
  const pinching = useSharedValue(false);
  const panning = useSharedValue(false);
  const swiping = useSharedValue(false);
  // The screen's size, for the gestures (the Modal draws under the status bar).
  const screenW = useSharedValue(width);
  const screenH = useSharedValue(height);
  useEffect(() => {
    if (!visible) return;
    scale.set(1);
    x.set(0);
    y.set(0);
  }, [visible, scale, x, y]);

  const back = MOTION.springs.morphBack;
  // Every step is applied to the picture as it is now (not to where the gesture began), so a
  // finger lifted or added mid-gesture moves nothing: the two gestures never fight over a start.
  // Once both have let go, the picture settles inside the screen.
  const settle = (vx: number, vy: number) => {
    'worklet';
    const s = Math.min(MAX_SCALE, Math.max(1, scale.value));
    const mx = Math.max(0, (side * s - screenW.value) / 2);
    const my = Math.max(0, (side * s - screenH.value) / 2);
    const spring = (v: number) => (reduce ? v : withSpring(v, back));
    const rescale = s !== scale.value;
    if (rescale) scale.set(spring(s));
    const place = (v: number, m: number, vel: number) => {
      'worklet';
      const inside = Math.min(m, Math.max(-m, v));
      if (inside !== v || reduce || rescale) return spring(inside);
      return withDecay({ velocity: vel, clamp: [-m, m] });
    };
    x.set(place(x.value, mx, vx));
    y.set(place(y.value, my, vy));
  };

  // Two fingers: the picture grows about the point between them (that point stays put); where
  // the fingers travel, the pan moves it.
  const pinch = Gesture.Pinch()
    .onStart(() => {
      pinching.set(true);
      swiping.set(false);
      lastScale.set(1);
    })
    .onUpdate((e) => {
      const next = Math.min(
        MAX_SCALE,
        Math.max(MIN_PINCH, scale.value * (e.scale / lastScale.value)),
      );
      lastScale.set(e.scale);
      const k = next / scale.value;
      const fx = e.focalX - screenW.value / 2;
      const fy = e.focalY - screenH.value / 2;
      scale.set(next);
      x.set(fx - k * (fx - x.value));
      y.set(fy - k * (fy - y.value));
    })
    .onFinalize(() => {
      if (!pinching.value) return;
      pinching.set(false);
      if (!panning.value) settle(0, 0);
    });

  // Fingers moving: zoomed or pinching, they carry the picture; at the card's size, one finger
  // swiping down closes it (past a fifth of the side or flung), else it springs back.
  const pan = Gesture.Pan()
    .minDistance(SWIPE_START)
    .onStart(() => {
      panning.set(true);
      swiping.set(scale.value <= ZOOMED && !pinching.value);
    })
    .onChange((e) => {
      if (swiping.value) {
        y.set(Math.max(0, y.value + e.changeY));
        return;
      }
      x.set(x.value + e.changeX);
      y.set(y.value + e.changeY);
    })
    .onFinalize((e) => {
      if (!panning.value) return;
      panning.set(false);
      if (swiping.value) {
        swiping.set(false);
        if (y.value > side * SWIPE_CLOSE || e.velocityY > SWIPE_FLING) runOnJS(onClose)();
        else y.set(reduce ? 0 : withSpring(0, back));
        return;
      }
      if (!pinching.value) settle(e.velocityX, e.velocityY);
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((e) => {
      const zoomIn = scale.value <= ZOOMED;
      const s = zoomIn ? DOUBLE_TAP_SCALE : 1;
      const mx = Math.max(0, (side * s - screenW.value) / 2);
      const my = Math.max(0, (side * s - screenH.value) / 2);
      // Zooming in, the tapped point stays where it was.
      const tx = zoomIn ? (e.x - screenW.value / 2) * (1 - s) : 0;
      const ty = zoomIn ? (e.y - screenH.value / 2) * (1 - s) : 0;
      const to = (v: number) => (reduce ? v : withSpring(v, back));
      scale.set(to(s));
      x.set(to(Math.min(mx, Math.max(-mx, tx))));
      y.set(to(Math.min(my, Math.max(-my, ty))));
    });
  const tap = Gesture.Tap().onEnd(() => {
    if (scale.value <= ZOOMED) runOnJS(onClose)();
  });
  const gesture = Gesture.Simultaneous(pinch, pan, Gesture.Exclusive(doubleTap, tap));

  const zoomStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));

  // In the root's host there is no window to fade: the scrim fades here and leaves before it goes.
  const [fade] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  useEffect(() => {
    if (!OVERLAY_PORTAL || !mounted) return undefined;
    const anim = Animated.timing(fade, {
      toValue: visible ? 1 : 0,
      duration: FADE_MS,
      useNativeDriver: true,
    });
    anim.start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
    return () => anim.stop();
  }, [visible, mounted, fade]);
  if (!url || !(OVERLAY_PORTAL ? mounted : visible)) return null;
  return (
    <OverlayWindow modalFade onBack={onClose}>
      <Animated.View
        pointerEvents={visible ? 'auto' : 'none'}
        style={[StyleSheet.absoluteFill, OVERLAY_PORTAL ? { opacity: fade } : null]}
      >
        <GestureDetector gesture={gesture}>
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel={tr.common.close}
            onAccessibilityTap={onClose}
            onLayout={(e) => {
              screenW.set(e.nativeEvent.layout.width);
              screenH.set(e.nativeEvent.layout.height);
            }}
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: KIT.photoScrim, alignItems: 'center', justifyContent: 'center' },
            ]}
          >
            <Reanimated.View style={zoomStyle}>
              <Animated.View
                style={{
                  width: side,
                  height: side,
                  borderRadius: KIT.photoCard.radius,
                  boxShadow: KIT.photoCard.shadow,
                  opacity: grow.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
                  transform: [
                    {
                      scale: grow.interpolate({
                        inputRange: [0, 1],
                        outputRange: [PREVIEW_FROM, 1],
                      }),
                    },
                  ],
                }}
              >
                <Image
                  source={{ uri: url }}
                  cachePolicy="memory-disk"
                  contentFit="cover"
                  style={{ width: side, height: side, borderRadius: KIT.photoCard.radius }}
                />
              </Animated.View>
            </Reanimated.View>
          </View>
        </GestureDetector>
        <View
          pointerEvents="box-none"
          style={{ position: 'absolute', top: insets.top + SPACING[2], right: KIT.size.side }}
        >
          <Round light icon="close" label={tr.common.close} onPress={onClose} />
        </View>
      </Animated.View>
    </OverlayWindow>
  );
}
const PREVIEW_FROM = 0.6;
// The scrim's fade, as the Modal's own was.
const FADE_MS = 150;
// The swipe: claimed after 8 dp, closes past a fifth of the side or at 1 dp/ms (1000 dp/s).
const SWIPE_START = 8;
const SWIPE_CLOSE = 0.2;
const SWIPE_FLING = 1000;
// Zoom: up to four times the card; a pinch may go under the card's size and springs back; a double
// tap zooms to two and a half; past ZOOMED the picture counts as zoomed.
const MAX_SCALE = 4;
const MIN_PINCH = 0.7;
const DOUBLE_TAP_SCALE = 2.5;
const ZOOMED = 1.01;
