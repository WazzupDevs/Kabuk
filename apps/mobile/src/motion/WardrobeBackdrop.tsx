import { useRef, useState } from 'react';
import {
  type StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import Reanimated, { type AnimatedStyle } from 'react-native-reanimated';

import { CachedSvg } from '@/components/CachedSvg';
import { WARDROBE, type WardrobeLook, wardrobeRoom, wardrobeSvg } from '@/theme/wardrobeScene';

// Kapsülünü süsle's ground (tuval "Kapsül süsle çekmece", M1 Gardırop içi; the owner's call, 11
// Aralık): the room's wall behind the whole screen and, on it, the open wardrobe as one still
// picture (theme/wardrobeScene.ts), as wide as the screen, set so that its floor is under the
// capsule's feet. Nothing in it moves; it fades as the drawer comes up and the capsule leaves it
// for the room over the drawer.
export function WardrobeBackdrop({
  look,
  feetY,
  fade,
}: {
  look: WardrobeLook;
  // The capsule's feet, down the window; null until the screen has measured where its stage is.
  feetY: number | null;
  fade: StyleProp<AnimatedStyle<ViewStyle>>;
}) {
  const { width } = useWindowDimensions();
  const self = useRef<View>(null);
  // The ground's own top in the window.
  const [top, setTop] = useState<number | null>(null);
  const unit = width / WARDROBE.width;
  const height = WARDROBE.height * unit;
  return (
    <View
      ref={self}
      onLayout={() =>
        self.current?.measureInWindow((_x, y) => {
          if (Number.isFinite(y)) setTop(Math.round(y));
        })
      }
      style={[StyleSheet.absoluteFill, { backgroundColor: wardrobeRoom(look) }]}
      pointerEvents="none"
    >
      {feetY === null || top === null ? null : (
        <Reanimated.View
          style={[
            {
              position: 'absolute',
              left: 0,
              top: feetY - top - WARDROBE.feetY * unit,
              width,
              height,
            },
            fade,
          ]}
        >
          <CachedSvg xml={wardrobeSvg(look)} width={width} height={height} />
        </Reanimated.View>
      )}
    </View>
  );
}
