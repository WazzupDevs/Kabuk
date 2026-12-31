import { cleanSiteCode, SITE_CODE_LENGTH, siteKankiLook } from '@shared/siteKanki.ts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Btn, T } from '@/aura/kit';
import { CodeInput } from '@/components/CodeInput';
import { LookAvatar } from '@/components/LookAvatar';
import { Sheet } from '@/components/Sheet';
import { useLookDraft } from '@/features/capsule/draft';
import { code as lookCode, parse } from '@/features/capsule/look';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { profileApi } from '@/lib/api';
import { useFeature } from '@/lib/features';
import { haptic } from '@/lib/haptics';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { KIT } from '@/theme/auraKit';
import { SITE_KANKI_SHEET } from '@/theme/siteKanki';
import { SPACING } from '@/theme/tokens';

import { profileViewKeys } from './queries';

// "Siteden kanki kodum var" (deneme özelliği `site_kanki`, docs/decisions/site-kanki.md): the kanki
// made on skall.world, brought by its code. The code is the look itself (pure/siteKanki.ts); nothing
// is asked of the server until the look is saved, as any other look is (`profile/save-look`).
// In sign-up (`start`) it becomes the capsule at once; on the profile it is only tried on: Süsle
// opens with it as the draft and Kaydet there keeps it, so the present capsule is not lost.
export function SiteKankiEntry({ start = false }: { start?: boolean }) {
  const on = useFeature('site_kanki');
  const [open, setOpen] = useState(false);
  const [came, setCame] = useState<string | null>(null);
  if (!on) return null;
  return (
    <View style={{ alignItems: 'flex-start', marginTop: start ? SPACING[1] : SPACING[4] }}>
      {came ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING[3] }}>
          <LookAvatar
            look={came}
            size={SITE_KANKI_SHEET.came}
            accessibilityLabel={tr.siteKanki.preview}
          />
          <T v="fine" ink>
            {tr.siteKanki.came}
          </T>
        </View>
      ) : (
        <Btn
          sm
          variant="glassy"
          testID="site-kanki-open"
          label={tr.siteKanki.open}
          onPress={() => setOpen(true)}
        />
      )}
      <SiteKankiSheet
        visible={open}
        start={start}
        onClose={() => setOpen(false)}
        onCame={(look) => setCame(look)}
      />
    </View>
  );
}

function SiteKankiSheet({
  visible,
  start,
  onClose,
  onCame,
}: {
  visible: boolean;
  start: boolean;
  onClose: () => void;
  onCame: (look: string) => void;
}) {
  const [typed, setTyped] = useState('');
  const queryClient = useQueryClient();
  const setDraft = useLookDraft((d) => d.set);
  const brought = siteKankiLook(typed);
  const look = brought === null ? null : lookCode(parse(brought));
  const wrong = typed.length === SITE_CODE_LENGTH && look === null;
  const save = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (next: string) => profileApi.saveLook(next, []),
    onSuccess: (_answer, next) => {
      haptic('accountReady');
      void queryClient.invalidateQueries({ queryKey: profileViewKeys.all });
      onCame(next);
      onClose();
    },
  });
  const use = () => {
    if (!look) return;
    if (start) {
      save.mutate(look);
      return;
    }
    setDraft(parse(look));
    onClose();
    router.push('/profile/capsule');
  };
  return (
    <Sheet
      visible={visible}
      onClose={save.isPending ? undefined : onClose}
      title={tr.siteKanki.title}
    >
      <View style={{ gap: SPACING[4] }}>
        <T v="body">{tr.siteKanki.body}</T>
        <CodeInput
          testID="site-kanki-code"
          accessibilityLabel={tr.siteKanki.field}
          value={typed}
          length={SITE_CODE_LENGTH}
          onChangeText={(text) => {
            save.reset();
            setTyped(cleanSiteCode(text));
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          error={wrong ? tr.siteKanki.wrong : null}
        />
        {look ? (
          <View style={{ alignItems: 'center', gap: SPACING[2] }}>
            <LookAvatar
              look={look}
              size={SITE_KANKI_SHEET.preview}
              accessibilityLabel={tr.siteKanki.preview}
            />
            <T v="body" center>
              {tr.siteKanki.found}
            </T>
          </View>
        ) : null}
        {save.isError ? (
          <T v="fine" color={KIT.danger}>
            {errorMessage(save.error)}
          </T>
        ) : null}
        <Btn
          block
          testID="site-kanki-use"
          label={start ? tr.siteKanki.start : tr.siteKanki.tryOn}
          disabled={!look}
          loading={save.isPending}
          onPress={use}
        />
      </View>
    </Sheet>
  );
}
