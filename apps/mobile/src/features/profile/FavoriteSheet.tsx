import type { Favorites } from '@shared/api/profile.ts';
import { type FavoriteKind, MEDIA_QUERY_MIN, type MediaHit } from '@shared/favorites.ts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { CapIcon } from '@/aura/CapIcon';
import { T, useKit } from '@/aura/kit';
import { EmptyState } from '@/components/EmptyState';
import { SearchField } from '@/components/Field';
import { Loader } from '@/components/Loader';
import { Sheet } from '@/components/Sheet';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { profileApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { Tap } from '@/motion';
import { KIT } from '@/theme/auraKit';
import { FAVORITES } from '@/theme/favorites';
import { ICON, SPACING } from '@/theme/tokens';

import { FavoriteThumb } from './Favorites';
import { profileViewKeys } from './queries';

const F = FAVORITES;
const T_ = tr.profile.favorites;

// "Film seç" / "Şarkı seç" (tuval profilfilm, FilmSec; docs/SPEC_V4.md §4.AH): the search field,
// searched 300 ms after the last letter from 2 letters on, the results (picture, name, the year or
// the artist; the current pick ticked) and the source's small line at the foot. A pick is saved at
// once (`set-favorite`), the profile read again and the sheet closed. `kind` null: closed.
export function FavoriteSheet({
  kind,
  current,
  onClose,
}: {
  kind: FavoriteKind | null;
  current: Favorites | undefined;
  onClose: () => void;
}) {
  // The last kind it was opened for: kept while it slides away; a new opening starts empty.
  const [shown, setShown] = useState<FavoriteKind | null>(kind);
  const [query, setQuery] = useState('');
  if (kind !== null && kind !== shown) {
    setShown(kind);
    setQuery('');
  }
  const k = kind ?? shown ?? 'film';
  const queryClient = useQueryClient();
  const pick = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (id: number) => profileApi.setFavorite(k, id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: profileViewKeys.all });
      onClose();
    },
  });
  const busy = pick.isPending;
  return (
    <Sheet
      visible={kind !== null}
      onClose={busy ? undefined : onClose}
      title={k === 'film' ? T_.pickFilm : T_.pickSong}
      top={F.sheetTop}
      footer={
        <View style={{ paddingTop: F.sourceTop }}>
          <T v="favSource" center>
            {k === 'film' ? T_.sourceFilm : T_.sourceSong}
          </T>
        </View>
      }
    >
      <SearchField
        testID="favorite-search"
        value={query}
        onChangeText={setQuery}
        placeholder={k === 'film' ? T_.searchFilm : T_.searchSong}
      />
      {pick.isError ? (
        <T v="fine" color={KIT.danger}>
          {errorMessage(pick.error)}
        </T>
      ) : null}
      <Results
        kind={k}
        query={query}
        current={current}
        pickingId={busy ? (pick.variables ?? null) : null}
        onPick={(id) => {
          if (!busy) pick.mutate(id);
        }}
      />
    </Sheet>
  );
}

// The query once the typing has rested (300 ms).
function useRested(value: string): string {
  const [rested, setRested] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setRested(value), F.searchDelayMs);
    return () => clearTimeout(timer);
  }, [value]);
  return rested;
}

function Results({
  kind,
  query,
  current,
  pickingId,
  onPick,
}: {
  kind: FavoriteKind;
  query: string;
  current: Favorites | undefined;
  pickingId: number | null;
  onPick: (id: number) => void;
}) {
  const q = useRested(query.trim());
  const ready = [...q].length >= MEDIA_QUERY_MIN;
  const search = useQuery({
    queryKey: ['mediaSearch', kind, q],
    enabled: ready,
    staleTime: 5 * 60_000,
    gcTime: 5 * 60_000,
    retry: false,
    queryFn: () => profileApi.mediaSearch(kind, q),
  });
  if (!ready) {
    return (
      <View style={{ paddingTop: SPACING[4] }}>
        <T v="fine" center>
          {T_.typeMore}
        </T>
      </View>
    );
  }
  if (search.isPending) {
    return <EmptyState kind="loading" compact body={tr.common.loading} />;
  }
  if (search.isError) {
    return (
      <EmptyState
        kind="error"
        compact
        body={errorMessage(search.error)}
        error={search.error}
        action={{
          label: tr.common.retry,
          onPress: () => void search.refetch(),
          loading: search.isRefetching,
        }}
      />
    );
  }
  if (search.data.hits.length === 0) {
    return <EmptyState riso="search" compact body={T_.none} />;
  }
  return (
    <View>
      {search.data.hits.map((hit, i) => (
        <HitRow
          key={hit.id}
          kind={kind}
          hit={hit}
          last={i === search.data.hits.length - 1}
          chosen={isChosen(kind, hit, current)}
          picking={pickingId === hit.id}
          disabled={pickingId !== null}
          onPress={() => onPick(hit.id)}
        />
      ))}
    </View>
  );
}

// The server gives no catalogue id with the profile: the pick is known by its name and its line.
function isChosen(kind: FavoriteKind, hit: MediaHit, current: Favorites | undefined): boolean {
  if (kind === 'film') {
    const film = current?.film;
    return !!film && film.title === hit.title && String(film.year ?? '') === (hit.sub ?? '');
  }
  const song = current?.song;
  return !!song && song.title === hit.title && (song.artist ?? '') === (hit.sub ?? '');
}

function HitRow({
  kind,
  hit,
  last,
  chosen,
  picking,
  disabled,
  onPress,
}: {
  kind: FavoriteKind;
  hit: MediaHit;
  last: boolean;
  chosen: boolean;
  picking: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const { c, scheme } = useKit();
  const look = F[scheme];
  const H = F.hit;
  return (
    <Tap
      sink={false}
      testID={`favorite-hit-${hit.id}`}
      accessibilityLabel={hit.sub ? T_.sub(hit.title, hit.sub) : hit.title}
      accessibilityState={{ selected: chosen, disabled, busy: picking }}
      disabled={disabled}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: H.gap,
        paddingVertical: H.padY,
        borderBottomWidth: last ? 0 : KIT.size.hair,
        borderBottomColor: look.rowLine,
      }}
    >
      <FavoriteThumb
        kind={kind}
        url={hit.thumb}
        width={H.thumbW}
        height={H.thumbH}
        songSide={H.songThumb}
        radius={F.hitThumbRadius}
      />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="favRowName" ink>
          {hit.title}
        </T>
        {hit.sub ? (
          <View style={{ marginTop: H.subTop }}>
            <T v="favRowSub" color={c.muted}>
              {hit.sub}
            </T>
          </View>
        ) : null}
      </View>
      {picking ? (
        <Loader size={ICON.lg} />
      ) : chosen ? (
        <View accessibilityLabel={T_.chosen}>
          <CapIcon name="check" color={look.pick} size={ICON.lg} />
        </View>
      ) : null}
    </Tap>
  );
}
