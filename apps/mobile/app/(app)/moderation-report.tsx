import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { Btn, Glass, T, Tag, useKit } from '@/aura/kit';
import { EmptyState } from '@/components/EmptyState';
import { QUEUE_KEY, reasonLabel, targetLabel } from '@/features/moderation/reportLabels';
import { SettingsPage } from '@/features/settings/SettingsParts';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { moderationApi } from '@/lib/api';
import { confirm } from '@/lib/overlayStore';
import { showToast } from '@/lib/toastStore';
import { useNow } from '@/lib/useNow';
import { RADIUS_SCALE } from '@/theme/auraKit';
import { SPACING } from '@/theme/tokens';
import type { ModerationShowResponse } from '@shared/api/moderation.ts';
import { evidenceMessages, evidenceProfile, reportedWroteNothing } from '@shared/moderation.ts';

type Report = ModerationShowResponse['report'];
type Action = 'hide-report' | 'remove-photo' | 'ban' | 'dismiss';

const PHOTO = 160;

// One report (Atölye moderationQueue, B): its reason, kind and time, what it kept (the messages or
// posts with the reported one marked, the profile's name and bio, the kept photo and cover), then
// what can be done, one under the other: Kaldır, Fotoğrafı kaldır, Kapat, and Ban last and apart.
// Each asks first; done, the queue reads again and the page closes.
export default function ModerationReportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const report = useQuery({
    queryKey: ['moderation', 'report', id],
    queryFn: () => moderationApi.show(id),
    enabled: typeof id === 'string',
  });
  return (
    <SettingsPage title={tr.moderation.reportTitle}>
      {report.isPending ? (
        <EmptyState kind="loading" body={tr.common.loading} />
      ) : report.isError ? (
        <EmptyState
          kind="error"
          body={errorMessage(report.error)}
          error={report.error}
          action={{ label: tr.common.retry, onPress: () => void report.refetch() }}
        />
      ) : (
        <Detail report={report.data.report} />
      )}
    </SettingsPage>
  );
}

function Detail({ report }: { report: Report }) {
  const { c } = useKit();
  const now = useNow(60_000);
  const queryClient = useQueryClient();
  const messages = evidenceMessages(report.messages);
  const profile = evidenceProfile(report.profile);
  const M = tr.moderation;

  const ask = (action: Action, title: string, note: string, label: string, danger: boolean) =>
    confirm({
      title,
      note,
      icon: danger ? 'warn' : 'shield',
      tone: danger ? 'danger' : 'plain',
      confirmLabel: label,
      cancelLabel: tr.common.cancel,
      testID: `moderation-${action}-confirm`,
      onConfirm: async () => {
        await moderationApi.act(action, report.reportId);
        void queryClient.invalidateQueries({ queryKey: QUEUE_KEY });
        showToast(M.done);
        router.back();
      },
    });

  return (
    <View style={{ gap: SPACING[3] }}>
      <View style={{ gap: SPACING[1] }}>
        <T v="h3">{reasonLabel(report.reason)}</T>
        <T v="fine" color={c.muted}>
          {`${targetLabel(report.targetType)} ${tr.common.separator} ${tr.common.ago(report.createdAt, now)}`}
        </T>
      </View>
      <Glass sm pad="pad">
        <View style={{ gap: SPACING[3] }}>
          {messages.map((m, i) => (
            <View key={i} style={{ gap: SPACING[1] }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: SPACING[2] }}>
                {m.from === 'reporter' ? null : (
                  <T v="fine" color={c.muted}>
                    {m.who ?? M.anonymous}
                  </T>
                )}
                {m.reported || m.from === 'reported' ? (
                  <Tag label={M.reportedMark} tone="pink" fit />
                ) : m.from === 'reporter' ? (
                  <Tag label={M.reporterMark} fit />
                ) : null}
              </View>
              <T v="body">{m.text}</T>
            </View>
          ))}
          {reportedWroteNothing(messages) ? (
            <T v="fine" color={c.onDangerSoft}>
              {M.reportedSilent}
            </T>
          ) : null}
          {profile ? (
            <View style={{ gap: SPACING[1] }}>
              <T v="fine" color={c.muted}>
                {M.profile}
              </T>
              {profile.name ? (
                <T v="settingsRow" ink>
                  {profile.name}
                </T>
              ) : null}
              {profile.bio ? <T v="body">{profile.bio}</T> : null}
            </View>
          ) : null}
          {report.photo ? <Kept label={M.photo} uri={report.photo} /> : null}
          {report.cover ? <Kept label={M.cover} uri={report.cover} /> : null}
          {messages.length === 0 && !profile && !report.photo && !report.cover ? (
            <T v="fine" color={c.muted}>
              {M.noEvidence}
            </T>
          ) : null}
        </View>
      </Glass>
      <View style={{ gap: SPACING[2] }}>
        {report.canHide ? (
          <Btn
            block
            testID="moderation-hide"
            label={M.hideReport}
            onPress={() => ask('hide-report', M.hideTitle, M.hideBody, M.hideConfirm, false)}
          />
        ) : null}
        {report.canRemovePhoto ? (
          <Btn
            block
            testID="moderation-remove-photo"
            label={M.removePhoto}
            onPress={() =>
              ask('remove-photo', M.removePhotoTitle, M.removePhotoBody, M.removePhoto, false)
            }
          />
        ) : null}
        <Btn
          block
          variant="glassy"
          testID="moderation-dismiss"
          label={M.dismiss}
          onPress={() => ask('dismiss', M.dismissTitle, M.dismissBody, M.dismiss, false)}
        />
        {report.canBan ? (
          <Btn
            block
            variant="ghost"
            tint={c.onDangerSoft}
            testID="moderation-ban"
            label={M.ban}
            onPress={() => ask('ban', M.banTitle, M.banBody, M.ban, true)}
          />
        ) : null}
      </View>
    </View>
  );
}

function Kept({ label, uri }: { label: string; uri: string }) {
  const { c } = useKit();
  return (
    <View style={{ gap: SPACING[1] }}>
      <T v="fine" color={c.muted}>
        {label}
      </T>
      <Image
        source={{ uri }}
        contentFit="cover"
        style={{ width: PHOTO, height: PHOTO, borderRadius: RADIUS_SCALE[0] }}
      />
    </View>
  );
}
