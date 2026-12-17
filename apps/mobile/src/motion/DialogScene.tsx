import { type ReactNode, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import type { CapIconName } from '@/aura/CapIcon';
import { CachedSvg } from '@/components/CachedSvg';
import { loopMove, swing } from '@/components/capsulePlayer/loopKit';
import { NativeLoop } from '@/components/capsulePlayer/NativeLoop';
import { useTheme } from '@/theme/ThemeProvider';
import { binSceneXml, DIALOG_SCENE as S } from '@/theme/waits';

// The confirmations whose icon has a scene drawn (tuval OrtHepsi 5A): deleting.
const SCENES: Partial<Record<CapIconName, 'bin'>> = { trash: 'bin' };

export function hasDialogScene(icon: CapIconName | undefined): boolean {
  return !!icon && !!SCENES[icon];
}

// The board's units (150 across) in points.
const K = S.width / 150;
// The lid lifts and fades, the paper floats: there and back over their times, on the player's
// clock (NativeLoop); still with reduce motion.
const LID = loopMove({
  ms: S.lidMs,
  ease: 'quad',
  y: swing(0, S.lidLift * K),
  opacity: swing(1, S.lidFade),
});
const PAPER = loopMove({
  ms: S.paperMs,
  ease: 'quad',
  x: swing(0, S.paperX * K),
  y: swing(0, S.paperY * K),
});

// A confirmation's scene in its icon disc's place (the owner's pick, 1 Aralık; tuval OrtHepsi 5A,
// "Sahneli"). Deleting: a buddy throws a paper into a bin, its lid lifting a little and the paper
// floating. The scene is drawn once; only the lid and the paper move.
export function DialogScene({ icon }: { icon: CapIconName }) {
  const { scheme } = useTheme();
  const xml = useMemo(() => binSceneXml(scheme), [scheme]);
  if (SCENES[icon] !== 'bin') return null;
  const layer = (child: ReactNode) => <View style={StyleSheet.absoluteFill}>{child}</View>;
  return (
    <View
      style={{ width: S.width, height: S.height }}
      importantForAccessibility="no-hide-descendants"
    >
      {layer(<CachedSvg xml={xml.still} width={S.width} height={S.height} />)}
      <NativeLoop move={LID} style={StyleSheet.absoluteFill}>
        <CachedSvg xml={xml.lid} width={S.width} height={S.height} />
      </NativeLoop>
      <NativeLoop move={PAPER} style={StyleSheet.absoluteFill}>
        <CachedSvg xml={xml.paper} width={S.width} height={S.height} />
      </NativeLoop>
    </View>
  );
}
