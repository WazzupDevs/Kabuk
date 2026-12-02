import { Text, View } from 'react-native';

import { useSceneScale } from '@/components/SignupScene';
import { SCENE_CAKE, SCENE_NEON, sceneType } from '@/theme/signupScene';

import { SIGNUP_FONT_SCALE } from './look';

// What a scene shows of what the person types (kayıt tuvali, KayitProto), in the board's
// coordinates.

// KayitProto Ad: the name lights up on the neon sign as it is typed; "Adın" until then. Its size
// falls with its length.
export function NeonName({ name, placeholder }: { name: string; placeholder: string }) {
  const s = useSceneScale();
  const text = name.trim() || placeholder;
  const n = SCENE_NEON;
  const size = Math.max(n.min, Math.min(n.max, n.room / Math.max(4, [...text].length)));
  return (
    <View
      style={{
        position: 'absolute',
        left: n.left * s,
        right: n.right * s,
        top: n.top * s,
        height: n.height * s,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1}
        style={{
          ...sceneType(size * s),
          color: n.ink,
          textShadowColor: n.glow,
          textShadowRadius: n.glowRadius,
          textShadowOffset: { width: 0, height: 0 },
        }}
      >
        {text}
      </Text>
    </View>
  );
}

// KayitProto Doğum: the age as candles on the cake, lit once the date is a date (a "?" until then).
export function CakeAge({ age }: { age: number | null }) {
  const s = useSceneScale();
  const c = SCENE_CAKE;
  const digits = age === null ? ['?'] : String(age).split('');
  return (
    <View
      style={{
        position: 'absolute',
        left: c.left * s,
        width: c.width * s,
        top: c.top * s,
        height: c.height * s,
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'center',
        gap: c.gap * s,
      }}
    >
      {digits.map((d, i) => (
        <View key={`${i}${d}`} style={{ alignItems: 'center' }}>
          <View
            style={{
              width: c.flame.w * s,
              height: c.flame.h * s,
              borderTopLeftRadius: c.flame.top * s,
              borderTopRightRadius: c.flame.top * s,
              borderBottomLeftRadius: c.flame.bottom * s,
              borderBottomRightRadius: c.flame.bottom * s,
              backgroundColor: c.flame.colour,
              opacity: age === null ? 0 : 1,
            }}
          />
          <Text
            maxFontSizeMultiplier={SIGNUP_FONT_SCALE}
            style={{
              ...sceneType(c.digit * s, c.digitLine / c.digit),
              color: c.colours[i % c.colours.length],
              textShadowColor: c.outline,
              textShadowRadius: 3,
              textShadowOffset: { width: 0, height: 0 },
            }}
          >
            {d}
          </Text>
        </View>
      ))}
    </View>
  );
}
