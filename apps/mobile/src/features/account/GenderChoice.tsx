import { GENDERS, type Gender } from '@shared/gender.ts';
import { Pressable, Text, View } from 'react-native';

import { SIGNUP_FONT_SCALE, useSignupLook } from '@/features/onboarding/look';
import { tr } from '@/i18n/tr';
import { haptic } from '@/lib/haptics';
import { SIGNUP, SIGNUP_TYPE } from '@/theme/signup';

type Props = {
  value: Gender | null;
  onChange: (gender: Gender) => void;
  disabled?: boolean;
};

// "Cinsiyetin" (docs/SPEC_V3.md §23.D; yeni arayüz tuvali, KayitCinsiyet `.cr.big`): three rows on
// the ground with a hairline between them, each a 24 radio and the option (the gender does not decide how a
// person sits at a table, Y-02). Shown to nobody, set once (rule 12).
export function GenderChoice({ value, onChange, disabled }: Props) {
  const look = useSignupLook();
  const R = SIGNUP.row;
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={tr.signup.genderLabel}
      style={{ marginTop: SIGNUP.row.listTop - SIGNUP.titleGap }}
    >
      {GENDERS.map((gender, i) => {
        const selected = value === gender;
        return (
          <Pressable
            key={gender}
            testID={`gender-${gender}`}
            accessibilityRole="radio"
            accessibilityLabel={tr.signup.genders[gender]}
            accessibilityState={{ selected, disabled: !!disabled }}
            disabled={disabled}
            onPress={() => {
              if (!selected) haptic('selection');
              onChange(gender);
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: R.gap,
              minHeight: R.big,
              opacity: disabled ? 0.4 : 1,
            }}
          >
            {i > 0 ? (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 0,
                  left: R.hairIn,
                  right: 0,
                  borderTopWidth: 1,
                  borderTopColor: look.hair,
                }}
              />
            ) : null}
            <View
              style={{
                width: R.mark,
                height: R.mark,
                borderRadius: R.mark / 2,
                boxShadow: `inset 0px 0px 0px ${selected ? R.radioOn : 2}px ${
                  selected ? look.markOn : look.markLine
                }`,
              }}
            />
            <View style={{ flex: 1 }}>
              <Text
                maxFontSizeMultiplier={SIGNUP_FONT_SCALE}
                style={[SIGNUP_TYPE.rowTitle, { color: look.ink }]}
              >
                {tr.signup.genders[gender]}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
