import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import type { HistoryConcept } from '@/i18n/tr';
import {
  HISTORY_ICON_BOX as B,
  HISTORY_ICON_INK as W,
  HISTORY_ICON_NIGHT as NIGHT,
  HISTORY_ICONS,
} from '@/theme/historyIcons';

// A game's icon in the play history (the owner's call, 6 Aralık; theme/historyIcons.ts): its
// ground, the glow, then the symbol twice: in the ground's dark a little under, and in white with
// its accents over it. Every part is drawn in a 112 box and scaled to `side`.
export function HistoryIcon({
  concept,
  side,
  radius,
}: {
  concept: HistoryConcept;
  side: number;
  radius: number;
}) {
  const look = HISTORY_ICONS[concept];
  const { draw, scale = 1, dy = 0 } = SYMBOLS[concept];
  const at = `translate(${B.side / 2} ${B.side / 2 + dy}) scale(${scale}) translate(${-B.side / 2} ${-B.side / 2})`;
  return (
    <View style={{ width: side, height: side, borderRadius: radius, overflow: 'hidden' }}>
      <Svg width={side} height={side} viewBox={`0 0 ${B.side} ${B.side}`}>
        <Rect width={B.side} height={B.side} fill={look.ground} />
        <Circle cx={20} cy={10} r={58} fill={look.light} opacity={B.glow} />
        <G transform={at}>
          <G transform={`translate(0 ${B.shadow / scale})`}>{draw(look.dark, null)}</G>
          {draw(W, look.accent)}
        </G>
      </Svg>
    </View>
  );
}

// `fill`: the symbol's colour; `accent`: its own colours over the white (null for the shadow).
type Symbol = {
  draw: (fill: string, accent: readonly string[] | null) => ReactNode;
  scale?: number;
  dy?: number;
};

const pick = (accent: readonly string[] | null, i: number, fill: string) =>
  accent ? (accent[i] ?? fill) : fill;

function star(cx: number, cy: number, r: number): string {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const t = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.48 : r;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(t) * rr).toFixed(2)} ${(cy + Math.sin(t) * rr).toFixed(2)}`;
  }
  return `${d}Z`;
}

const SPARK = [0, 45, 90, 135];
// The two teams' tiles of Signum, by place.
const TILES = [0, 'w', 1, 'w', 2, 1, 0, 'w', 'w'] as const;

const SYMBOLS: Record<HistoryConcept, Symbol> = {
  // A bat with red eyes.
  vampir: {
    scale: 1.45,
    dy: -4,
    draw: (f, a) => (
      <>
        <Path
          d="M56 40c-4 0-7 3-7 7-6-7-17-9-27-4 6 3 8 9 7 15 5-3 11-2 14 3 3-4 8-5 13-2 5-3 10-2 13 2 3-5 9-6 14-3-1-6 1-12 7-15-10-5-21-3-27 4 0-4-3-7-7-7z"
          fill={f}
        />
        <Path d="M50 40l2-7 4 5 4-5 2 7" fill={f} />
        {a ? (
          <>
            <Circle cx={52} cy={49} r={2.6} fill={pick(a, 0, f)} />
            <Circle cx={60} cy={49} r={2.6} fill={pick(a, 0, f)} />
          </>
        ) : null}
      </>
    ),
  },
  // A match alight.
  kibrit: {
    draw: (f, a) => (
      <>
        <Rect x={52} y={44} width={8} height={40} rx={4} fill={f} transform="rotate(18 56 64)" />
        <Circle cx={63} cy={41} r={8} fill={pick(a, 0, f)} />
        <Path d="M63 14c7 7 11 12 11 18a11 11 0 0 1-22 0c0-6 4-11 11-18z" fill={pick(a, 1, f)} />
      </>
    ),
  },
  // A speech bubble with a star (Kinshi, the old Kapsül Anlat).
  tabu: {
    draw: (f, a) => (
      <>
        <Path
          d="M30 34a12 12 0 0 1 12-12h28a12 12 0 0 1 12 12v18a12 12 0 0 1-12 12H52l-12 10v-10a12 12 0 0 1-10-12z"
          fill={f}
        />
        <Path
          d={star(56, 43, 11)}
          fill={pick(a, 0, f)}
          stroke={pick(a, 0, f)}
          strokeWidth={2.4}
          strokeLinejoin="round"
        />
      </>
    ),
  },
  // Nine tiles in the two teams' colours.
  signum: {
    draw: (f, a) =>
      TILES.map((t, i) => (
        <Rect
          key={i}
          x={32 + (i % 3) * 17}
          y={32 + Math.floor(i / 3) * 17}
          width={14}
          height={14}
          rx={4}
          fill={t === 'w' ? f : pick(a, t, f)}
        />
      )),
  },
  // A magnifier (Krot, the old Sahtekar).
  sahtekar: {
    draw: (f, a) => (
      <>
        {a ? <Circle cx={51} cy={50} r={12.5} fill={pick(a, 0, f)} opacity={0.25} /> : null}
        <Circle cx={51} cy={50} r={17} fill="none" stroke={f} strokeWidth={9} />
        <Rect
          x={62}
          y={62}
          width={10}
          height={24}
          rx={5}
          fill={pick(a, 0, f)}
          transform="rotate(-45 67 74)"
        />
      </>
    ),
  },
  // A bomb with its spark.
  sprengja: {
    draw: (f, a) => {
      const body = a ? NIGHT : f;
      return (
        <>
          <Circle cx={53} cy={62} r={20} fill={body} />
          <Rect
            x={57}
            y={34}
            width={12}
            height={10}
            rx={3}
            fill={body}
            transform="rotate(40 63 39)"
          />
          <Path
            d="M67 34q4-8 10-8"
            stroke={body}
            strokeWidth={3.4}
            fill="none"
            strokeLinecap="round"
          />
          {a ? <Circle cx={46} cy={55} r={5} fill={W} opacity={0.35} /> : null}
          {SPARK.map((r) => (
            <Rect
              key={r}
              x={78}
              y={16}
              width={4}
              height={16}
              rx={2}
              fill={pick(a, 0, f)}
              transform={`rotate(${r} 80 24)`}
            />
          ))}
        </>
      );
    },
  },
  // A balance with gold pans.
  kaupholl: {
    scale: 1.12,
    draw: (f, a) => (
      <>
        <Rect x={53} y={30} width={6} height={46} rx={3} fill={f} />
        <Rect x={40} y={76} width={32} height={7} rx={3.5} fill={f} />
        <Rect x={28} y={34} width={56} height={5} rx={2.5} fill={f} />
        <Circle cx={56} cy={30} r={5} fill={pick(a, 0, f)} />
        <Path d="M24 56h22a11 7 0 0 1-22 0zM66 56h22a11 7 0 0 1-22 0z" fill={pick(a, 0, f)} />
        <Path d="M31 39l-6 17M39 39l6 17M73 39l-6 17M81 39l6 17" stroke={f} strokeWidth={2.4} />
      </>
    ),
  },
  // An easel with a kanki on its paper.
  kankiciz: {
    draw: (f, a) => (
      <>
        <Path
          d="M40 74L32 90M72 74l8 16M56 74v12"
          stroke={pick(a, 0, f)}
          strokeWidth={6}
          strokeLinecap="round"
        />
        <Rect x={28} y={24} width={56} height={52} rx={6} fill={f} />
        <Rect x={45} y={33} width={22} height={43} rx={11} fill={pick(a, 1, f)} />
        <Rect x={48} y={41} width={16} height={9} rx={4.5} fill={f} />
      </>
    ),
  },
  // Two speech bubbles.
  chat: {
    draw: (f, a) => (
      <>
        <Path
          d="M24 36a10 10 0 0 1 10-10h26a10 10 0 0 1 10 10v12a10 10 0 0 1-10 10H40l-10 8v-8a10 10 0 0 1-6-10z"
          fill={f}
        />
        <Path
          d="M88 56a10 10 0 0 0-10-10H58a10 10 0 0 0-10 10v10a10 10 0 0 0 10 10h14l10 8v-8a10 10 0 0 0 6-10z"
          fill={pick(a, 0, f)}
        />
        {a
          ? [0, 1, 2].map((i) => (
              <Circle key={i} cx={38 + i * 9} cy={42} r={3} fill={HISTORY_ICONS.chat.ground} />
            ))
          : null}
      </>
    ),
  },
  // A gauge and its needle.
  ibre: {
    draw: (f, a) => (
      <>
        <Path
          d="M24 72a32 32 0 0 1 64 0"
          fill="none"
          stroke={f}
          strokeWidth={10}
          strokeLinecap="round"
        />
        {a ? (
          <>
            <Path
              d="M24 72a32 32 0 0 1 12-25"
              fill="none"
              stroke={pick(a, 0, f)}
              strokeWidth={10}
              strokeLinecap="round"
            />
            <Path
              d="M76 47a32 32 0 0 1 12 25"
              fill="none"
              stroke={pick(a, 1, f)}
              strokeWidth={10}
              strokeLinecap="round"
            />
          </>
        ) : null}
        <Rect x={53} y={44} width={6} height={32} rx={3} fill={f} transform="rotate(35 56 72)" />
        <Circle cx={56} cy={72} r={7} fill={f} />
      </>
    ),
  },
  // A letter tile.
  harf: {
    draw: (f, a) => (
      <>
        <Rect x={30} y={30} width={52} height={52} rx={12} fill={f} />
        <Path
          d="M45 72l11-30 11 30M49.5 62h13"
          stroke={a ? HISTORY_ICONS.harf.ground : f}
          strokeWidth={6.5}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </>
    ),
  },
  // Two notes under one beam.
  sarki: {
    draw: (f) => (
      <>
        <Path
          d="M46 74V34l32-8v40"
          stroke={f}
          strokeWidth={7}
          fill="none"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <Path d="M46 30l32-8v12l-32 8z" fill={f} />
        <Ellipse cx={38} cy={76} rx={11} ry={9} fill={f} />
        <Ellipse cx={70} cy={68} rx={11} ry={9} fill={f} />
      </>
    ),
  },
  // Two cards, a question on the front one.
  sohbet: {
    draw: (f, a) => (
      <>
        <Rect
          x={30}
          y={30}
          width={36}
          height={50}
          rx={8}
          fill={pick(a, 0, f)}
          transform="rotate(-12 48 55)"
        />
        <G transform="rotate(8 64 53)">
          <Rect x={46} y={28} width={36} height={50} rx={8} fill={f} />
          {a ? (
            <>
              <Path
                d="M58 47a6 6 0 1 1 9 5c-2 1-3 2-3 5"
                stroke={HISTORY_ICONS.sohbet.ground}
                strokeWidth={4.4}
                fill="none"
                strokeLinecap="round"
              />
              <Circle cx={64} cy={64} r={2.8} fill={HISTORY_ICONS.sohbet.ground} />
            </>
          ) : null}
        </G>
      </>
    ),
  },
};
