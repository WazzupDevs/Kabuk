import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Reanimated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CapIcon } from '@/aura/CapIcon';
import { tr } from '@/i18n/tr';
import { probeConnection } from '@/lib/api';
import { noteOffline, noteSuccess, useConnection } from '@/lib/connection';
import { watchNetwork } from '@/lib/netWatch';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { sampleCurve } from '@/theme/markMotion';
import { useTheme } from '@/theme/ThemeProvider';
import { SPACING } from '@/theme/tokens';
import { CONNECTION_BAND as B } from '@/theme/waits';

import { Text } from './Text';

const CHECK_MS = 4000;

// "Bağlantı yok" (skall tuvali, Haller; the owner's pick, 1 Aralık: tuval OrtHepsi 3A, "Deneyen
// şerit"): a band at the top of the app while the server cannot be reached. It takes the status
// bar's place and pushes the screen down under it (the group's layout gives the screens the safe
// area below the band), so it never covers a screen's top buttons, its title or the status bar's
// icons (audit M15-19). It comes the moment the phone's network goes (lib/netWatch.ts) or a request
// cannot be sent. It shows it is trying: a pulsing dot, "Yeniden deneniyor" with blinking
// dots and a line going to and fro at its foot. It checks again every few seconds and, back
// online, fetches the screen's data again, turns green and says "Bağlandı" for a moment (A2),
// then goes. It takes no touches.
export function ConnectionBanner() {
  const { colors, shape } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const offline = useConnection((s) => s.offline);
  // Back online just now: the green band for a moment.
  const [was, setWas] = useState(offline);
  const [back, setBack] = useState(false);
  if (was !== offline) {
    setWas(offline);
    setBack(!offline);
  }
  useEffect(() => {
    if (!back) return undefined;
    const id = setTimeout(() => setBack(false), B.backMs);
    return () => clearTimeout(id);
  }, [back]);
  useEffect(() => {
    if (!offline) return undefined;
    let stop = false;
    const check = () => {
      void probeConnection().then((ok) => {
        if (!ok || stop) return;
        noteSuccess();
        void queryClient.refetchQueries({ type: 'active' });
      });
    };
    const timer = setInterval(check, CHECK_MS);
    // The network back: asked at once, not at the next turn.
    const unwatch = watchNetwork((connected) => {
      if (connected) check();
    });
    return () => {
      stop = true;
      clearInterval(timer);
      unwatch();
    };
  }, [offline, queryClient]);
  // The network gone: the band at once, before any request fails.
  useEffect(
    () =>
      watchNetwork((connected) => {
        if (!connected) noteOffline();
      }),
    [],
  );
  if (!offline && !back) return null;
  return (
    <Reanimated.View
      entering={FadeIn}
      exiting={FadeOut}
      pointerEvents="none"
      accessibilityLiveRegion="polite"
      testID="connection-banner"
      style={{
        backgroundColor: offline ? colors.warnSoft : colors.successSoft,
        paddingTop: insets.top + SPACING[1.5],
        paddingBottom: SPACING[2],
        paddingLeft: shape.screenPadding + insets.left,
        paddingRight: shape.screenPadding + insets.right,
      }}
    >
      {offline ? (
        <>
          <View className="flex-row items-center" style={{ gap: SPACING[2] }}>
            <Ping color={colors.onWarnSoft} />
            <Text variant="fine" tone="onWarnSoft" className="shrink">
              <Text variant="label" tone="onWarnSoft">
                {tr.connection.offlineTitle}
              </Text>
              {' · '}
              {tr.connection.retrying}
            </Text>
            <Blink color={colors.onWarnSoft} />
          </View>
          <Scan color={colors.onWarnSoft} />
        </>
      ) : (
        <View className="flex-row items-center" style={{ gap: SPACING[2] }}>
          <View
            className="items-center justify-center"
            style={{
              width: B.check,
              height: B.check,
              borderRadius: B.check / 2,
              backgroundColor: colors.success,
            }}
          >
            <CapIcon name="check" color={colors.onSuccess} size={B.checkIcon} />
          </View>
          <Text variant="label" tone="onSuccessSoft">
            {tr.connection.back}
          </Text>
        </View>
      )}
    </Reanimated.View>
  );
}

// One clock 0 → 1 over `ms`, again and again on the native driver (loopGuard); stopped with
// reduce motion.
function useLoop(ms: number, easing: (u: number) => number): Animated.Value {
  const reduce = useReduceMotion();
  const [clock] = useState(() => new Animated.Value(0));
  useEffect(() => {
    clock.setValue(0);
    if (reduce) return undefined;
    const loop = Animated.loop(
      Animated.timing(clock, { toValue: 1, duration: ms, easing, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [clock, ms, easing, reduce]);
  return clock;
}

const EASE_OUT = Easing.out(Easing.quad);
const LINEAR = Easing.linear;
const IN_OUT = Easing.inOut(Easing.quad);

// The dot, its ring growing out of it and fading.
function Ping({ color }: { color: string }) {
  const t = useLoop(B.pingMs, EASE_OUT);
  return (
    <View style={{ width: B.dot, height: B.dot }}>
      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: B.dot,
          height: B.dot,
          borderRadius: B.dot / 2,
          borderWidth: 2,
          borderColor: color,
          opacity: t.interpolate({ inputRange: [0, 1], outputRange: [B.pingFrom, 0] }),
          transform: [{ scale: t.interpolate({ inputRange: [0, 1], outputRange: [1, B.pingTo] }) }],
        }}
      />
      <View
        style={{ width: B.dot, height: B.dot, borderRadius: B.dot / 2, backgroundColor: color }}
      />
    </View>
  );
}

// Three dots after "Yeniden deneniyor", blinking one after another: each faint, full half a beat
// later, `dotsStagger` behind the one before.
function Blink({ color }: { color: string }) {
  const t = useLoop(B.dotsMs, LINEAR);
  const curves = useMemo(
    () =>
      [0, 1, 2].map((i) =>
        sampleCurve(B.dotsMs, (ms) => {
          const u = (ms - i * B.dotsStagger) / B.dotsMs;
          return B.blinkFrom + (1 - B.blinkFrom) * (0.5 - 0.5 * Math.cos(2 * Math.PI * u));
        }),
      ),
    [],
  );
  return (
    <View className="flex-row items-center" style={{ gap: B.blinkGap }}>
      {curves.map((curve, i) => (
        <Animated.View
          key={i}
          style={{
            width: B.blink,
            height: B.blink,
            borderRadius: B.blink / 2,
            backgroundColor: color,
            opacity: t.interpolate(curve),
          }}
        />
      ))}
    </View>
  );
}

// The thin line at the band's foot, going to and fro under it.
function Scan({ color }: { color: string }) {
  const t = useLoop(B.scan.ms, IN_OUT);
  const [width, setWidth] = useState(0);
  const w = width * B.scan.share;
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: B.scan.height }}
    >
      {width > 0 ? (
        <Animated.View
          style={{
            width: w,
            height: B.scan.height,
            borderRadius: B.scan.height,
            backgroundColor: color,
            opacity: B.scan.opacity,
            transform: [
              {
                translateX: t.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [w * B.scan.from, w * B.scan.to, w * B.scan.from],
                }),
              },
            ],
          }}
        />
      ) : null}
    </View>
  );
}
