import { CAPSULE_MARKS, type CapsuleMark } from '@shared/capsuleMarks.ts';
import { useMutation } from '@tanstack/react-query';
import { View } from 'react-native';
import { create } from 'zustand';

import { Btn, T } from '@/aura/kit';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { friendsApi } from '@/lib/api';
import { useFeature } from '@/lib/features';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { KIT } from '@/theme/auraKit';
import { SPACING } from '@/theme/tokens';

// Kanki izleri (deneme özelliği `capsule_marks`): under a person of Masa bitti, the four kind
// words; one press leaves one, for good. The other side never learns who left it (the totals show
// on their own profile only, from the next day). What this phone left stays here while the app
// runs; the server answers the same whatever happens, so nothing more is known.
const useGiven = create<Record<string, CapsuleMark>>(() => ({}));

export function MarkChips({ historyId, alias }: { historyId: string; alias: string }) {
  const on = useFeature('capsule_marks');
  const given = useGiven((s) => s[historyId]);
  const send = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (mark: CapsuleMark) => friendsApi.mark(historyId, mark),
    onSuccess: (_data, mark) => useGiven.setState({ [historyId]: mark }),
  });
  if (!on) return null;
  if (given) {
    return (
      <View style={{ paddingBottom: KIT.size.liPadY }}>
        <T v="fine">{tr.tableEnd.marks.given(tr.tableEnd.marks.words[given])}</T>
      </View>
    );
  }
  return (
    <View style={{ gap: SPACING[2], paddingBottom: KIT.size.liPadY }}>
      <T v="fine">{tr.tableEnd.marks.ask}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SPACING[2] }}>
        {CAPSULE_MARKS.map((mark) => (
          <Btn
            key={mark}
            sm
            variant="glassy"
            testID={`table-end-mark-${mark}-${alias}`}
            label={tr.tableEnd.marks.words[mark]}
            loading={send.isPending && send.variables === mark}
            disabled={send.isPending}
            onPress={() => send.mutate(mark)}
          />
        ))}
      </View>
      {send.error ? (
        <T v="fine" color={KIT.danger}>
          {errorMessage(send.error)}
        </T>
      ) : null}
    </View>
  );
}
