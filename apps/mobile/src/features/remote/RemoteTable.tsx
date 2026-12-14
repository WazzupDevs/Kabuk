import { readRemoteMatch, type RemoteMatch } from '@shared/remoteTable.ts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';

import { Btn, Glass, T } from '@/aura/kit';
import { TableIcon } from '@/features/rooms/TableIcon';
import { useBroadcast } from '@/features/rooms/useBroadcast';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { remoteApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { supabase } from '@/lib/supabase';
import { KIT } from '@/theme/auraKit';
import { SPACING } from '@/theme/tokens';

// Uzak Masa (deneme özelliği remote_table; docs/SPEC_V4.md §4.AH): the table's remote state, its
// card on the table screen and the owner's three presses. The other table is only its name, icon
// and phone count, "Başka bir mekandan".

export const remoteKeys = {
  all: (roomId: string) => ['remoteMatch', roomId] as const,
};

// Read again when the table's row changes (`version`: its last_activity_at; a match made or ended
// touches both tables) and, for the guest, whenever the host's game moves (match:{id}, data-free).
export function useRemoteMatch(roomId: string, enabled: boolean, version: string | undefined) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: [...remoteKeys.all(roomId), version ?? ''],
    enabled,
    placeholderData: (previous) => previous,
    queryFn: async (): Promise<RemoteMatch> => {
      const { data, error } = await supabase.rpc('remote_match_for', { target_room_id: roomId });
      if (error) throw error;
      return readRemoteMatch(data);
    },
  });
  const match = enabled ? query.data : undefined;
  useBroadcast(match?.state === 'matched' ? `match:${match.matchId}` : null, 'state', () => {
    void queryClient.invalidateQueries({ queryKey: remoteKeys.all(roomId) });
  });
  return match ?? { state: 'none' as const };
}

export function useRemoteActions(roomId: string) {
  const queryClient = useQueryClient();
  const settle = () => void queryClient.invalidateQueries({ queryKey: remoteKeys.all(roomId) });
  const search = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => remoteApi.search(roomId),
    onSettled: settle,
  });
  const cancel = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => remoteApi.cancel(roomId),
    onSettled: settle,
  });
  const start = useMutation({
    meta: FEEL_ERROR,
    mutationFn: () => remoteApi.start(roomId),
    onSettled: settle,
  });
  return { search, cancel, start };
}

// The card under the table's head: searching (with the owner's stop), or the opponent table with
// the owner's start, or the running game to look in again.
export function RemoteCard({
  match,
  owner,
  actions,
  onRejoin,
}: {
  match: RemoteMatch;
  owner: boolean;
  actions: ReturnType<typeof useRemoteActions>;
  onRejoin: (() => void) | null;
}) {
  const error = actions.search.error ?? actions.cancel.error ?? actions.start.error;
  if (match.state === 'none') {
    return error ? (
      <T v="fine" color={KIT.danger}>
        {errorMessage(error)}
      </T>
    ) : null;
  }
  if (match.state === 'searching') {
    return (
      <Glass pad="pad" testID="remote-searching" style={{ gap: SPACING[2] }}>
        <T v="h3">{tr.remote.searching}</T>
        <T v="note">{tr.remote.searchingBody}</T>
        {error ? (
          <T v="fine" color={KIT.danger}>
            {errorMessage(error)}
          </T>
        ) : null}
        {owner ? (
          <Btn
            sm
            variant="glassy"
            icon="close"
            testID="remote-stop"
            label={tr.remote.stop}
            loading={actions.cancel.isPending}
            onPress={() => actions.cancel.mutate()}
          />
        ) : null}
      </Glass>
    );
  }
  const o = match.opponent;
  return (
    <Glass pad="pad" testID="remote-matched" style={{ gap: SPACING[3] }}>
      <T v="h3">{match.playing ? tr.remote.playing : tr.remote.matched}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: KIT.size.rowGap }}>
        <TableIcon icon={o.icon} size="lobby" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <T v="h3" ink>
            {o.name ?? tr.remote.unnamed}
          </T>
          <T v="note">{`${tr.remote.elsewhere} · ${tr.remote.phones(o.phones)}`}</T>
        </View>
      </View>
      {match.playing ? null : <T v="note">{tr.remote.teams}</T>}
      {error ? (
        <T v="fine" color={KIT.danger}>
          {errorMessage(error)}
        </T>
      ) : null}
      {match.playing && onRejoin ? (
        <Btn sm testID="remote-rejoin" label={tr.remote.rejoin} onPress={onRejoin} />
      ) : null}
      {!match.playing && owner ? (
        <Btn
          sm
          testID="remote-start"
          label={tr.remote.start}
          loading={actions.start.isPending}
          onPress={() => actions.start.mutate()}
        />
      ) : null}
      {!match.playing && !owner ? <T v="fine">{tr.remote.waitOwner}</T> : null}
    </Glass>
  );
}
