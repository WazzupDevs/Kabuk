import { type ComponentType, type ReactNode, useEffect, useState } from 'react';

import type { SetScene } from '@/motion/setScene';
import type { StageGround, StageRing } from '@/motion/SetSceneCanvas';

type Canvas = ComponentType<{ scene: SetScene; width: number; fallback?: ReactNode }>;
type StageProps = {
  scene: SetScene | null;
  width: number;
  height: number;
  room: { top: number; height: number };
  ground: StageGround;
  rings: readonly StageRing[];
  fallback?: ReactNode;
};
type Canvases = { Scene: Canvas; Stage: ComponentType<StageProps> };
// Skia's canvas for a set's scene, read when the first one shows (never at the app's launch); none
// where it does not load (a build without Skia, a test): the place then shows what stands under it.
let loading: Promise<Canvases | null> | null = null;
let loaded: Canvases | null = null;
function loadCanvas(): Promise<Canvases | null> {
  loading ??= import('@/motion/SetSceneCanvas').then(
    (m): Canvases | null => {
      loaded = { Scene: m.SceneCanvas, Stage: m.StageCanvas };
      return loaded;
    },
    (): Canvases | null => null,
  );
  return loading;
}

function useCanvases(): Canvases | null {
  const [canvases, setCanvases] = useState<Canvases | null>(loaded);
  useEffect(() => {
    if (canvases) return undefined;
    let live = true;
    void loadCanvas().then((got) => {
      if (live && got) setCanvases(got);
    });
    return () => {
      live = false;
    };
  }, [canvases]);
  return canvases;
}

// A set's moving scene, `fallback` in its place until the canvas is read and its pictures made.
export function LazyScene({
  scene,
  width,
  fallback,
}: {
  scene: SetScene;
  width: number;
  fallback?: ReactNode;
}) {
  const canvas = useCanvases();
  return canvas ? <canvas.Scene scene={scene} width={width} fallback={fallback} /> : fallback;
}

// A whole stage as one picture (its ground, its rings, a scene in its room); `fallback` in the
// scene's room where the canvas does not load, and until the first scene's pictures are made.
export function LazyStage(props: StageProps) {
  const canvas = useCanvases();
  return canvas ? <canvas.Stage {...props} /> : props.fallback;
}

type Card = ComponentType<{ scene: SetScene; width: number }>;
let cardLoading: Promise<Card | null> | null = null;
// undefined: not read yet; null: it does not load here.
let cardLoaded: Card | null | undefined;
function loadCard(): Promise<Card | null> {
  cardLoading ??= import('@/motion/SetCardCanvas').then(
    (m): Card | null => m.SetCardCanvas,
    (): Card | null => null,
  );
  return cardLoading;
}

// A set's card as one picture (its scene, its words, its balloon). Nothing until the canvas is
// read; `fallback` only where it does not load (a build without Skia, a test).
export function LazyCard({
  scene,
  width,
  fallback,
}: {
  scene: SetScene;
  width: number;
  fallback: ReactNode;
}) {
  const [card, setCard] = useState<{ Card: Card | null } | null>(() =>
    cardLoaded === undefined ? null : { Card: cardLoaded },
  );
  useEffect(() => {
    if (card) return undefined;
    let live = true;
    void loadCard().then((Card) => {
      cardLoaded = Card;
      if (live) setCard({ Card });
    });
    return () => {
      live = false;
    };
  }, [card]);
  if (!card) return null;
  return card.Card ? <card.Card scene={scene} width={width} /> : fallback;
}
