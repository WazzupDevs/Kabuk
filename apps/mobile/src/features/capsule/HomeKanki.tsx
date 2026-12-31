import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { useProfile } from '@/features/account/useProfile';
import { useProfileView } from '@/features/profile/queries';
import { SettingsPageRow } from '@/features/settings/SettingsParts';
import { tr } from '@/i18n/tr';
import { reportError } from '@/lib/errorReporting';
import { useFeature } from '@/lib/features';
import { confirm } from '@/lib/overlayStore';
import { SETTINGS } from '@/theme/settings';

import { canPinKanki, drawHomeKanki, hasHomeWidget, pinKanki, setHomeWidgetOn } from './homeWidget';

// After the app's start is over: the phone's own "off" list is read by then (lib/features.ts), and
// drawing the pictures takes nothing from the first screens.
const AFTER_MS = 4000;

// Ana ekranda kanki (deneme özelliği `home_widget`, docs/SPEC_V4.md §4.AJ): keeps the phone's
// widget on or off with the flag and its pictures those of the own look. Draws nothing.
export function HomeKanki() {
  return hasHomeWidget ? <Keeper /> : null;
}

function Keeper() {
  const on = useFeature('home_widget');
  useEffect(() => {
    const timer = setTimeout(() => setHomeWidgetOn(on), AFTER_MS);
    return () => clearTimeout(timer);
  }, [on]);
  return on ? <Pictures /> : null;
}

function Pictures() {
  const own = useProfile();
  const look = useProfileView(own.data?.public_id, true).data?.capsuleLook ?? null;
  useEffect(() => {
    if (!look) return undefined;
    let live = true;
    const timer = setTimeout(() => {
      drawHomeKanki(look, () => live).catch(reportError);
    }, AFTER_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [look]);
  return null;
}

// Ayarlar's row: what the widget says about the person first, then Android's own question.
export function HomeKankiRow() {
  const on = useFeature('home_widget');
  const [can] = useState(canPinKanki);
  if (!on || !can) return null;
  return (
    <View style={{ marginTop: SETTINGS.signOut.top }}>
      <SettingsPageRow
        testID="settings-home-kanki"
        icon="sparkles"
        label={tr.homeWidget.add}
        chevron={false}
        onPress={() =>
          confirm({
            title: tr.homeWidget.askTitle,
            note: tr.homeWidget.askNote,
            icon: 'sparkles',
            tone: 'plain',
            confirmLabel: tr.homeWidget.confirm,
            cancelLabel: tr.common.cancel,
            testID: 'home-kanki-add',
            onConfirm: () => {
              setHomeWidgetOn(true);
              pinKanki();
            },
          })
        }
      />
    </View>
  );
}
