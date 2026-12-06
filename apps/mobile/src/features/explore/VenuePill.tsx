import type { ReactNode } from 'react';
import { Image, type ImageSourcePropType, View } from 'react-native';

import { useKit } from '@/aura/kit';
import { KIT } from '@/theme/auraKit';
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
  const { c, scheme } = useKit();
  const p = EXPLORE.row.pill;
  const tone = p.tone[bucket][scheme];
  return (
    // Flat in both schemes (the owner's pick, 6 Aralık, A: X's way): no pill, the screen's width,
    // the page's side in, a hairline under it from where the words start.
    <View
      style={{
        minHeight: p.minHeight,
        overflow: 'hidden',
        flexDirection: 'row',
        alignItems: 'center',
        gap: p.gap,
        paddingVertical: p.padY,
        paddingHorizontal: EXPLORE.row.padX,
      }}
    >
      {/* A quiet venue's grey gauge is left out (the owner's call, 6 Aralık: a grey smudge at its
          left); a few tables and crowded keep theirs. */}
      {bucket === 'calm' ? null : (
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
      )}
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
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: EXPLORE.row.padX + p.picture + p.gap,
          right: 0,
          bottom: 0,
          height: KIT.size.hair,
          backgroundColor: c.hair,
        }}
      />
    </View>
  );
}
