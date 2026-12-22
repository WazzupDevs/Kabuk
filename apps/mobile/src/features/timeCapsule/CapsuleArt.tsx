import type { CapsuleKind } from '@shared/timeCapsule.ts';
import { StyleSheet, View } from 'react-native';

import { T, Tag } from '@/aura/kit';
import { CachedSvg } from '@/components/CachedSvg';
import { tr } from '@/i18n/tr';
import { gradientStyle } from '@/theme/gradient';
import { CAPSULE_ART, CAPSULE_STARS, TIME_CAPSULE_LOOK } from '@/theme/timeCapsule';

const L = TIME_CAPSULE_LOOK;

// The capsule itself, sealed or open (theme/timeCapsule.ts), `height` high.
export function CapsuleArt({
  kind,
  height,
  open,
}: {
  kind: CapsuleKind;
  height: number;
  open?: boolean;
}) {
  const art = CAPSULE_ART[kind][open ? 'opened' : 'sealed'];
  return <CachedSvg xml={art.xml} width={Math.round(height * art.ratio)} height={height} />;
}

// The night with its still stars, filling what it is in.
export function Night({ ground }: { ground: string }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, gradientStyle(ground)]}>
      {CAPSULE_STARS.map((s, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: s.left,
            top: s.top,
            width: s.size,
            height: s.size,
            borderRadius: s.size / 2,
            opacity: s.opacity,
            backgroundColor: L.star,
          }}
        />
      ))}
    </View>
  );
}

export function KindTag({ kind }: { kind: CapsuleKind }) {
  return <Tag label={tr.timeCapsule.kinds[kind]} colors={L.kinds[kind]} />;
}

// What the capsule says, on its paper: the kind, the words and the day.
export function CapsulePaper({
  kind,
  body,
  daysAgo,
  small,
}: {
  kind: CapsuleKind;
  body: string;
  daysAgo: number;
  // Over its answers, in the page's own size.
  small?: boolean;
}) {
  const P = L.paper;
  return (
    <View
      testID="time-capsule-paper"
      style={{
        alignSelf: 'stretch',
        gap: P.gap,
        padding: P.pad,
        borderRadius: P.radius,
        backgroundColor: P.fill,
        boxShadow: small ? undefined : P.shadow,
      }}
    >
      <KindTag kind={kind} />
      <T v={small ? 'body' : 'locateTitle'} color={P.ink}>
        {body}
      </T>
      <T v="fine" color={P.note}>
        {tr.timeCapsule.daysAgo(daysAgo)}
      </T>
    </View>
  );
}
