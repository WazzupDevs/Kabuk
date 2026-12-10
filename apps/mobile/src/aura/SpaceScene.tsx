import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { loopMove, swing } from '@/components/capsulePlayer/loopKit';
import { NativeLoop } from '@/components/capsulePlayer/NativeLoop';
import { gradientStyle } from '@/theme/gradient';
import { sceneCss } from '@/theme/sceneGradient';
import { SPACE } from '@/theme/spaceScene';
import { useTheme } from '@/theme/ThemeProvider';

import { Buddy } from './Buddy';

const S = SPACE;
const M = S.motion;
const g = M.glass;
// The buddy's box (Buddy.tsx): 64 wide for 84 high.
const FIG = 64 / 84;

// The scene's motions (theme/spaceScene.ts), each there and back on the player's clock
// (components/capsulePlayer/NativeLoop.tsx): nothing here runs while they move.
const BRIGHT = loopMove({ ms: 2 * M.twinkleMs, ease: 'sine', opacity: swing(1, S.star.dim) });
const DIM = loopMove({ ms: 2 * M.twinkleMs, ease: 'sine', opacity: swing(S.star.dim, 1) });
const TABLE = loopMove({ ms: 2 * M.tableMs, ease: 'sine', y: swing(0, M.tableRise) });
const TEA = loopMove({
  ms: 2 * M.tableMs,
  ease: 'sine',
  origin: [S.tea.width / 2, S.tea.height / 2],
  x: swing(0, g.x),
  y: swing(0, g.y),
  rotate: swing(0, g.turn),
});
const WAVE = loopMove({
  ms: M.waveMs,
  ease: 'linear',
  times: M.wave.at,
  origin: [(S.saturn.height * FIG) / 2, S.saturn.height],
  rotate: M.wave.deg,
});
const FLOAT = loopMove({
  ms: 2 * M.floatMs,
  ease: 'sine',
  origin: [(S.astronaut.height * FIG) / 2, S.astronaut.height / 2],
  x: swing(0, M.float.x),
  y: swing(0, M.float.y),
  rotate: swing(M.float.turnFrom, M.float.turnTo),
});

// "Henüz masan yok" in space (theme/spaceScene.ts): the night with its sun and stars over the whole
// card, the astronaut, the tethered table with its tea glass and Saturn's capsule in a box at the
// card's right.
export function SpaceScene() {
  const { scheme } = useTheme();
  const ground = useMemo(() => gradientStyle(sceneCss(S.ground[scheme])), [scheme]);
  const sun = useMemo(() => gradientStyle(S.sun.fill), []);
  const stars = (late: boolean) =>
    S.stars.map((s, i) =>
      !!s.late === late ? (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: s.left,
            top: s.top,
            width: s.size,
            height: s.size,
            borderRadius: s.size / 2,
            backgroundColor: S.star.color,
          }}
        />
      ) : null,
    );

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, ground]}>
      <NativeLoop move={BRIGHT} style={StyleSheet.absoluteFill}>
        {stars(false)}
      </NativeLoop>
      <NativeLoop move={DIM} style={StyleSheet.absoluteFill}>
        {stars(true)}
      </NativeLoop>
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
        <NativeLoop
          move={WAVE}
          style={{ position: 'absolute', left: S.saturn.left, bottom: S.saturn.bottom }}
        >
          <Buddy look={S.saturn.look} height={S.saturn.height} delay={160} shadow={false} />
        </NativeLoop>
        <NativeLoop
          move={TABLE}
          style={{ position: 'absolute', left: S.table.left, bottom: S.table.bottom }}
        >
          <SvgXml xml={S.table.xml} width={S.table.width} height={S.table.height} />
        </NativeLoop>
        <NativeLoop
          move={TEA}
          style={{ position: 'absolute', left: S.tea.left, bottom: S.tea.bottom }}
        >
          <SvgXml xml={S.tea.xml} width={S.tea.width} height={S.tea.height} />
        </NativeLoop>
        <NativeLoop
          move={FLOAT}
          style={{ position: 'absolute', left: S.astronaut.left, bottom: S.astronaut.bottom }}
        >
          <Buddy look={S.astronaut.look} height={S.astronaut.height} shadow={false} />
        </NativeLoop>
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
