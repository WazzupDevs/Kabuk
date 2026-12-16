import type { Favorites } from '@shared/api/profile.ts';
import {
  dominantColor,
  fromHex,
  type FilmKind,
  hex,
  mixColor,
  moodOf,
  type Rgb,
  type SongKind,
  withAlpha,
} from '@shared/kimya.ts';
import {
  AlphaType,
  Blur,
  Canvas,
  ColorType,
  Group,
  ImageShader,
  LinearGradient,
  Oval,
  Paint,
  Path,
  Rect,
  Shader,
  Shadow,
  Skia,
  type SkImage,
  TileMode,
  useImage,
  vec,
} from '@shopify/react-native-skia';
import { Linking, PixelRatio, useWindowDimensions, View } from 'react-native';

import { T } from '@/aura/kit';
import { KIMYA_GLYPHS } from '@/features/profile/kimyaGlyphs';
import { KIMYA_LEVELS, KIMYA_SKSL } from '@/features/profile/kimyaShader';
import { tr } from '@/i18n/tr';
import { Tap } from '@/motion';
import { KIT_TYPE } from '@/theme/auraKit';
import { FAVORITES } from '@/theme/favorites';
import { PROFILE_PAGE } from '@/theme/profileCover';
import { useTheme } from '@/theme/ThemeProvider';

const K = FAVORITES.bridge;
const P = PROFILE_PAGE;
// As tall as the photo beside it, its top at the photo's (the owner's call, 15 Aralık); the
// name's line as far under the bridge's top as the person's name is under the photo's.
const H = P.own.photo;
const NAME_MID = P.own.nameAt.y - P.own.photoAt.y + P.own.photo / 2;
const MAX_TEXT_SCALE = 1.3;

// The bridge's width on this screen: the board's proportions at the photo's height, narrower
// when the screen leaves less room beside the photo.
export function bridgeWidth(screenWidth: number): number {
  return Math.min(
    Math.round((K.boardW * H) / K.boardH),
    screenWidth - 2 * FAVORITES.side - P.own.photo - K.besidePhoto,
  );
}

type Both = {
  film: NonNullable<Favorites['film']> & { kind: FilmKind };
  song: NonNullable<Favorites['song']> & { kind: SongKind };
};

// The mood shows when both favourites are there and both have a kind (one picked before §4.AI
// has none until it is picked again).
export function moodPair(favorites: Favorites): Both | null {
  const { film, song } = favorites;
  if (!film?.kind || !song?.kind) return null;
  return { film: { ...film, kind: film.kind }, song: { ...song, kind: song.kind } };
}

// Each picture's dominant colour, read once from a 32-px copy. Kept by the loaded picture itself,
// never by its address: when a favourite changes, the new address comes before its picture, and
// a copy kept by address would keep the old picture's look for the new one.
const COLOURS = new WeakMap<SkImage, Rgb>();
function colourOf(image: SkImage | null): Rgb | null {
  if (!image) return null;
  const kept = COLOURS.get(image);
  if (kept) return kept;
  const side = 32;
  const surface = Skia.Surface.Make(side, side);
  if (!surface) return null;
  surface
    .getCanvas()
    .drawImageRect(
      image,
      Skia.XYWHRect(0, 0, image.width(), image.height()),
      Skia.XYWHRect(0, 0, side, side),
      Skia.Paint(),
    );
  const shot = surface.makeImageSnapshot();
  const px = shot.readPixels(0, 0, {
    width: side,
    height: side,
    colorType: ColorType.RGBA_8888,
    alphaType: AlphaType.Unpremul,
  });
  shot.dispose();
  surface.dispose();
  if (!(px instanceof Uint8Array)) return null;
  const colour = dominantColor(px);
  COLOURS.set(image, colour);
  return colour;
}

const INK = FAVORITES.ink;
// A title shrunk to fit keeps its lines together: no fixed line height (it would stay the full
// size's and open gaps between the shrunk lines).
const FIT_LINES = { lineHeight: undefined };
const EFFECT = Skia.RuntimeEffect.Make(KIMYA_SKSL);

// A picture in its band, once per blur level (true Gaussian, at the phone's pixels; the edges
// held, not darkened), kept by the loaded picture itself (as COLOURS) and the band's size; let go
// with the picture. The picture is whole (the owner's call: a poster cut to the band lost its
// top and foot), at its full height against the band's outer edge; the rest of the band, toward
// the neck, is the same picture filling it, blurred well.
const LEVELS = new WeakMap<SkImage, { key: string; made: SkImage[] }>();
function levelsOf(image: SkImage | null, w: number, h: number, right: boolean): SkImage[] | null {
  if (!image) return null;
  const ratio = PixelRatio.get();
  const key = `${w}|${h}|${ratio}|${right}`;
  const hit = LEVELS.get(image);
  const kept = hit?.key === key ? hit.made : null;
  if (kept) return kept;
  const pw = Math.round(w * ratio);
  const ph = Math.round(h * ratio);
  const src = Skia.XYWHRect(0, 0, image.width(), image.height());
  const fill = Math.max(pw / image.width(), ph / image.height());
  const ground = Skia.XYWHRect(
    (pw - image.width() * fill) / 2,
    (ph - image.height() * fill) / 2,
    image.width() * fill,
    image.height() * fill,
  );
  const fit = Math.min(pw / image.width(), ph / image.height());
  const iw = image.width() * fit;
  const ih = image.height() * fit;
  const whole = Skia.XYWHRect(right ? pw - iw : 0, (ph - ih) / 2, iw, ih);
  const groundBlur = (KIMYA_LEVELS[KIMYA_LEVELS.length - 1] ?? 0) * ratio;
  const made: SkImage[] = [];
  for (const sigma of KIMYA_LEVELS) {
    const surface = Skia.Surface.Make(pw, ph);
    if (!surface) return null;
    const canvas = surface.getCanvas();
    const under = Skia.Paint();
    const g = Math.max(sigma * ratio, groundBlur);
    under.setImageFilter(Skia.ImageFilter.MakeBlur(g, g, TileMode.Clamp, null));
    canvas.drawImageRect(image, src, ground, under);
    const paint = Skia.Paint();
    if (sigma > 0) {
      paint.setImageFilter(
        Skia.ImageFilter.MakeBlur(sigma * ratio, sigma * ratio, TileMode.Clamp, null),
      );
    }
    canvas.drawImageRect(image, src, whole, paint);
    made.push(surface.makeImageSnapshot());
    surface.dispose();
  }
  LEVELS.set(image, { key, made });
  return made;
}

// tuval KimyaKopru + KimyaIsik (the owner's picks, 15 Aralık), in the posters' place: the film at
// the left and the song at the right make one pinched shape; toward the neck they blur ever more
// into each other (kimyaShader) and their colours mix like paint into a new one, where the mood's
// glowing icon stands with its name under it. The shape is laid first and the picture drawn into
// it, so its edge stays smooth. The song's half opens it on Apple Music (Apple's rule).
export function KimyaBridge({ pair }: { pair: Both }) {
  const { scheme } = useTheme();
  const look = FAVORITES[scheme];
  const { width: screenWidth, fontScale } = useWindowDimensions();
  const W = bridgeWidth(screenWidth);
  // The name's line as T draws it (at most 1.3 of the system's text size, as the person's name).
  const nameH = (KIT_TYPE.profileName.lineHeight ?? 0) * Math.min(fontScale, MAX_TEXT_SCALE);
  const kx = W / K.boardW;
  const k = H / K.boardH;
  const bandW = K.picW * kx;
  const songX = K.songX * kx;
  const film = useImage(pair.film.posterUrl ?? undefined);
  const song = useImage(pair.song.artUrl ?? undefined);
  const a = colourOf(film) ?? fromHex(look.bridgeFilm);
  const b = colourOf(song) ?? fromHex(look.bridgeSong);
  const m = mixColor(a, b);
  const filmLevels = levelsOf(film, bandW, H, false);
  const songLevels = levelsOf(song, bandW, H, true);
  const mood = moodOf(pair.film.kind, pair.song.kind);
  const name = tr.profile.favorites.moodName(mood);
  const shape = Skia.Path.MakeFromSVGString(K.shape);
  shape?.transform(Skia.Matrix().scale(kx, k));
  const [solid, cut] = KIMYA_GLYPHS[mood];
  const glyph = {
    solid: Skia.Path.MakeFromSVGString(solid),
    cut: Skia.Path.MakeFromSVGString(cut),
  };
  if (!shape) return null;

  const pad = K.pad;
  const icon = K.icon;
  const iconX = W / 2 - icon / 2;
  const iconY = H / 2 - icon / 2;
  const mHex = hex(m);
  const ready = EFFECT && filmLevels && songLevels;

  return (
    <View
      accessible
      accessibilityLabel={tr.profile.favorites.moodLabel(name, pair.film.title, pair.song.title)}
      style={{ width: W, height: NAME_MID + nameH / 2, marginTop: -FAVORITES.poster.top }}
    >
      <Canvas
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: -pad,
          top: -pad,
          width: W + 2 * pad,
          height: H + 2 * pad,
        }}
      >
        <Group transform={[{ translateX: pad }, { translateY: pad }]}>
          <Oval
            x={K.halo.x * kx}
            y={K.halo.y * k}
            width={K.halo.w * kx}
            height={K.halo.h * k}
            color={mHex}
            opacity={K.halo.opacity}
          >
            <Blur blur={K.halo.blur * k} />
          </Oval>
          <Path
            path={shape}
            color={look.bridgeShadow}
            transform={[{ translateY: K.shadow.dy * k }]}
          >
            <Blur blur={(K.shadow.blur / 2) * k} />
          </Path>
          <Group layer>
            <Path path={shape} color={INK.solid} />
            <Rect x={0} y={0} width={W} height={H} blendMode="srcIn">
              {ready ? (
                <Shader
                  source={EFFECT}
                  uniforms={{
                    size: [W, H],
                    mixCol: [m[0] / 255, m[1] / 255, m[2] / 255],
                    tint: K.mix.tint,
                    glow: K.mix.glow,
                    shade: K.mix.shade,
                    stripH: K.strip * k,
                    neckW: K.neck.w * kx,
                    neckD: K.neck.d * k,
                    bend: K.neck.bend,
                  }}
                >
                  {[
                    ...filmLevels.map((im) => [im, 0] as const),
                    ...songLevels.map((im) => [im, songX] as const),
                  ].map(([im, x], i) => (
                    <ImageShader
                      key={i}
                      image={im}
                      rect={Skia.XYWHRect(x, 0, bandW, H)}
                      fit="fill"
                      tx="clamp"
                      ty="clamp"
                    />
                  ))}
                </Shader>
              ) : (
                <LinearGradient
                  start={vec(0, 0)}
                  end={vec(W, 0)}
                  colors={[look.bridgeFilm, mHex, look.bridgeSong]}
                />
              )}
            </Rect>
            {/* The photo's white ring, inside the edge, as wide. */}
            <Path
              path={shape}
              style="stroke"
              strokeWidth={2 * P.ring}
              color={P.ringColor}
              blendMode="srcATop"
            />
          </Group>
          <Group
            transform={[{ translateX: iconX }, { translateY: iconY }, { scale: icon / 100 }]}
            layer={
              <Paint>
                <Shadow dx={0} dy={0} blur={(K.glowNear * 100) / icon} color={withAlpha(m, 0.9)} />
                <Shadow dx={0} dy={0} blur={(K.glowFar * 100) / icon} color={withAlpha(m, 0.45)} />
              </Paint>
            }
          >
            <Group layer>
              {glyph.solid ? <Path path={glyph.solid} color={INK.glyph} /> : null}
              {glyph.cut ? <Path path={glyph.cut} color={INK.solid} blendMode="clear" /> : null}
            </Group>
          </Group>
        </Group>
      </Canvas>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: NAME_MID - nameH / 2,
          height: nameH,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <T v="profileName" lines={1} fit>
          {name}
        </T>
      </View>
      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}
      >
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: K.titleIn + P.ring,
            bottom: K.titleIn + P.ring,
            width: K.titleW,
          }}
        >
          <T v="favKicker" color={look.name} lines={K.titleLines} fit style={FIT_LINES}>
            {pair.film.title}
          </T>
        </View>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: K.titleIn + P.ring,
            bottom: K.titleIn + P.ring,
            width: K.titleW,
            alignItems: 'flex-end',
          }}
        >
          <T
            v="favKicker"
            color={look.name}
            lines={K.titleLines}
            fit
            style={[FIT_LINES, { textAlign: 'right' }]}
          >
            {pair.song.title}
          </T>
        </View>
        <View style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: W / 2 }}>
          <Tap
            accessibilityLabel={`${tr.profile.favorites.songLabel(pair.song.title, pair.song.artist)}. ${tr.profile.favorites.songOpen}`}
            testID="favorite-song"
            onPress={() => void Linking.openURL(pair.song.url)}
          >
            <View style={{ width: W / 2, height: H }} />
          </Tap>
        </View>
      </View>
    </View>
  );
}
