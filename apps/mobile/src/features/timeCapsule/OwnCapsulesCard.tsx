import { router } from 'expo-router';
import { View } from 'react-native';

import { CapIcon } from '@/aura/CapIcon';
import { Glass, T, Tag, useKit } from '@/aura/kit';
import { tr } from '@/i18n/tr';
import { Tap } from '@/motion';
import { KIT } from '@/theme/auraKit';
import { SPACING } from '@/theme/tokens';

import { useOwnCapsules } from './queries';

// The way to "Kapsüllerin" on the own profile's capsule tab (deneme özelliği `time_capsule`), so the
// answers are read away from the venue too. Nothing before the first capsule, while it loads, on an
// error or with the flag off.
export function OwnCapsulesCard({ gap }: { gap: number }) {
  const { c } = useKit();
  const list = useOwnCapsules().data ?? [];
  if (list.length === 0) return null;
  const fresh = list.reduce((sum, capsule) => sum + capsule.fresh, 0);
  return (
    <Tap
      testID="profile-time-capsules"
      accessibilityLabel={tr.timeCapsule.mineRow}
      onPress={() => router.push('/time-capsule/mine')}
      style={{ marginTop: gap }}
    >
      <Glass pad="pad" style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING[3] }}>
        <View style={{ flex: 1, minWidth: 0, gap: SPACING[1] }}>
          <T v="h3">{tr.timeCapsule.mineRow}</T>
          <T v="fine">{tr.timeCapsule.mineRowNote(list.length)}</T>
        </View>
        {fresh > 0 ? <Tag tone="pink" label={tr.timeCapsule.freshAnswers(fresh)} /> : null}
        <CapIcon name="forward" color={c.muted} size={KIT.size.iconSm} />
      </Glass>
    </Tap>
  );
}
