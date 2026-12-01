import { StyleSheet, View } from 'react-native';

import { KIT } from '@/theme/auraKit';
import { FACE_PATTERN } from '@/theme/waits';

// The face's pattern (OrtHepsi 7A): two faint white capsules turned across its corners.
export function FacePattern({ side }: { side: number }) {
  const k = side / FACE_PATTERN.box;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {FACE_PATTERN.caps.map((c, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: c.x * k,
            top: c.y * k,
            width: c.w * k,
            height: c.h * k,
            borderRadius: (c.w * k) / 2,
            backgroundColor: KIT.white,
            opacity: FACE_PATTERN.opacity,
            transform: [{ rotate: FACE_PATTERN.rotate }],
          }}
        />
      ))}
    </View>
  );
}
