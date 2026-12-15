import type { Favorites } from '@shared/api/profile.ts';
import type { FavoriteKind } from '@shared/favorites.ts';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';

import { CapIcon } from '@/aura/CapIcon';
import { Round, T, useKit } from '@/aura/kit';
import { errorMessage } from '@/i18n/errors';
import { tr } from '@/i18n/tr';
import { profileApi } from '@/lib/api';
import { FEEL_ERROR } from '@/lib/hapticMoments';
import { Tap } from '@/motion';
import { KIT } from '@/theme/auraKit';
import { FAVORITE_FILM_ON, FAVORITES } from '@/theme/favorites';
import { PROFILE_EDIT } from '@/theme/profileEdit';
import { ICON, SPACING } from '@/theme/tokens';

import { FavoriteSheet } from './FavoriteSheet';
import { FavoriteThumb } from './Favorites';
import { profileViewKeys, useProfileView } from './queries';

const F = FAVORITES;
const E = PROFILE_EDIT;
const T_ = tr.profile.favorites;

// Profili düzenle's "Sevdiklerin" (tuval profilfilm, Duzenle; docs/SPEC_V4.md §4.AH): the film's
// and the song's rows in one framed group; a row opens the picking sheet, a chosen one has its ✕
// (removed at once, not with Kaydet). Under it what the posters show to whom. Its sheet's open state
// is this group's own, so opening it draws only the group.
export function FavoritesEditor({ publicId }: { publicId: string }) {
  const { c, scheme } = useKit();
  const queryClient = useQueryClient();
  const view = useProfileView(publicId);
  const favorites = view.data?.favorites;
  const [picking, setPicking] = useState<FavoriteKind | null>(null);
  const clear = useMutation({
    meta: FEEL_ERROR,
    mutationFn: (kind: FavoriteKind) => profileApi.clearFavorite(kind),
    onSettled: () => queryClient.invalidateQueries({ queryKey: profileViewKeys.all }),
  });
  // A function older than §4.AH gives no favourites: nothing to edit.
  if (!favorites) return null;
  const look = F[scheme];
  return (
    <View style={{ marginTop: E.fieldTop, gap: SPACING[2] }}>
      <T v="sectionHead" color={c.muted} style={{ paddingHorizontal: E.field.labelIn }}>
        {T_.group}
      </T>
      <View
        style={{
          borderRadius: E.field.radius,
          borderWidth: E.field.edge,
          borderColor: look.rowEdge,
          overflow: 'hidden',
        }}
      >
        {/* The film's row only while the film is on (FAVORITE_FILM_ON, §4.AH). */}
        {FAVORITE_FILM_ON ? (
          <>
            <FavoriteRow
              kind="film"
              favorites={favorites}
              clearing={clear.isPending && clear.variables === 'film'}
              onOpen={() => setPicking('film')}
              onClear={() => {
                if (!clear.isPending) clear.mutate('film');
              }}
            />
            <View
              style={{
                height: KIT.size.hair,
                marginLeft: F.row.padLeft + F.row.thumbW + F.row.gap,
                backgroundColor: look.rowLine,
              }}
            />
          </>
        ) : null}
        <FavoriteRow
          kind="song"
          favorites={favorites}
          clearing={clear.isPending && clear.variables === 'song'}
          onOpen={() => setPicking('song')}
          onClear={() => {
            if (!clear.isPending) clear.mutate('song');
          }}
        />
      </View>
      {clear.isError ? (
        <T v="fine" color={KIT.danger} style={{ paddingHorizontal: E.field.labelIn }}>
          {errorMessage(clear.error)}
        </T>
      ) : null}
      <T v="boxNote" color={E[scheme].note} style={{ paddingHorizontal: E.field.labelIn }}>
        {T_.note}
      </T>
      <FavoriteSheet kind={picking} current={favorites} onClose={() => setPicking(null)} />
    </View>
  );
}

function FavoriteRow({
  kind,
  favorites,
  clearing,
  onOpen,
  onClear,
}: {
  kind: FavoriteKind;
  favorites: Favorites;
  clearing: boolean;
  onOpen: () => void;
  onClear: () => void;
}) {
  const { c, scheme } = useKit();
  const look = F[scheme];
  const R = F.row;
  const film = kind === 'film' ? favorites.film : null;
  const song = kind === 'song' ? favorites.song : null;
  const chosen = film ?? song;
  const label = kind === 'film' ? T_.filmRow : T_.songRow;
  const name = film?.title ?? song?.title ?? (kind === 'film' ? T_.pickFilm : T_.pickSong);
  const sub = film ? (film.year === null ? null : String(film.year)) : (song?.artist ?? null);
  const picture = film?.posterUrl ?? song?.artUrl ?? null;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: R.minHeight,
        paddingRight: R.padRight,
      }}
    >
      <View style={{ flex: 1 }}>
        <Tap
          sink={false}
          testID={`favorite-row-${kind}`}
          accessibilityLabel={chosen ? `${label}, ${name}. ${T_.change}` : `${label}. ${name}`}
          onPress={onOpen}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: R.gap,
            paddingVertical: R.padY,
            paddingLeft: R.padLeft,
          }}
        >
          <View style={{ width: R.thumbW, alignItems: 'center' }}>
            {chosen ? (
              <FavoriteThumb
                kind={kind}
                url={picture}
                width={R.thumbW}
                height={R.thumbH}
                songSide={R.thumbW}
                radius={F.rowThumbRadius}
              />
            ) : (
              <View
                style={{
                  width: R.thumbW,
                  height: R.thumbW,
                  borderRadius: F.rowThumbRadius,
                  borderWidth: F.rowDash,
                  borderStyle: 'dashed',
                  borderColor: look.dash,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <CapIcon name="plus" color={c.muted} size={F.rowPlus} />
              </View>
            )}
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T v="fine">{label}</T>
            <T v="favRowName" color={chosen ? c.ink : c.link}>
              {name}
              {sub ? <T v="favRowSub" color={c.muted}>{` · ${sub}`}</T> : null}
            </T>
          </View>
          {chosen ? null : <CapIcon name="chevron" color={c.muted} size={ICON.md} />}
        </Tap>
      </View>
      {chosen ? (
        <Round
          glassy={false}
          side={KIT.size.btnSm}
          icon="close"
          iconSize={ICON.md}
          color={c.muted}
          label={kind === 'film' ? T_.removeFilm : T_.removeSong}
          testID={`favorite-clear-${kind}`}
          loading={clearing}
          onPress={onClear}
        />
      ) : null}
    </View>
  );
}
