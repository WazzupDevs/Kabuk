import type { ReactNode } from 'react';
import { Image, type ImageSourcePropType, StyleSheet, View } from 'react-native';

import { useKit } from '@/aura/kit';
import { EXPLORE } from '@/theme/explore';
import { gradientStyle } from '@/theme/gradient';

export type PillBucket = keyof typeof EXPLORE.row.pill.fill;

// A venue of Keşfet's list as a pill (the owner's pick, 2 Aralık, K · Hap): fully round ends, the
// venue's picture in a round at the left, the words beside it; how lively fills the pill from the
// left like a gauge, a fade to the bucket's colour ending in a thin line. The map's card keeps the
// ticket (VenueTicket).
export function VenuePill({
  picture,
  art,
  bucket,
  children,
}: {
  picture: ImageSourcePropType;
  // A drawn picture in place of `picture` (Skall Üniversitesi's logo pattern).
  art?: ReactNode;
  bucket: PillBucket;
  children: ReactNode;
}) {
  const { scheme } = useKit();
  const p = EXPLORE.row.pill;
  const tone = p.tone[bucket][scheme];
  return (
    <View
      style={{
        minHeight: p.minHeight,
        borderRadius: p.minHeight / 2,
        overflow: 'hidden',
        backgroundColor: p.ground[scheme],
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: p.border[scheme],
        flexDirection: 'row',
        alignItems: 'center',
        gap: p.gap,
        paddingLeft: p.padLeft,
        paddingRight: p.padRight,
        paddingVertical: p.padY,
      }}
    >
      <View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: p.fill[bucket],
          },
          // No hard edge through the words: the tint comes in and goes out softly (the owner's
          // call, 5 Aralık).
          gradientStyle(
            `linear-gradient(90deg, ${p.fadeFrom} 0%, ${tone.tint} 55%, ${p.fadeFrom} 100%)`,
          ),
        ]}
      />
      <View
        style={{
          width: p.picture,
          height: p.picture,
          borderRadius: p.picture / 2,
          overflow: 'hidden',
        }}
      >
        {art ?? <Image source={picture} style={{ width: p.picture, height: p.picture }} />}
      </View>
      {children}
    </View>
  );
}
