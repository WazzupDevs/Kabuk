import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { gradientStyle } from '@/theme/gradient';
import { sceneCss } from '@/theme/sceneGradient';
import { SPACE } from '@/theme/spaceScene';
import { useTheme } from '@/theme/ThemeProvider';

import { Buddy } from './Buddy';

const S = SPACE;
const M = S.motion;
const ease = Easing.inOut(Easing.sin);

// A value going 0 → 1 → 0 for ever on the native driver (loopGuard), `ms` each way; or, `once`,
// 0 → 1 evenly in `ms` and over again (a wave keyed along it). Still at 0 with reduce motion and
// while its screen is not in front.
function useSwing(ms: number, run: boolean, once = false): Animated.Value {
  const [value] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!run) {
      value.setValue(0);
      return undefined;
    }
    const loop = once
      ? Animated.loop(
          Animated.timing(value, {
            toValue: 1,
            duration: ms,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
        )
      : Animated.loop(
          Animated.sequence([
            Animated.timing(value, {
              toValue: 1,
              duration: ms,
              easing: ease,
              useNativeDriver: true,
            }),
            Animated.timing(value, {
              toValue: 0,
              duration: ms,
              easing: ease,
              useNativeDriver: true,
            }),
          ]),
        );
    loop.start();
    return () => loop.stop();
  }, [value, ms, run, once]);
  return value;
}

// "Henüz masan yok" in space (theme/spaceScene.ts): the night with its sun and stars over the whole
// card, the astronaut, the tethered table with its tea glass and Saturn's capsule in a box at the
// card's right.
export function SpaceScene() {
  const { scheme } = useTheme();
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const run = !reduce && active;
  const ground = useMemo(() => gradientStyle(sceneCss(S.ground[scheme])), [scheme]);
  const sun = useMemo(() => gradientStyle(S.sun.fill), []);

  const float = useSwing(M.floatMs, run);
  const table = useSwing(M.tableMs, run);
  const wave = useSwing(M.waveMs, run, true);
  const twinkle = useSwing(M.twinkleMs, run);

  const bright = twinkle.interpolate({ inputRange: [0, 1], outputRange: [1, S.star.dim] });
  const dim = twinkle.interpolate({ inputRange: [0, 1], outputRange: [S.star.dim, 1] });
  const tableY = table.interpolate({ inputRange: [0, 1], outputRange: [0, M.tableRise] });
  const g = M.glass;

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, ground]}>
      {S.stars.map((s, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: s.left,
            top: s.top,
            width: s.size,
            height: s.size,
            borderRadius: s.size / 2,
            backgroundColor: S.star.color,
            opacity: s.late ? dim : bright,
          }}
        />
      ))}
      <View
        style={[
          {
            position: 'absolute',
            right: S.sun.right,
            top: S.sun.top,
            width: S.sun.size,
            height: S.sun.size,
            borderRadius: S.sun.size / 2,
            boxShadow: S.sun.glow,
          },
          sun,
        ]}
      />
      <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: S.box.width }}>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: S.height }}>
          <SvgXml
            xml={`<svg viewBox="0 0 ${S.box.width} ${S.height}" xmlns="http://www.w3.org/2000/svg"><path d="${S.tether.path}" fill="none" stroke="${S.tether.color}" stroke-width="${S.tether.width}" stroke-dasharray="${S.tether.dash.join(' ')}" stroke-linecap="round"/></svg>`}
            width={S.box.width}
            height={S.height}
          />
        </View>
        <Animated.View
          style={{
            position: 'absolute',
            left: S.saturn.left,
            bottom: S.saturn.bottom,
            transformOrigin: 'bottom',
            transform: [
              {
                rotate: wave.interpolate({
                  inputRange: [...M.wave.at],
                  outputRange: M.wave.deg.map((d) => `${d}deg`),
                }),
              },
            ],
          }}
        >
          <Buddy look={S.saturn.look} height={S.saturn.height} delay={160} shadow={false} />
        </Animated.View>
        <Animated.View
          style={{
            position: 'absolute',
            left: S.table.left,
            bottom: S.table.bottom,
            transform: [{ translateY: tableY }],
          }}
        >
          <SvgXml xml={S.table.xml} width={S.table.width} height={S.table.height} />
        </Animated.View>
        <Animated.View
          style={{
            position: 'absolute',
            left: S.tea.left,
            bottom: S.tea.bottom,
            transform: [
              { translateX: table.interpolate({ inputRange: [0, 1], outputRange: [0, g.x] }) },
              { translateY: table.interpolate({ inputRange: [0, 1], outputRange: [0, g.y] }) },
              {
                rotate: table.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', `${g.turn}deg`],
                }),
              },
            ],
          }}
        >
          <SvgXml xml={S.tea.xml} width={S.tea.width} height={S.tea.height} />
        </Animated.View>
        <Animated.View
          style={{
            position: 'absolute',
            left: S.astronaut.left,
            bottom: S.astronaut.bottom,
            transform: [
              {
                translateX: float.interpolate({ inputRange: [0, 1], outputRange: [0, M.float.x] }),
              },
              {
                translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, M.float.y] }),
              },
              {
                rotate: float.interpolate({
                  inputRange: [0, 1],
                  outputRange: [`${M.float.turnFrom}deg`, `${M.float.turnTo}deg`],
                }),
              },
            ],
          }}
        >
          <Buddy look={S.astronaut.look} height={S.astronaut.height} shadow={false} />
        </Animated.View>
      </View>
    </View>
  );
}

// The strip's square while the card is folded: the night with the astronaut.
export function SpaceThumb({ side, radius }: { side: number; radius: number }) {
  const { scheme } = useTheme();
  const ground = useMemo(() => gradientStyle(sceneCss(S.ground[scheme])), [scheme]);
  return (
    <View style={[{ width: side, height: side, borderRadius: radius, overflow: 'hidden' }, ground]}>
      <View style={{ position: 'absolute', alignSelf: 'center', top: -side * 0.08 }}>
        <Buddy look={S.astronaut.look} height={side * 1.05} shadow={false} />
      </View>
    </View>
  );
}
