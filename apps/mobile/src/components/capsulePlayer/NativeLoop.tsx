import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Platform, type StyleProp, View, type ViewStyle } from 'react-native';

import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';
import type { WholeCurve, WholeMove } from '@/theme/capsuleSkia';

// What moves for ever by itself, whatever it holds (a drawing, a buddy, a row of stars): moved by
// the player's clock (skall-glass → LoopView; docs/decisions/kapsul-hareket-yontemi.md → "Kalan
// döngüler"), the same one the capsules step on. Its move is given once (loopKit.ts → loopMove);
// while it moves nothing runs in JavaScript and no animation graph updates a view: the player
// sets this one view's own properties once a frame, and leaves it alone off the screen. Where the
// player is not (iOS, Android 9 and earlier, a build before 0.17.0) the same move runs on React
// Native's native driver, one clock for the view.

type NativeProps = {
  move: string;
  playing: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

const LoopNative = (() => {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 29) return null;
  const m = requireOptionalNativeModule<{ hasLoopView?: () => boolean }>('SkallGlass');
  if (!m?.hasLoopView) return null;
  try {
    return requireNativeView<NativeProps>('SkallGlass', 'LoopView');
  } catch {
    return null;
  }
})();

const texts = new WeakMap<WholeMove, string>();
function moveText(move: WholeMove): string {
  const hit = texts.get(move);
  if (hit !== undefined) return hit;
  const made = JSON.stringify(move);
  texts.set(move, made);
  return made;
}

type Props = {
  // A move made once (a constant, or kept with useMemo): its text is read by the player once.
  move: WholeMove;
  // Where it stands and how big it is, nothing drawn (a ground, a round corner and a cut go on a
  // view inside it); never a transform, nor an opacity when the move fades.
  style?: StyleProp<ViewStyle>;
  // With reduce motion it stands unmoved, not at its curve's start (a float about its middle).
  plainRest?: boolean;
  // Held where it stands (the screen's own reason, besides reduce motion and the screen not on top).
  held?: boolean;
  children?: ReactNode;
};

export function NativeLoop({ move, style, held = false, plainRest = false, children }: Props) {
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const playing = active && !reduce && !held;
  if (reduce && plainRest) {
    return <View style={style}>{children}</View>;
  }
  if (LoopNative) {
    return (
      <LoopNative move={moveText(move)} playing={playing} style={style}>
        {children}
      </LoopNative>
    );
  }
  return (
    <DriverLoop move={move} playing={playing} style={style}>
      {children}
    </DriverLoop>
  );
}

type AnimatedTransform = Animated.WithAnimatedObject<ViewStyle>['transform'];

function DriverLoop({
  move,
  playing,
  style,
  children,
}: {
  move: WholeMove;
  playing: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!playing) return undefined;
    const run = Animated.loop(
      Animated.timing(v, {
        toValue: 1,
        duration: move.ms,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    run.start();
    return () => {
      run.stop();
      v.setValue(0);
    };
  }, [playing, v, move.ms]);
  const at = (c: WholeCurve) => v.interpolate({ inputRange: c.input, outputRange: c.output });
  const transform: Record<string, Animated.AnimatedInterpolation<string | number>>[] = [];
  if (move.tx) transform.push({ translateX: at(move.tx) });
  if (move.ty) transform.push({ translateY: at(move.ty) });
  if (move.rotate) {
    transform.push({
      rotate: v.interpolate({
        inputRange: move.rotate.input,
        outputRange: move.rotate.output.map((r) => `${r}rad`),
      }),
    });
  }
  if (move.scale) transform.push({ scale: at(move.scale) });
  if (move.sx) transform.push({ scaleX: at(move.sx) });
  if (move.sy) transform.push({ scaleY: at(move.sy) });
  return (
    <Animated.View
      style={[
        style,
        { transformOrigin: [move.ox, move.oy, 0] },
        { transform: transform as unknown as AnimatedTransform },
        move.opacity ? { opacity: at(move.opacity) } : null,
      ]}
    >
      {children}
    </Animated.View>
  );
}
