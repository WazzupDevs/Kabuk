import { groupHistory, historyDay, historySessions } from '@shared/activities.ts';
import { useLocalSearchParams } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';

import { T } from '@/aura/kit';
import { EmptyState } from '@/components/EmptyState';
import { useLoaderHold } from '@/components/Loader';
import { HistoryFace, Thumb } from '@/features/activities/HistoryParts';
import {
  HistoryActions,
  HistoryAddHint,
  useHistoryActions,
} from '@/features/friends/historyActions';
import { useHistoryFriends, useHistoryPhotos, usePlayHistory } from '@/features/friends/queries';
import { SettingsPage } from '@/features/settings/SettingsParts';
import { errorMessage } from '@/i18n/errors';
import { historyConcept, tr } from '@/i18n/tr';
import { useNow } from '@/lib/useNow';
import { ACTIVITIES as A } from '@/theme/activities';
import { KIT } from '@/theme/auraKit';
import { FLAT } from '@/theme/flatLists';
import { NARROW_SCREEN, SPACING } from '@/theme/tokens';

// A game of Aktiviteler → Geçmiş (GecmisMasa; a page, not a sheet: the owner's call, 6 Aralık, the
// person's "Diğer" opens its own sheet over it): the game's name on the bar with the day and time and
// how many sat there under it, its picture, the note, then each person at that table (MASADAKİLER)
// as they sat (rule 4) with what can be done.
export default function HistoryGameScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const history = usePlayHistory();
  const friends = useHistoryFriends();
  const photos = useHistoryPhotos(!!history.data && history.data.length > 0);
  const { act, openMenu, sheets } = useHistoryActions();
  const now = useNow(60_000);
  const today = new Date(now);
  // Side by side the name and its actions do not fit at 320 dp with the largest text.
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < NARROW_SCREEN * Math.max(1, fontScale);
  const loading = useLoaderHold(history.isPending);

  const session =
    history.data && !loading
      ? (groupHistory(history.data, today)
          .flatMap((group) => historySessions(group.rows))
          .find((x) => x.key === key) ?? null)
      : null;
  const concept = session ? historyConcept(session.first.concept) : null;

  return (
    <SettingsPage
      title={concept ? tr.activities.game(concept) : tr.activities.history}
      sub={
        session
          ? tr.activities.sheetNote(
              tr.activities.whenFull(
                session.first.played_at,
                historyDay(session.first.played_at, today),
              ),
              session.people.length,
            )
          : undefined
      }
    >
      {history.isPending || loading ? (
        <EmptyState kind="loading" inPage body={tr.common.loading} />
      ) : history.isError && !history.data ? (
        <EmptyState
          kind="error"
          inPage
          body={errorMessage(history.error)}
          error={history.error}
          action={{
            label: tr.common.retry,
            onPress: () => void history.refetch(),
            loading: history.isRefetching,
          }}
        />
      ) : !session || !concept ? (
        <EmptyState
          kind="empty"
          riso="history"
          inPage
          title={tr.activities.noHistory}
          body={tr.friends.noHistory}
        />
      ) : (
        <View>
          <View style={{ marginBottom: SPACING[3] }}>
            <Thumb concept={concept} side={A.sheet.art} radius={A.sheet.artRadius} />
          </View>
          <HistoryAddHint records={session.people} />
          <View style={{ marginTop: FLAT.game.labelTop, marginBottom: FLAT.game.labelBottom }}>
            <T v="sectionHead" accessibilityRole="header">
              {tr.activities.atTable}
            </T>
          </View>
          {session.people.map((record) => (
            <View
              key={record.id}
              style={{ minHeight: FLAT.person.height, justifyContent: 'center' }}
            >
              <HistoryActions
                record={record}
                friend={friends.data?.get(record.id)}
                act={act}
                narrow={narrow}
                row={{
                  lead: (
                    <HistoryFace
                      name={record.other_alias}
                      look={record.other_look}
                      photoUrl={photos.data?.get(record.id) ?? null}
                    />
                  ),
                  // One line, smaller where it does not fit: at 360 dp the name broke in its middle
                  // (docs/denetim/pano-fark-2026-11.md → PF-27).
                  title: (
                    <T v="body" strong ink lines={1} fit>
                      {record.other_alias}
                    </T>
                  ),
                }}
                onMore={() => openMenu(record.id)}
              />
            </View>
          ))}
          {act.isError ? (
            <T v="fine" color={KIT.danger}>
              {errorMessage(act.error)}
            </T>
          ) : null}
        </View>
      )}
      {sheets}
    </SettingsPage>
  );
}
