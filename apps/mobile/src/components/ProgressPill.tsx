import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import Reanimated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { T, useKit } from '@/aura/kit';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { PROGRESS_PILL } from '@/theme/progressPill';
import { PROGRESS_CAPSULES as C, WAIT_COLORS } from '@/theme/waits';

// A count's progress (the owner's pick, 1 Aralık; tuval OrtHepsi 8A, "Üç kapsül"): each piece its
// own capsule, filling from the left in the mark's colours in turn, the count's words beside them.
// It fills step by step (the owner's call, 22 Kasım): from what it showed to the new count one
// capsule at a time, and from empty when it first shows; at once with reduce motion. `tone: 'warn'`
// fills them in the warning colour (a count that is full but does not count, as three pieces from
// two sets). The capsules share the width of three, however many there are.
export function ProgressPill({
  value,
  total,
  label,
  tone,
  accessibilityLabel,
}: {
  value: number;
  total: number;
  label: string;
  tone?: 'warn';
  accessibilityLabel?: string;
}) {
  const { scheme, c } = useKit();
  const reduce = useReduceMotion();
  const steps = Math.max(total, 1);
  const level = Math.min(Math.max(value, 0), steps);
  const fill = useSharedValue(reduce ? level : 0);
  const shown = useRef(reduce ? level : 0);
  useEffect(() => {
    const from = shown.current;
    shown.current = level;
    if (reduce || from === level) {
      fill.value = level;
      return;
    }
    const dir = level > from ? 1 : -1;
    const moves = Array.from({ length: Math.abs(level - from) }, (_, i) =>
      withTiming(from + dir * (i + 1), {
        duration: C.stepMs,
        easing: Easing.bezier(...C.ease),
      }),
    );
    const [first, ...rest] = moves;
    if (first) fill.value = rest.length > 0 ? withSequence(first, ...rest) : first;
  }, [level, reduce, fill]);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityValue={{ min: 0, max: total, now: level }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: C.labelGap, flexShrink: 1 }}
    >
      <View style={{ flexDirection: 'row', gap: C.gap, width: 3 * C.width + 2 * C.gap }}>
        {Array.from({ length: steps }, (_, i) => (
          <Capsule
            key={i}
            index={i}
            fill={fill}
            track={PROGRESS_PILL[scheme].track}
            color={
              tone === 'warn' ? c.warn : (WAIT_COLORS[i % WAIT_COLORS.length] ?? WAIT_COLORS[0])
            }
          />
        ))}
      </View>
      <T v="setCount" color={c.ink} tabular lines={1} fit style={{ flexShrink: 1 }}>
        {label}
      </T>
    </View>
  );
}

// One piece: its track, and its colour filling it from the left as the count passes it.
function Capsule({
  index,
  fill,
  track,
  color,
}: {
  index: number;
  fill: SharedValue<number>;
  track: string;
  color: string;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scaleX: Math.max(0, Math.min(1, fill.value - index)) }],
  }));
  return (
    <View
      style={{
        flex: 1,
        height: C.height,
        borderRadius: C.height / 2,
        backgroundColor: track,
        overflow: 'hidden',
      }}
    >
      <Reanimated.View
        style={[
          {
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            right: 0,
            borderRadius: C.height / 2,
            backgroundColor: color,
            transformOrigin: 'left',
          },
          style,
        ]}
      />
    </View>
  );
}
