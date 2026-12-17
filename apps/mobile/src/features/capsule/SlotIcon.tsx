import type { LookSlot } from '@shared/capsule.ts';
import { memo } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { CAPSULE_EDIT } from '@/theme/capsuleEdit';

// Süsle's tab icons as little capsule buddies (the owner's call, 22 Kasım), in the capsule's own
// colours (the owner's pick, 12 Aralık; the grey two-tone ones read alike): the purple body with
// its shade and white visor, the slot's part in a bright colour. On a 24 grid. Renk: the body in
// three colours; Göz: big eyes; Baş: a hat; Yüz: glasses; Ağız: a smile; Gövde: a bow tie. The
// tab not open is the same icon faded.

const BODY = { x: 5, y: 5, width: 14, height: 18, rx: 7 } as const;
// The body's right side, inside its outline.
const SHADE = 'M15 5.68A7 7 0 0 1 19 12V16A7 7 0 0 1 15 22.32Z';
const I = CAPSULE_EDIT.tabIcon;

function Visor({ y = 8.2 }: { y?: number }) {
  return (
    <>
      <Rect x={7} y={y} width={10} height={5} rx={2.5} fill={I.visor} />
      <Circle cx={10} cy={y + 2.5} r={1.05} fill={I.dark} />
      <Circle cx={14} cy={y + 2.5} r={1.05} fill={I.dark} />
    </>
  );
}

export const SlotIcon = memo(function SlotIcon({
  slot,
  on,
  size,
}: {
  slot: LookSlot;
  on: boolean;
  size: number;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      opacity={on ? 1 : I.rest}
      importantForAccessibility="no-hide-descendants"
    >
      {slot === 'c' ? (
        <>
          <Defs>
            <ClipPath id="slot-icon-body">
              <Rect {...BODY} />
            </ClipPath>
          </Defs>
          <G clipPath="url(#slot-icon-body)">
            <Rect x={5} y={5} width={14} height={18} fill={I.pink} />
            <Path d="M5 5h14v8.6L5 18.2Z" fill={I.body} />
            <Path d="M5 5h14v1.6L5 11.4Z" fill={I.yellow} />
          </G>
        </>
      ) : (
        <Rect {...BODY} fill={I.body} />
      )}
      <Path d={SHADE} fill={I.dark} fillOpacity={I.shade} />
      {slot === 'c' || slot === 'm' || slot === 'n' ? <Visor /> : null}
      {slot === 'e' ? (
        <>
          <Rect x={6.2} y={7.4} width={11.6} height={6.4} rx={3.2} fill={I.visor} />
          <Circle cx={9.7} cy={10.6} r={2} fill={I.dark} />
          <Circle cx={14.3} cy={10.6} r={2} fill={I.dark} />
          <Circle cx={10.4} cy={9.9} r={0.7} fill={I.visor} />
          <Circle cx={15} cy={9.9} r={0.7} fill={I.visor} />
        </>
      ) : null}
      {slot === 'h' ? (
        // A beanie over the head: its crown and its band, the visor under it.
        <>
          <Visor y={10} />
          <Path d="M5 8C5 3.8 8.2 1.4 12 1.4S19 3.8 19 8Z" fill={I.yellow} />
          <Rect x={3.6} y={6.8} width={16.8} height={2.8} rx={1.4} fill={I.band} />
        </>
      ) : null}
      {slot === 'f' ? (
        // Round glasses over the visor.
        <>
          <Rect x={7} y={8.2} width={10} height={5} rx={2.5} fill={I.visor} />
          <Circle cx={9.3} cy={10.7} r={2.8} fill={I.lens} stroke={I.frame} strokeWidth={1.6} />
          <Circle cx={14.7} cy={10.7} r={2.8} fill={I.lens} stroke={I.frame} strokeWidth={1.6} />
        </>
      ) : null}
      {slot === 'm' ? (
        <>
          <Path d="M9 15h6a3 3 0 0 1-6 0Z" fill={I.dark} />
          <Path d="M10.4 17.2a1.8 1.2 0 0 1 3.2 0 3 3 0 0 1-3.2 0Z" fill={I.tongue} />
        </>
      ) : null}
      {slot === 'n' ? (
        <>
          <Path
            d="M12 17 7.4 14.4v5.2ZM12 17l4.6-2.6v5.2Z"
            fill={I.bow}
            stroke={I.bow}
            strokeWidth={1}
            strokeLinejoin="round"
          />
          <Circle cx={12} cy={17} r={1.5} fill={I.knot} />
        </>
      ) : null}
    </Svg>
  );
});
