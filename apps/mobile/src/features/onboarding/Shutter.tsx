import { Text, View } from 'react-native';

import { CapIcon } from '@/aura/CapIcon';
import { Btn } from '@/aura/kit';
import { Tap } from '@/motion/Tap';
import { SCENE_SHUTTER } from '@/theme/signupScene';
import { SIGNUP_TYPE } from '@/theme/signup';
import { useTheme } from '@/theme/ThemeProvider';

import { SIGNUP_FONT_SCALE, useSignupLook } from './look';

type Side = { label: string; onPress: () => void; testID: string };

// KayitProto Fotoğraf: the camera's line at the step's foot. The shutter in the middle ("Fotoğraf
// ekle"; with a photo the green "Bitir"), its words under it, and under them the quiet choice as a
// plain text button at the kit's size ("Fotoğrafsız bitir", or "Fotoğrafı değiştir").
export function Shutter({ main, side, done }: { main: Side; side: Side; done: boolean }) {
  const { scheme } = useTheme();
  const look = useSignupLook();
  const sh = SCENE_SHUTTER;
  const tone = sh[scheme];
  return (
    <View style={{ alignItems: 'center', gap: sh.labelGap }}>
      <Tap
        testID={main.testID}
        accessibilityRole="button"
        accessibilityLabel={main.label}
        onPress={main.onPress}
        style={{
          width: sh.size,
          height: sh.size,
          borderRadius: sh.size / 2,
          borderWidth: sh.ring,
          borderColor: done ? tone.face : tone.ring,
          backgroundColor: done ? sh.done : tone.face,
          padding: sh.inner,
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: done ? sh.doneShadow : sh.shadow,
        }}
      >
        {done ? (
          <CapIcon name="check" size={sh.check} color={sh.onDone} />
        ) : (
          <View
            style={{
              alignSelf: 'stretch',
              flex: 1,
              borderRadius: sh.size,
              backgroundColor: tone.core,
            }}
          />
        )}
      </Tap>
      <Text
        maxFontSizeMultiplier={SIGNUP_FONT_SCALE}
        style={[SIGNUP_TYPE.label, { color: look.ink }]}
      >
        {main.label}
      </Text>
      <Btn variant="ghost" testID={side.testID} label={side.label} onPress={side.onPress} />
    </View>
  );
}
