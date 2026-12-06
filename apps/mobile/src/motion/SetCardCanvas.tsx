import {
  Canvas,
  Group,
  Image,
  PaintStyle,
  Skia,
  type SkCanvas,
  type SkImage,
  type SkParagraph,
  type SkTypefaceFontProvider,
  TileMode,
  useFonts,
  vec,
} from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';
import { PixelRatio } from 'react-native';
import { type SharedValue, useDerivedValue } from 'react-native-reanimated';

import { tr } from '@/i18n/tr';
import { SCENE_BOX, type SetScene } from './setScene';
import { SceneLayer, SHARP, usePictures, useSceneClock } from './SetSceneCanvas';
import { KIT_TYPE } from '@/theme/auraKit';
import {
  SET_PROMO as P,
  SET_PROMO_BAUBLE,
  SET_PROMO_GARLAND,
  SET_PROMO_GIFT,
} from '@/theme/setPromo';
import { skiaText } from '@/theme/skiaText';

// A set's card as one picture on one canvas (the owner's ask, 6 Aralık): the scene, and over it the
// words (the tag, the title, the line under it) and the set's chat balloon with its garland and
// gift, drawn once into one picture; the balloon's bauble is a second small one that swings. No
// view lies over the canvas. Read only through LazyScene's lazy import, as the scene's canvas is.
// Everything is in the board's 350 × 148 box; the text is the kit's styles in the app's Inter.

type TextKind = Parameters<typeof skiaText>[0];

// One line of text in a kit style, no wider than `max` (it shrinks to fit, as the card's text did).
function line(
  fonts: SkTypefaceFontProvider,
  text: string,
  kind: TextKind,
  color: string,
  max?: number,
): SkParagraph {
  const build = (k: number) => {
    const made = Skia.ParagraphBuilder.Make({}, fonts)
      .pushStyle({ color: Skia.Color(color), fontFamilies: ['Inter'], ...skiaText(kind, k) })
      .addText(text)
      .build();
    made.layout(2000);
    return made;
  };
  const whole = build(1);
  const wide = whole.getLongestLine();
  if (max === undefined || wide <= max) return whole;
  whole.dispose();
  return build(max / wide);
}

// CSS's 135° gradient over a box.
function slant(x: number, y: number, w: number, h: number, colors: readonly string[]) {
  const reach = (w + h) / 4;
  return Skia.Shader.MakeLinearGradient(
    vec(x + w / 2 - reach, y + h / 2 - reach),
    vec(x + w / 2 + reach, y + h / 2 + reach),
    colors.map((c) => Skia.Color(c)),
    null,
    TileMode.Clamp,
  );
}

function drawSvg(canvas: SkCanvas, xml: string, x: number, y: number, w: number, h: number) {
  const svg = Skia.SVG.MakeFromString(xml);
  if (!svg) return;
  canvas.save();
  canvas.translate(x, y);
  canvas.drawSvg(svg, w, h);
  canvas.restore();
  svg.dispose();
}

// The words' picture is the card's left part.
const WORDS_WIDTH = 200;

// Draws the words and the balloon in the board's units; returns where the bauble hangs.
function drawWords(canvas: SkCanvas, fonts: SkTypefaceFontProvider): { x: number; y: number } {
  const w = tr.activities.setCard;
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  const x0 = P.words.padLeft;
  let y: number = P.words.padY;

  // The tag: a gem and its word in a capsule.
  const tag = line(fonts, w.tag, KIT_TYPE.bucket, P.tag.ink);
  const tagWidth = 2 * P.tag.padX + P.tag.gem + P.tag.gap + tag.getLongestLine();
  paint.setColor(Skia.Color(P.tag.ground));
  canvas.drawRRect(
    Skia.RRectXY(Skia.XYWHRect(x0, y, tagWidth, P.tag.height), P.tag.height / 2, P.tag.height / 2),
    paint,
  );
  const gem = { x: x0 + P.tag.padX, y: y + (P.tag.height - P.tag.gem) / 2 };
  canvas.save();
  canvas.rotate(45, gem.x + P.tag.gem / 2, gem.y + P.tag.gem / 2);
  paint.setColor(Skia.Color(P.tag.gemInk));
  canvas.drawRRect(
    Skia.RRectXY(
      Skia.XYWHRect(gem.x, gem.y, P.tag.gem, P.tag.gem),
      P.tag.gemRadius,
      P.tag.gemRadius,
    ),
    paint,
  );
  canvas.restore();
  tag.paint(canvas, gem.x + P.tag.gem + P.tag.gap, y + (P.tag.height - tag.getHeight()) / 2);
  tag.dispose();
  y += P.tag.height + P.tag.bottom + P.words.gap;

  const room = P.words.width - P.words.padLeft;
  const title = line(fonts, w.title, KIT_TYPE.semtTitle, P.title, room);
  title.paint(canvas, x0, y);
  y += title.getHeight() + P.words.gap;
  title.dispose();
  const sub = line(fonts, w.sub, KIT_TYPE.pageSub, P.sub, room);
  sub.paint(canvas, x0, y);
  sub.dispose();

  // The balloon at the card's foot: red in a gold line, the writer's corner tight.
  const b = P.balloon;
  const said = line(fonts, w.balloon, KIT_TYPE.kesfetName, b.ink);
  const bw = Math.ceil(said.getLongestLine()) + 2 * b.padX + 2 * b.line;
  const bh = said.getHeight() + 2 * b.padY + 2 * b.line;
  const bx = x0;
  const by = SCENE_BOX.height - b.bottom - bh;
  const corners = (inset: number) => {
    const r = { x: b.radius - inset, y: b.radius - inset };
    const tail = { x: b.tail - inset, y: b.tail - inset };
    return {
      rect: Skia.XYWHRect(bx + inset, by + inset, bw - 2 * inset, bh - 2 * inset),
      topLeft: r,
      topRight: r,
      bottomRight: r,
      bottomLeft: tail,
    };
  };
  paint.setShader(slant(bx, by, bw, bh, b.inks));
  canvas.drawRRect(corners(0), paint);
  paint.setShader(null);
  paint.setStyle(PaintStyle.Stroke);
  paint.setStrokeWidth(b.line);
  paint.setColor(Skia.Color(b.lineInk));
  canvas.drawRRect(corners(b.line / 2), paint);
  said.paint(canvas, bx + b.line + b.padX, by + b.line + b.padY);
  said.dispose();
  // Its ornaments stand from the balloon's inside (inside its line).
  const inner = { x: bx + b.line, y: by + b.line, w: bw - 2 * b.line, h: bh - 2 * b.line };
  drawSvg(
    canvas,
    SET_PROMO_GARLAND,
    inner.x + b.garland.left,
    inner.y + b.garland.top,
    inner.w * 0.9,
    b.garland.height,
  );
  drawSvg(
    canvas,
    SET_PROMO_GIFT,
    inner.x + inner.w - b.gift.right - b.gift.side,
    inner.y + inner.h - b.gift.bottom - b.gift.side,
    b.gift.side,
    b.gift.side,
  );
  paint.dispose();
  return {
    x: inner.x + inner.w - b.bauble.right - b.bauble.width,
    y: inner.y + b.bauble.top,
  };
}

type Over = { words: SkImage; bauble: SkImage | null; hang: { x: number; y: number } };

// The words' picture and the bauble's, made once the fonts are read, at the screen's pixels.
function useOver(fonts: SkTypefaceFontProvider | null, unit: number): Over | null {
  const [over, setOver] = useState<{ unit: number; over: Over } | null>(null);
  useEffect(() => {
    if (!fonts || unit <= 0) return undefined;
    const k = unit * PixelRatio.get();
    const raster = (w: number, h: number, draw: (canvas: SkCanvas) => void): SkImage | null => {
      const surface = Skia.Surface.Make(
        Math.max(1, Math.round(w * k)),
        Math.max(1, Math.round(h * k)),
      );
      if (!surface) return null;
      const canvas = surface.getCanvas();
      canvas.scale(k, k);
      draw(canvas);
      const made = surface.makeImageSnapshot().makeNonTextureImage();
      surface.dispose();
      return made;
    };
    let made: Over | null = null;
    let live = true;
    // A turn later: the card's first frame is not held by the drawing.
    const id = setTimeout(() => {
      let hang = { x: 0, y: 0 };
      const words = raster(WORDS_WIDTH, SCENE_BOX.height, (canvas) => {
        hang = drawWords(canvas, fonts);
      });
      if (!words) return;
      const bauble = raster(P.balloon.bauble.width, P.balloon.bauble.height, (canvas) =>
        drawSvg(canvas, SET_PROMO_BAUBLE, 0, 0, P.balloon.bauble.width, P.balloon.bauble.height),
      );
      made = { words, bauble, hang };
      if (live) setOver({ unit, over: made });
    }, 0);
    return () => {
      live = false;
      clearTimeout(id);
      const old = made as Over | null;
      // Let go a moment later: the canvas may still draw this frame with them.
      setTimeout(() => {
        old?.words.dispose();
        old?.bauble?.dispose();
      }, 500);
    };
  }, [fonts, unit]);
  return over && over.unit === unit ? over.over : null;
}

// The bauble hanging from its top's middle, there and back in `ms` on the scene's clock.
function Bauble({
  image,
  at,
  clock,
}: {
  image: SkImage;
  at: { x: number; y: number };
  clock: SharedValue<number>;
}) {
  const b = P.balloon.bauble;
  const transform = useDerivedValue(() => {
    const c = clock.value / b.ms;
    const swing = (1 - Math.cos(2 * Math.PI * (c - Math.floor(c)))) / 2;
    return [{ rotate: (swing * b.swing * Math.PI) / 180 }];
  });
  return (
    <Group transform={transform} origin={vec(at.x + b.width / 2, at.y)}>
      <Image
        image={image}
        x={at.x}
        y={at.y}
        width={b.width}
        height={b.height}
        fit="fill"
        sampling={SHARP}
      />
    </Group>
  );
}

const FONTS = {
  Inter: [
    require('../../assets/fonts/Inter_600SemiBold.ttf'),
    require('../../assets/fonts/Inter_700Bold.ttf'),
  ],
};

export function SetCardCanvas({ scene, width }: { scene: SetScene; width: number }) {
  const unit = width / SCENE_BOX.width;
  const pictures = usePictures(scene, unit);
  const fonts = useFonts(FONTS);
  const over = useOver(fonts, unit);
  const clock = useSceneClock(pictures !== null || over !== null);
  return (
    <Canvas style={{ width, height: SCENE_BOX.height * unit }} pointerEvents="none">
      <Group transform={[{ scale: unit }]}>
        {pictures ? <SceneLayer scene={scene} pictures={pictures} clock={clock} /> : null}
        {over ? (
          <>
            <Image
              image={over.words}
              x={0}
              y={0}
              width={WORDS_WIDTH}
              height={SCENE_BOX.height}
              fit="fill"
              sampling={SHARP}
            />
            {over.bauble ? <Bauble image={over.bauble} at={over.hang} clock={clock} /> : null}
          </>
        ) : null}
      </Group>
    </Canvas>
  );
}
