import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';

import { Glass, T, Tag } from '@/aura/kit';
import { tr } from '@/i18n/tr';
import { friendsApi } from '@/lib/api';
import { useFeature } from '@/lib/features';
import { SPACING } from '@/theme/tokens';

// Kanki izleri (deneme özelliği `capsule_marks`): on the own profile's capsule tab only, under the
// ticket, the kind words others left on this person's seats, as totals of the days before today.
// Nobody else sees them, and nothing says who left one. Nothing while the flag is off, while it
// loads, on an error or before the first mark.
export function OwnMarks({ gap }: { gap: number }) {
  const on = useFeature('capsule_marks');
  const marks = useQuery({
    queryKey: ['capsuleMarks', 'own'],
    enabled: on,
    staleTime: 600_000,
    queryFn: async () => (await friendsApi.marks()).marks,
  });
  const list = marks.data ?? [];
  if (!on || list.length === 0) return null;
  return (
    <Glass pad="pad" style={{ marginTop: gap, gap: SPACING[3] }} testID="own-marks">
      <View style={{ gap: SPACING[1] }}>
        <T v="h3">{tr.profile.marks.title}</T>
        <T v="fine">{tr.profile.marks.note}</T>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING[2] }}>
        {list.map(({ mark, total }, i) => (
          <Tag
            key={mark}
            tone={i === 0 ? 'purple' : 'glassy'}
            label={tr.profile.marks.item(tr.tableEnd.marks.words[mark], total)}
          />
        ))}
      </View>
    </Glass>
  );
}
