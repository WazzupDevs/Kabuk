import { Fragment, useState } from 'react';
import { Text, type TextStyle, View } from 'react-native';

import { loopMove } from '@/components/capsulePlayer/loopKit';
import { NativeLoop } from '@/components/capsulePlayer/NativeLoop';
import { useLoopActive } from '@/components/Loader';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { KIT } from '@/theme/auraKit';

// What is live, said by its words (the owner's pick, 2 Aralık, canlılık noktası M "Işık
// süzmesi"; in place of the live dot): a light glides over the words from left to right, then
// rests a moment. The light is a band of the same words in a lighter ink, cut out of a window
// that moves across them (soft edges from wider, fainter bands round it), on the player's clock. Still
// with reduce motion, and only while its screen is in view (useLoopActive).
export function LiveShine({
  text,
  style,
  color,
  light,
  maxFontSizeMultiplier,
  testID,
}: {
  text: string;
  style: TextStyle;
  color: string;
  // The light's ink.
  light: string;
  maxFontSizeMultiplier?: number;
  testID?: string;
}) {
  const reduce = useReduceMotion();
  const active = useLoopActive();
  const S = KIT.liveShine;
  const [width, setWidth] = useState(0);
  const moving = !reduce && active && width > 0;
  // Across in `ms`, then at rest for `restMs`, then again from the left.
  const times = [0, S.ms / (S.ms + S.restMs), 1];
  const glide = (from: number, to: number) =>
    loopMove({ ms: S.ms + S.restMs, ease: 'quad', times, x: [from, to, to] });

  const words = (ink: string) => (
    <Text
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      numberOfLines={1}
      style={[style, { color: ink }]}
    >
      {text}
    </Text>
  );
  // The window moves across, the words inside it move back by as much: they stand still, lit
  // where the window is. Both on the player's clock (NativeLoop).
  const band = (share: number, opacity: number) => {
    const w = Math.max(1, width * share);
    return (
      <NativeLoop
        move={glide(-w, width)}
        style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: w }}
      >
        <View style={{ flex: 1, overflow: 'hidden', opacity }}>
          <NativeLoop
            move={glide(w, -width)}
            style={{ position: 'absolute', left: 0, top: 0, width }}
          >
            {words(light)}
          </NativeLoop>
        </View>
      </NativeLoop>
    );
  };
  return (
    <View testID={testID} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {words(color)}
      {moving ? (
        <>
          {S.bands.map(([share, opacity]) => (
            <Fragment key={share}>{band(share, opacity)}</Fragment>
          ))}
        </>
      ) : null}
    </View>
  );
}
