import { Redirect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { Btn } from '@/aura/kit';
import { SeamPlay } from '@/features/seam/SeamPlay';
import { useServerClock } from '@/features/seam/useServerClock';
import { Eyebrow, Note, NOTES, SettingsPage } from '@/features/settings/SettingsParts';
import { tr } from '@/i18n/tr';
import { useFeature } from '@/lib/features';
import type { SeamSide } from '@/lib/seamScene';
import { SPACING } from '@/theme/tokens';

// Telefondan telefona (deneme özelliği phone_to_phone, docs/decisions/deneme-ozellikleri.md): two
// phones side by side draw one scene. Opened from Ayarlar → Test sürümü; no table, nothing is sent
// from one phone to the other, each only sets its clock by the server's.
export default function PhoneToPhoneScreen() {
  const on = useFeature('phone_to_phone');
  return on ? <PhoneToPhone /> : <Redirect href="/" />;
}

function PhoneToPhone() {
  const clock = useServerClock();
  const [side, setSide] = useState<SeamSide | null>(null);
  const close = useCallback(() => setSide(null), []);
  const S = tr.settings.seam;
  const syncing = clock.state === 'syncing';
  const ready = clock.state === 'ready' && clock.fit !== null;

  if (side && clock.fit) return <SeamPlay side={side} offset={clock.fit.offset} onClose={close} />;
  return (
    <SettingsPage title={S.title}>
      <View testID="phone-to-phone">
        <Eyebrow label={S.stepsTitle} />
        <View style={NOTES}>
          {S.steps.map((step, i) => (
            <Note key={step}>{`${i + 1}. ${step}`}</Note>
          ))}
        </View>
        <Eyebrow label={S.sideTitle} />
        {ready || syncing ? (
          <View style={{ flexDirection: 'row', gap: SPACING[3] }}>
            {(['left', 'right'] as const).map((which) => (
              <View key={which} style={{ flex: 1 }}>
                <Btn
                  block
                  label={S[which]}
                  testID={`seam-${which}`}
                  disabled={!ready}
                  onPress={() => setSide(which)}
                />
              </View>
            ))}
          </View>
        ) : (
          <Btn block label={S.retry} testID="seam-retry" onPress={clock.retry} />
        )}
        <View style={NOTES}>
          <Note>
            {ready && clock.fit
              ? S.ready(Math.ceil(clock.fit.margin))
              : syncing
                ? S.syncing
                : clock.state === 'old'
                  ? S.old
                  : S.failed}
          </Note>
        </View>
      </View>
    </SettingsPage>
  );
}
