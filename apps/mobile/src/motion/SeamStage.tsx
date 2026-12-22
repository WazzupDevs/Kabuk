import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
} from 'react-native-reanimated';

import { FIG_BOX, FIG_RATIO } from '@/aura/Buddy';
import { T, useKit } from '@/aura/kit';
import { CachedSvg } from '@/components/CachedSvg';
import {
  actorAt,
  BALL_R,
  counterDigit,
  onScreen,
  SCENE_SCALE,
  type SeamActor,
  type SeamSide,
} from '@/lib/seamScene';
import { BRAND } from '@/theme/brand';
import { lookSvg } from '@/theme/capsuleLook';
import { KIT_TYPE } from '@/theme/auraKit';
import { SPACING } from '@/theme/tokens';

// Telefondan telefona (deneme özelliği `phone_to_phone`): one phone's side of the scene in
// lib/seamScene.ts, drawn on the UI thread from the shared clock. Nothing here plays: each frame asks
// where everyone is at this moment, so a late frame is a missed one, never a delay that stays. It
// moves with reduce motion on too: the person opened it to see it move.

const KANKI_H = 104 * SCENE_SCALE;
const KANKI_W = KANKI_H * FIG_RATIO;
// The picture's room under the feet.
const FEET = KANKI_H * 0.045;
// Two fixed drawings, nobody's own capsule: the scene says nothing about who holds the phones.
const LOOKS = { a: 'c:mor e:klasik', b: 'c:mercan e:klasik h:korsan' } as const;
// The ground is this far under the middle of the screen: phones of different heights lie with their
// middles together, not their feet.
const GROUND = 96;
const LINE = 2;

// The server's time on the UI thread, once a frame. The frame's own time moves evenly; the phone's
// clock is read beside it and the smallest difference kept, for a frame's code runs a little late,
// never early. A new `offset` (another answer from the server) starts the difference again.
function useSharedTime(offset: number): SharedValue<number> {
  const time = useSharedValue(0);
  const late = useSharedValue(Number.POSITIVE_INFINITY);
  const shift = useSharedValue(offset);
  useEffect(() => {
    shift.set(offset);
    late.set(Number.POSITIVE_INFINITY);
  }, [offset, shift, late]);
  useFrameCallback((frame) => {
    'worklet';
    const least = Math.min(late.get(), Date.now() - frame.timestamp);
    late.set(least);
    time.set(frame.timestamp + least + shift.get());
  });
  return time;
}

export function SeamStage({
  side,
  width,
  height,
  offset,
  counter,
}: {
  side: SeamSide;
  width: number;
  height: number;
  // Added to the phone's clock (ms): the server's offset and the person's own nudge.
  offset: number;
  counter: boolean;
}) {
  const time = useSharedTime(offset);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      {counter ? (
        <Counter time={time} height={height} />
      ) : (
        <Scene time={time} side={side} width={width} ground={height / 2 + GROUND} />
      )}
    </View>
  );
}

type Placed = { time: SharedValue<number>; side: SeamSide; width: number; ground: number };

function Scene({ time, side, width, ground }: Placed) {
  const { c } = useKit();
  return (
    <>
      <View style={[styles.line, { top: ground, backgroundColor: c.hair }]} />
      <Ball time={time} side={side} width={width} ground={ground} />
      <Kanki actor="a" time={time} side={side} width={width} ground={ground} />
      <Kanki actor="b" time={time} side={side} width={width} ground={ground} />
    </>
  );
}

function Kanki({ actor, time, side, width, ground }: Placed & { actor: 'a' | 'b' }) {
  const xml = useMemo(
    () => lookSvg(LOOKS[actor], 'fig').replace(/viewBox="[^"]*"/, FIG_BOX),
    [actor],
  );
  const style = useActorStyle(actor, time, side, width, KANKI_W / 2);
  return (
    <Animated.View style={[styles.kanki, { top: ground - KANKI_H + FEET }, style]}>
      <CachedSvg xml={xml} width={KANKI_W} height={KANKI_H} />
    </Animated.View>
  );
}

function Ball({ time, side, width, ground }: Placed) {
  const style = useActorStyle('ball', time, side, width, BALL_R);
  return (
    <Animated.View style={[styles.ball, { top: ground - 2 * BALL_R }, style]}>
      <View style={styles.stripe} />
    </Animated.View>
  );
}

function useActorStyle(
  actor: SeamActor,
  time: SharedValue<number>,
  side: SeamSide,
  width: number,
  half: number,
) {
  return useAnimatedStyle(() => {
    const p = actorAt(actor, time.value);
    return {
      transform: [
        { translateX: onScreen(p.x, side, width) - half },
        { translateY: -p.up },
        { rotate: `${p.turn}deg` },
        { scaleX: p.sx },
        { scaleY: p.sy },
      ],
    };
  });
}

// Sayaç: the shared time as "12.34" (seconds, hundredths), the same number on both phones when their
// clocks agree. Each digit is a strip of ten that moves behind its window: no text is set again.
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const DIGIT_H = KIT_TYPE.display.lineHeight ?? SPACING[6];
const DIGIT_W = SPACING[4];
const GROW = 4;

function Counter({ time, height }: { time: SharedValue<number>; height: number }) {
  return (
    <View style={[styles.counter, { top: height / 2 - DIGIT_H / 2 }]}>
      <Digit time={time} index={0} />
      <Digit time={time} index={1} />
      <T v="display">.</T>
      <Digit time={time} index={2} />
      <Digit time={time} index={3} />
    </View>
  );
}

function Digit({ time, index }: { time: SharedValue<number>; index: number }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: -DIGIT_H * counterDigit(time.value, index) }],
  }));
  return (
    <View style={styles.digit}>
      <Animated.View style={style}>
        {DIGITS.map((d) => (
          <View key={d} style={styles.cell}>
            <T v="display" center tabular>
              {d}
            </T>
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  line: { position: 'absolute', left: 0, right: 0, height: LINE },
  kanki: {
    position: 'absolute',
    left: 0,
    width: KANKI_W,
    height: KANKI_H,
    transformOrigin: '50% 100%',
  },
  ball: {
    position: 'absolute',
    left: 0,
    width: 2 * BALL_R,
    height: 2 * BALL_R,
    borderRadius: BALL_R,
    overflow: 'hidden',
    justifyContent: 'center',
    backgroundColor: BRAND.orange,
  },
  stripe: { height: BALL_R / 2, backgroundColor: BRAND.white },
  counter: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    transform: [{ scale: GROW }],
  },
  digit: { width: DIGIT_W, height: DIGIT_H, overflow: 'hidden' },
  cell: { height: DIGIT_H },
});
