import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import type { CapIconName } from '@/aura/CapIcon';
import { CachedSvg } from '@/components/CachedSvg';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { useTheme } from '@/theme/ThemeProvider';
import { binSceneXml, DIALOG_SCENE as S } from '@/theme/waits';

// The confirmations whose icon has a scene drawn (tuval OrtHepsi 5A): deleting.
const SCENES: Partial<Record<CapIconName, 'bin'>> = { trash: 'bin' };

export function hasDialogScene(icon: CapIconName | undefined): boolean {
  return !!icon && !!SCENES[icon];
}

// One clock going 0 → 1 → 0 over `ms`, again and again on the native driver (loopGuard); still
// with reduce motion.
function useSway(ms: number): Animated.Value {
  const reduce = useReduceMotion();
  const [clock] = useState(() => new Animated.Value(0));
  useEffect(() => {
    clock.setValue(0);
    if (reduce) return undefined;
    const half = (to: number) =>
      Animated.timing(clock, {
        toValue: to,
        duration: ms / 2,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([half(1), half(0)]));
    loop.start();
    return () => loop.stop();
  }, [clock, ms, reduce]);
  return clock;
}

// A confirmation's scene in its icon disc's place (the owner's pick, 1 Aralık; tuval OrtHepsi 5A,
// "Sahneli"). Deleting: a buddy throws a paper into a bin, its lid lifting a little and the paper
// floating. The scene is drawn once; only the lid and the paper move.
export function DialogScene({ icon }: { icon: CapIconName }) {
  const { scheme } = useTheme();
  const lid = useSway(S.lidMs);
  const paper = useSway(S.paperMs);
  const xml = useMemo(() => binSceneXml(scheme), [scheme]);
  if (SCENES[icon] !== 'bin') return null;
  // The board's units (150 across) in points.
  const k = S.width / 150;
  const layer = (child: ReactNode) => <View style={StyleSheet.absoluteFill}>{child}</View>;
  return (
    <View
      style={{ width: S.width, height: S.height }}
      importantForAccessibility="no-hide-descendants"
    >
      {layer(<CachedSvg xml={xml.still} width={S.width} height={S.height} />)}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            opacity: lid.interpolate({ inputRange: [0, 1], outputRange: [1, S.lidFade] }),
            transform: [
              {
                translateY: lid.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, S.lidLift * k],
                }),
              },
            ],
          },
        ]}
      >
        <CachedSvg xml={xml.lid} width={S.width} height={S.height} />
      </Animated.View>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transform: [
              {
                translateX: paper.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, S.paperX * k],
                }),
              },
              {
                translateY: paper.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, S.paperY * k],
                }),
              },
            ],
          },
        ]}
      >
        <CachedSvg xml={xml.paper} width={S.width} height={S.height} />
      </Animated.View>
    </View>
  );
}
