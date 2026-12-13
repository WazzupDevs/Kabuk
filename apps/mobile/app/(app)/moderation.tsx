import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';

import { CapIcon } from '@/aura/CapIcon';
import { Li, T, useKit } from '@/aura/kit';
import { EmptyState } from '@/components/EmptyState';
import { QUEUE_KEY, reasonLabel, targetLabel } from '@/features/moderation/reportLabels';
import { Group, Lede, listArea, SettingsPage } from '@/features/settings/SettingsParts';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { moderationApi } from '@/lib/api';
import { useNow } from '@/lib/useNow';
import { SETTINGS } from '@/theme/settings';
import { SPACING } from '@/theme/tokens';

// Şikayetler (docs/SPEC_V4.md §4.AF; Atölye moderationQueue, B, the owner's choice, 13 Aralık): the
// open reports, oldest first, a short row each (reason, kind, how long ago); a row opens the report
// (moderation-report). Only a moderator reaches it (Ayarlar shows the row to them alone); for anyone
// else the server answers forbidden. Rule 4: a row names the report, never a person.
export default function ModerationQueueScreen() {
  const { c } = useKit();
  const now = useNow(60_000);
  const reports = useQuery({ queryKey: QUEUE_KEY, queryFn: () => moderationApi.queue() });
  const list = reports.data?.reports ?? [];
  return (
    <SettingsPage list title={tr.moderation.queueTitle}>
      <Lede>{tr.moderation.queueNote}</Lede>
      <View style={listArea(!reports.isSuccess || list.length === 0)}>
        {reports.isPending ? (
          <EmptyState kind="loading" body={tr.common.loading} />
        ) : reports.isError ? (
          <EmptyState
            kind="error"
            body={errorMessage(reports.error)}
            error={reports.error}
            action={{ label: tr.common.retry, onPress: () => void reports.refetch() }}
          />
        ) : list.length === 0 ? (
          <EmptyState
            kind="empty"
            settings
            title={tr.moderation.queueEmptyTitle}
            body={tr.moderation.queueEmptyBody}
          />
        ) : (
          <Group hairIn={0}>
            {list.map((r) => (
              <Li
                key={r.reportId}
                testID="moderation-report-row"
                onPress={() =>
                  router.push({ pathname: '/moderation-report', params: { id: r.reportId } })
                }
                padX={0}
                gap={SETTINGS.row.gap}
                minHeight={SETTINGS.row.height}
              >
                <View style={{ flex: 1, gap: SPACING[0.5] }}>
                  <T v="settingsRow" ink>
                    {reasonLabel(r.reason)}
                  </T>
                  <T v="fine" color={c.muted}>
                    {`${targetLabel(r.targetType)} ${tr.common.separator} ${tr.common.ago(r.createdAt, now)}`}
                  </T>
                </View>
                <CapIcon name="forward" color={c.muted} size={SETTINGS.row.chevron} />
              </Li>
            ))}
          </Group>
        )}
      </View>
    </SettingsPage>
  );
}
