import type { Favorites } from '@shared/api/profile.ts';
import type { FavoriteKind } from '@shared/favorites.ts';
import { upperTr } from '@shared/trText.ts';
import { Image } from 'expo-image';
import { Linking, View } from 'react-native';

import { T } from '@/aura/kit';
import { bridgeWidth, KimyaBridge, moodPair } from '@/features/profile/KimyaBridge';
import { shadowParts } from '@/components/NativeShadow';
import { tr } from '@/i18n/tr';
import { useLabOff } from '@/lib/drawLab';
import { photoCacheKey } from '@/lib/usePhoto';
import { Tap } from '@/motion';
import { FAVORITE_FILM_ON, FAVORITES } from '@/theme/favorites';
import { gradientStyle } from '@/theme/gradient';
import { useTheme } from '@/theme/ThemeProvider';

const F = FAVORITES;

// A profile shows the posters (Yön D) when it has a film or a song; without either it stays as it
// was, centred (docs/SPEC_V4.md §4.AH). The film counts only while it is on (FAVORITE_FILM_ON).
export function hasFavorites(favorites: Favorites | undefined): favorites is Favorites {
  return !!favorites && ((FAVORITE_FILM_ON && favorites.film !== null) || favorites.song !== null);
}

// The mood bridge's width when the profile shows it (its name stands on the person's name's
// line, which keeps clear of it), else null.
export function moodBridgeWidth(
  favorites: Favorites | undefined,
  screenWidth: number,
): number | null {
  return favorites && FAVORITE_FILM_ON && moodPair(favorites) ? bridgeWidth(screenWidth) : null;
}

// tuval profilfilm, YonKose: the film at the left, the song at the right, each a small round-cornered
// poster with its kind in capitals and its name on a strip darkening down. Only one of them: only it.
// The song opens on Apple Music (Apple's rule for its artwork); the film opens nothing.
// With both and their kinds the two meet in the mood's bridge (§4.AI), in the posters' place.
export function FavoritePosters({ favorites }: { favorites: Favorites }) {
  const film = FAVORITE_FILM_ON ? favorites.film : null;
  const song = favorites.song;
  const pair = film ? moodPair(favorites) : null;
  if (pair) return <KimyaBridge pair={pair} />;
  return (
    <View style={{ flexDirection: 'row', gap: F.poster.gap }}>
      {film ? (
        <Poster
          kind="film"
          url={film.posterUrl}
          name={film.title}
          label={tr.profile.favorites.filmLabel(film.title)}
        />
      ) : null}
      {song ? (
        <Poster
          kind="song"
          url={song.artUrl}
          name={song.title}
          label={tr.profile.favorites.songLabel(song.title, song.artist)}
          onPress={() => void Linking.openURL(song.url)}
        />
      ) : null}
    </View>
  );
}

function Poster({
  kind,
  url,
  name,
  label,
  onPress,
}: {
  kind: FavoriteKind;
  url: string | null;
  name: string;
  label: string;
  onPress?: () => void;
}) {
  const { scheme } = useTheme();
  const look = F[scheme];
  const P = F.poster;
  const shadow = shadowParts(useLabOff('golge'), look.shadow, undefined, P.radius);
  const card = (
    <View style={{ width: P.width, height: P.height, borderRadius: P.radius }}>
      {shadow.node}
      <View
        style={[
          {
            flex: 1,
            borderRadius: P.radius,
            borderWidth: P.edge,
            borderColor: look.edge,
            overflow: 'hidden',
            boxShadow: shadow.boxShadow,
          },
          gradientStyle(kind === 'film' ? look.fill : look.songFill),
        ]}
      >
        {url ? (
          <Image
            source={{ uri: url, cacheKey: photoCacheKey(url) }}
            cachePolicy="memory-disk"
            contentFit="cover"
            transition={0}
            style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}
            accessibilityIgnoresInvertColors
          />
        ) : null}
        <View
          style={[
            {
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              paddingTop: P.padTop,
              paddingHorizontal: P.padX,
              paddingBottom: P.padBottom,
            },
            gradientStyle(look.strip),
          ]}
        >
          <T v="favKicker" color={look.kicker}>
            {upperTr(
              kind === 'film' ? tr.profile.favorites.filmKicker : tr.profile.favorites.songKicker,
            )}
          </T>
          <View style={{ marginTop: P.nameTop }}>
            <T v="favName" color={look.name} lines={P.nameLines} fit>
              {name}
            </T>
          </View>
        </View>
      </View>
    </View>
  );
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label}>
        {card}
      </View>
    );
  }
  return (
    <Tap
      accessibilityLabel={`${label}. ${tr.profile.favorites.songOpen}`}
      testID="favorite-song"
      onPress={onPress}
    >
      {card}
    </Tap>
  );
}

// A small picture of a pick (Profili düzenle's row, the picking sheet's result): the poster or the
// cover, on a quiet ground until it comes; a song's is square.
export function FavoriteThumb({
  kind,
  url,
  width,
  height,
  songSide,
  radius,
}: {
  kind: FavoriteKind;
  url: string | null;
  width: number;
  height: number;
  songSide: number;
  radius: number;
}) {
  const { scheme } = useTheme();
  const w = kind === 'film' ? width : songSide;
  const h = kind === 'film' ? height : songSide;
  return (
    <View
      style={{
        width: w,
        height: h,
        borderRadius: radius,
        overflow: 'hidden',
        backgroundColor: F[scheme].thumbFill,
      }}
    >
      {url ? (
        <Image
          source={
            url.startsWith('data:') ? { uri: url } : { uri: url, cacheKey: photoCacheKey(url) }
          }
          cachePolicy={url.startsWith('data:') ? 'none' : 'memory-disk'}
          contentFit="cover"
          transition={0}
          style={{ width: w, height: h }}
          accessibilityIgnoresInvertColors
        />
      ) : null}
    </View>
  );
}
