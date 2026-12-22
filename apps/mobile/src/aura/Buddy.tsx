import { useEffect, useMemo, useState } from 'react';
import { Animated, View } from 'react-native';

import { loopMove, swing } from '@/components/capsulePlayer/loopKit';
import { NativeLoop } from '@/components/capsulePlayer/NativeLoop';
import { LayeredLook, snapTo } from '@/components/LayeredLook';
import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { AURA, MOTION } from '@/theme/aura';
import { lookSvg } from '@/theme/capsuleLook';
import { useTheme } from '@/theme/ThemeProvider';

import { springConfig } from './motion';

// The figure's box with room for hats and antennas above it (the canvas drew them so).
export const FIG_BOX = 'viewBox="-8 -16 64 84"';
export const FIG_RATIO = 64 / 84;

// A look's figure in that box.
export function figXml(look: string): string {
  return lookSvg(look, 'fig').replace(/viewBox="[^"]*"/, FIG_BOX);
}

function between([lo, hi]: readonly [number, number]): number {
  return lo + Math.random() * (hi - lo);
}

// A capsule buddy standing in a scene (docs/design/aura: the Mekan card, the table, the badges): it
// pops in with a bounce after `delay`, then floats a little and blinks now and then, a soft shadow
// under its feet that shrinks as it rises. Floating goes on the player's clock (NativeLoop: nothing
// runs here while it floats), the blink is a timer. Still with reduce motion.
export function Buddy({
  look,
  height,
  delay = 0,
  phase = 0,
  shadow = true,
}: {
  // A look code (content/capsule-catalog.json → readyLooks, or the person's own).
  look: string;
  height: number;
  delay?: number;
  // Where in its float it starts (ms), so a crew does not move in step.
  phase?: number;
  // The shadow under its feet; none where it floats free (the space scene).
  shadow?: boolean;
}) {
  const { scheme } = useTheme();
  const reduce = useReduceMotion();
  // Floating and blinking only while its screen is on top and the app in front: a buddy on a
  // screen under another (or with the app away) kept the phone drawing frames for nothing.
  const active = useLoopActive();
  const width = height * FIG_RATIO;
  const base = useMemo(() => figXml(look), [look]);
  // The blink swaps two pictures on the native driver (LayeredLook): the drawing is not drawn
  // again.
  const [blink] = useState(() => new Animated.Value(0));

  const [pop] = useState(() => new Animated.Value(reduce ? 1 : 0));
  useEffect(() => {
    if (reduce) {
      pop.setValue(1);
      return undefined;
    }
    pop.setValue(0);
    const arrive = Animated.spring(pop, { ...springConfig(MOTION.springs.pop), toValue: 1, delay });
    arrive.start();
    return () => arrive.stop();
  }, [reduce, delay, pop]);

  // Up and back, `floatMs` each way; `delay` and `phase` are where on the clock it starts.
  const moves = useMemo(() => {
    const ms = 2 * MOTION.idle.floatMs;
    const late = (delay + phase) % ms;
    return {
      rise: loopMove({ ms, ease: 'sine', delay: late, y: swing(0, -MOTION.idle.floatPx) }),
      shadow: loopMove({
        ms,
        ease: 'sine',
        delay: late,
        origin: [width * 0.25, height * 0.035],
        scaleX: swing(1, 0.86),
        opacity: swing(1, 0.7),
      }),
    };
  }, [delay, phase, width, height]);

  useEffect(() => {
    if (reduce || !active) return undefined;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(() => {
        snapTo(blink, 1);
        timer = setTimeout(() => {
          snapTo(blink, 0);
          next();
        }, MOTION.idle.blinkMs);
      }, between(MOTION.idle.blinkEveryMs));
    };
    next();
    return () => {
      clearTimeout(timer);
      snapTo(blink, 0);
    };
  }, [reduce, active, blink]);

  return (
    <Animated.View
      style={{
        width,
        height,
        opacity: pop.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
        transform: [
          { translateY: pop.interpolate({ inputRange: [0, 1], outputRange: [height * 0.2, 0] }) },
          { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
        ],
      }}
    >
      {shadow ? (
        <NativeLoop
          move={moves.shadow}
          style={{
            position: 'absolute',
            left: width * 0.25,
            right: width * 0.25,
            bottom: height * 0.025,
            height: height * 0.07,
          }}
        >
          <View
            style={{ flex: 1, borderRadius: height, backgroundColor: AURA.scene[scheme].shadow }}
          />
        </NativeLoop>
      ) : null}
      <NativeLoop move={moves.rise}>
        <LayeredLook xml={base} width={width} height={height} blink={blink} />
      </NativeLoop>
    </Animated.View>
  );
}
