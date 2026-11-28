import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';

// Vampir Köylü's cartoon village (the owner's design, 27 Kasım): the motions that go on by
// themselves run on React Native's native driver (loopGuard.test.ts: no Reanimated loop), only
// transform and opacity, held while the screen is not on top, the app is behind or reduce motion is
// on (useLoopActive, useReduceMotion). The ones that end (a card coming in, the card turning) the
// same driver, once.

type Range = readonly [number, number];
type Moves = { x?: Range; y?: Range; rotate?: Range; scale?: Range; opacity?: Range };

type AnimatedTransform = Animated.WithAnimatedObject<ViewStyle>['transform'];

// `swing`: the value goes -1 … 1 round its rest at 0, which is the ranges' middle (a card or the
// dial standing still stands straight); otherwise 0 … 1 from the range's start.
function transformOf(v: Animated.Value, m: Moves, swing = false): AnimatedTransform {
  const input = swing ? [-1, 0, 1] : [0, 1];
  const out = (r: Range) => (swing ? [r[0], (r[0] + r[1]) / 2, r[1]] : [r[0], r[1]]);
  const t: Record<string, Animated.AnimatedInterpolation<string | number>>[] = [];
  if (m.x) t.push({ translateX: v.interpolate({ inputRange: input, outputRange: out(m.x) }) });
  if (m.y) t.push({ translateY: v.interpolate({ inputRange: input, outputRange: out(m.y) }) });
  if (m.rotate)
    t.push({
      rotate: v.interpolate({
        inputRange: input,
        outputRange: out(m.rotate).map((d) => `${d}deg`),
      }),
    });
  if (m.scale) t.push({ scale: v.interpolate({ inputRange: input, outputRange: out(m.scale) }) });
  return t as unknown as AnimatedTransform;
}

export function useLoop(make: (v: Animated.Value) => Animated.CompositeAnimation, run: boolean) {
  const v = useState(() => new Animated.Value(0))[0];
  const active = useLoopActive();
  const reduce = useReduceMotion();
  const go = run && active && !reduce;
  useEffect(() => {
    if (!go) return undefined;
    const a = make(v);
    a.start();
    return () => {
      a.stop();
      v.setValue(0);
    };
    // `make` is built from the props the caller passes once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [go, v]);
  return v;
}

// Back and forth between the ranges (a moon's bob, a branch's sway, a badge's float).
export function Sway({
  ms,
  delay = 0,
  run = true,
  style,
  children,
  ...m
}: Moves & {
  ms: number;
  delay?: number;
  run?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const v = useLoop(
    (val) =>
      Animated.sequence([
        Animated.delay(delay),
        Animated.loop(
          Animated.sequence([
            Animated.timing(val, {
              toValue: 1,
              duration: ms / 4,
              easing: Easing.out(Easing.sin),
              useNativeDriver: true,
            }),
            Animated.timing(val, {
              toValue: -1,
              duration: ms / 2,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: true,
            }),
            Animated.timing(val, {
              toValue: 0,
              duration: ms / 4,
              easing: Easing.in(Easing.sin),
              useNativeDriver: true,
            }),
          ]),
        ),
      ]),
    run,
  );
  const opacity = m.opacity
    ? v.interpolate({
        inputRange: [-1, 0, 1],
        outputRange: [m.opacity[0], (m.opacity[0] + m.opacity[1]) / 2, m.opacity[1]],
      })
    : undefined;
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[style, { transform: transformOf(v, m, true) }, opacity ? { opacity } : null]}
    >
      {children}
    </Animated.View>
  );
}

// Once along the ranges, again from the start (the fog going by, a bat crossing, the rays turning).
export function Run({
  ms,
  delay = 0,
  style,
  children,
  ...m
}: Moves & { ms: number; delay?: number; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const v = useLoop(
    (val) =>
      Animated.sequence([
        Animated.delay(delay),
        Animated.loop(
          Animated.timing(val, {
            toValue: 1,
            duration: ms,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
        ),
      ]),
    true,
  );
  return (
    <Animated.View pointerEvents="none" style={[style, { transform: transformOf(v, m) }]}>
      {children}
    </Animated.View>
  );
}

// A sticker coming in once: up from below, a little big, settling (a card dealt, a tile, a title).
export function Enter({
  delay = 0,
  from = {},
  style,
  children,
}: {
  delay?: number;
  from?: { y?: number; scale?: number; rotate?: number };
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const reduce = useReduceMotion();
  const v = useState(() => new Animated.Value(reduce ? 1 : 0))[0];
  useEffect(() => {
    if (reduce) return undefined;
    const a = Animated.sequence([
      Animated.delay(delay),
      Animated.spring(v, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true }),
    ]);
    a.start();
    return () => a.stop();
  }, [v, delay, reduce]);
  const y = from.y ?? 18;
  const s = from.scale ?? 0.85;
  const r = from.rotate ?? 0;
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        style,
        {
          opacity: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }),
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [y, 0] }) },
            { scale: v.interpolate({ inputRange: [0, 1], outputRange: [s, 1] }) },
            { rotate: v.interpolate({ inputRange: [0, 1], outputRange: [`${r}deg`, '0deg'] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

// A card turned while `open` (the role card held): the front (its back) turns away, the face turns
// in. Each face shows only on its own half of the turn, so no side shows mirrored.
export function FlipCard({
  open,
  width,
  height,
  back,
  face,
}: {
  open: boolean;
  width: number;
  height: number;
  back: ReactNode;
  face: ReactNode;
}) {
  const reduce = useReduceMotion();
  const v = useState(() => new Animated.Value(open ? 1 : 0))[0];
  useEffect(() => {
    if (reduce) {
      v.setValue(open ? 1 : 0);
      return undefined;
    }
    const a = Animated.spring(v, {
      toValue: open ? 1 : 0,
      friction: 7,
      tension: 70,
      useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [open, reduce, v]);
  const turn = (from: number) =>
    v.interpolate({ inputRange: [0, 1], outputRange: [`${from}deg`, `${from + 180}deg`] });
  const side = { width, height, backfaceVisibility: 'hidden' as const };
  return (
    <View style={{ width, height }}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          side,
          {
            opacity: v.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [1, 1, 0, 0] }),
            transform: [{ perspective: 1100 }, { rotateY: turn(0) }],
          },
        ]}
      >
        {back}
      </Animated.View>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          side,
          {
            opacity: v.interpolate({ inputRange: [0, 0.499, 0.5, 1], outputRange: [0, 0, 1, 1] }),
            transform: [{ perspective: 1100 }, { rotateY: turn(180) }],
          },
        ]}
      >
        {face}
      </Animated.View>
    </View>
  );
}

// A flash of light that grows and fades once each time `at` changes (the role card turned).
export function Burst({ at, size, color }: { at: number; size: number; color: string }) {
  const reduce = useReduceMotion();
  const v = useState(() => new Animated.Value(1))[0];
  useEffect(() => {
    if (reduce || at === 0) return undefined;
    v.setValue(0);
    const a = Animated.timing(v, {
      toValue: 1,
      duration: 600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    a.start();
    return () => a.stop();
  }, [at, reduce, v]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.8, 0] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.25] }) }],
      }}
    />
  );
}
