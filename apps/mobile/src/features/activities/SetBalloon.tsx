import { View } from 'react-native';

import { T } from '@/aura/kit';
import { CachedSvg } from '@/components/CachedSvg';
import { Swing } from '@/motion/Swing';
import { gradientStyle } from '@/theme/gradient';
import { SET_PROMO, SET_PROMO_BAUBLE, SET_PROMO_GARLAND, SET_PROMO_GIFT } from '@/theme/setPromo';

// The Yılbaşı set's chat balloon (the accessory canvas → `.b-ylb`): red in a gold line, a garland
// over it, a gift at its foot, a bauble swinging at its top right. Alone it carries all three; in
// a run of one person's balloons the first keeps the top's (garland, bauble) and the last the
// foot's (gift), and the corners on the writer's side are tight between them (docs/SPEC_V4.md →
// "Set balonu grubu").
export function SetBalloon({ text, part }: { text: string; part?: 'first' | 'last' }) {
  const b = SET_PROMO.balloon;
  const top = part !== 'last';
  const foot = part !== 'first';
  return (
    <View
      style={[
        {
          alignSelf: 'flex-start',
          paddingHorizontal: b.padX,
          paddingVertical: b.padY,
          borderRadius: b.radius,
          borderTopLeftRadius: top ? b.radius : b.tail,
          borderBottomLeftRadius: b.tail,
          borderWidth: b.line,
          borderColor: b.lineInk,
        },
        gradientStyle(b.ground),
      ]}
    >
      <T v="kesfetName" color={b.ink} lines={1}>
        {text}
      </T>
      {top ? (
        <View
          style={{
            position: 'absolute',
            left: b.garland.left,
            top: b.garland.top,
            width: '90%',
            height: b.garland.height,
          }}
        >
          <CachedSvg xml={SET_PROMO_GARLAND} width="100%" height={b.garland.height} />
        </View>
      ) : null}
      {foot ? (
        <View style={{ position: 'absolute', right: b.gift.right, bottom: b.gift.bottom }}>
          <CachedSvg xml={SET_PROMO_GIFT} width={b.gift.side} height={b.gift.side} />
        </View>
      ) : null}
      {top ? (
        <View style={{ position: 'absolute', right: b.bauble.right, top: b.bauble.top }}>
          <Swing
            width={b.bauble.width}
            height={b.bauble.height}
            deg={b.bauble.swing}
            ms={b.bauble.ms}
          >
            <CachedSvg xml={SET_PROMO_BAUBLE} width={b.bauble.width} height={b.bauble.height} />
          </Swing>
        </View>
      ) : null}
    </View>
  );
}
