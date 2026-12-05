import { type ReactNode, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { SceneMotion } from '@/components/SignupMotion';
import { SCENE_BOARD, SCENE_CUT, sceneColours } from '@/theme/signupScene';
import { SIGNUP_SCENES, type SignupSceneKey } from '@/theme/signupScenes.generated';
import { useTheme } from '@/theme/ThemeProvider';

// The board's 1 in the screen's points: the scene is drawn as wide as the screen.
export function useSceneScale(): number {
  const { width } = useWindowDimensions();
  return width / SCENE_BOARD.width;
}

type Props = {
  scene: SignupSceneKey;
  // Where the scene starts on the screen, in points: under the top row, its top corners round
  // (no picture behind the step bar). 0: from the screen's top.
  cut?: number;
  // Drawn over the scene in its own coordinates (useSceneScale): what follows what the person types
  // (the name on the neon sign, the age on the cake).
  children?: ReactNode;
};

// The first screen's scene (KayitProto Açılış: the café at the table, its own room at the top of the
// board): as wide as its box, its foot cut by the box.
export function WelcomeScene({ width, height }: { width: number; height: number }) {
  const { scheme } = useTheme();
  const xml = useMemo(() => sceneColours(SIGNUP_SCENES.welcome, scheme, 'welcome'), [scheme]);
  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <SvgXml xml={xml} width={width} height={(SCENE_BOARD.height * width) / SCENE_BOARD.width} />
      <SceneMotion scene="welcome" scale={width / SCENE_BOARD.width} />
    </View>
  );
}

// A sign-up step's scene (kayıt tuvali, KayitProto): edge to edge behind the step, still; the step's
// state picks the scene's drawing (the door lit, the curtain shut). Decoration: hidden from screen
// readers, never touched.
export function SignupScene({ scene, cut = 0, children }: Props) {
  const { scheme } = useTheme();
  const { width } = useWindowDimensions();
  const height = (SCENE_BOARD.height * width) / SCENE_BOARD.width;
  const xml = useMemo(() => sceneColours(SIGNUP_SCENES[scene], scheme, scene), [scene, scheme]);
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        StyleSheet.absoluteFill,
        {
          top: cut,
          overflow: 'hidden',
          borderTopLeftRadius: cut > 0 ? SCENE_CUT.radius : 0,
          borderTopRightRadius: cut > 0 ? SCENE_CUT.radius : 0,
        },
      ]}
    >
      <View style={{ position: 'absolute', top: -cut, left: 0, width, height }}>
        <SvgXml xml={xml} width={width} height={height} />
        <SceneMotion scene={scene} scale={width / SCENE_BOARD.width} />
        {children}
      </View>
    </View>
  );
}
