import { router } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';

import { T } from '@/aura/kit';
import { tr } from '@/i18n/tr';
import { Tap } from '@/motion';
import { SCENE_BOX } from '@/motion/setScene';
import { GIFT_CARD } from '@/theme/gifts';
import { SET_PROMO as P } from '@/theme/setPromo';
import { SPACING } from '@/theme/tokens';

import { YILBASI_SCENE } from './setCard/yilbasiScene';
import { SetBalloon } from './SetBalloon';
import { LazyCard } from './LazyScene';

// A set's card in Aktiviteler → Etkinlikler (the owner's ask, 6 Aralık; the accessory canvas →
// KartYilbasi): the Yılbaşı set's living scene (the capsule in the set under its halo, the snow,
// the lights, the sleigh, the chimneys' smoke, the fireworks) with the set's name on its left and
// its chat balloon as a small preview, all one picture on one Skia canvas (the owner's ask,
// 6 Aralık). As round as the cards round it; as wide as the page, its
// height the board's 350 × 148. It opens the set's showcase (app/(app)/set-showcase.tsx).

export function SetPromoCard() {
  const { width: screen } = useWindowDimensions();
  const width = screen - 2 * SPACING[5];
  const unit = width / SCENE_BOX.width;
  return (
    <Tap
      testID="activities-set-card"
      accessibilityRole="button"
      accessibilityLabel={tr.activities.setCard.label}
      onPress={() => router.push('/set-showcase')}
      style={{
        width,
        height: SCENE_BOX.height * unit,
        borderRadius: GIFT_CARD.radius,
        overflow: 'hidden',
        backgroundColor: P.ground,
      }}
    >
      <LazyCard scene={YILBASI_SCENE} width={width} fallback={<Words unit={unit} />} />
    </Tap>
  );
}

// The card's words and balloon as views: only where the canvas does not load (the canvas draws
// them itself, motion/SetCardCanvas.tsx).
function Words({ unit }: { unit: number }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: SCENE_BOX.width,
        height: SCENE_BOX.height,
        transformOrigin: [0, 0, 0],
        transform: [{ scale: unit }],
      }}
    >
      <View
        style={{
          width: P.words.width,
          height: SCENE_BOX.height,
          paddingVertical: P.words.padY,
          paddingLeft: P.words.padLeft,
          gap: P.words.gap,
        }}
      >
        <View
          style={{
            alignSelf: 'flex-start',
            flexDirection: 'row',
            alignItems: 'center',
            gap: P.tag.gap,
            height: P.tag.height,
            paddingHorizontal: P.tag.padX,
            borderRadius: P.tag.height / 2,
            backgroundColor: P.tag.ground,
            marginBottom: P.tag.bottom,
          }}
        >
          <View
            style={{
              width: P.tag.gem,
              height: P.tag.gem,
              borderRadius: P.tag.gemRadius,
              backgroundColor: P.tag.gemInk,
              transform: [{ rotate: '45deg' }],
            }}
          />
          <T v="bucket" color={P.tag.ink} lines={1}>
            {tr.activities.setCard.tag}
          </T>
        </View>
        <T v="semtTitle" color={P.title} lines={1} fit>
          {tr.activities.setCard.title}
        </T>
        <T v="pageSub" color={P.sub} lines={1} fit>
          {tr.activities.setCard.sub}
        </T>
        <View style={{ position: 'absolute', left: P.words.padLeft, bottom: P.balloon.bottom }}>
          <SetBalloon text={tr.activities.setCard.balloon} />
        </View>
      </View>
    </View>
  );
}
