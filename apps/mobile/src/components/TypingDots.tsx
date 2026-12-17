import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { SPACING } from '@/theme/tokens';
import { TYPING_KANKI, TYPING_KANKI_XML, typingKeyboardXml } from '@/theme/waits';

import { CachedSvg } from './CachedSvg';
import { loopMove } from './capsulePlayer/loopKit';
import { NativeLoop } from './capsulePlayer/NativeLoop';

// The loops here are the player's (NativeLoop): held while their screen is not on top, still with
// reduce motion.
const T0 = TYPING_KANKI;
const PEN = loopMove({
  ms: T0.penMs,
  ease: 'linear',
  origin: [T0.pen.w / 2, T0.pen.h],
  rotate: [-T0.penDeg, T0.penDeg, -T0.penDeg],
});
const BOB = loopMove({ ms: T0.bobMs, ease: 'linear', y: [0, T0.bob, 0] });
// Lit for its share of the beat, out the rest (the board's `steps(1)`).
const EDGE = 0.001;
const KEYS = T0.keys.map((_, i) => {
  const n = T0.keys.length;
  const from = i / n;
  const to = (i + 1) / n;
  return loopMove({
    ms: T0.keyMs,
    ease: 'linear',
    times: i === 0 ? [0, to - EDGE, to, 1] : [0, from - EDGE, from, to - EDGE, to, 1],
    opacity: i === 0 ? [1, 1, 0, 0] : [0, 0, 1, 1, 0, 0],
  });
});

// "yazıyor" in the Mesajlar row (the owner's pick, 1 Aralık; tuval BekHepsi 5B): a pencil wags
// beside the word. Still with reduce motion. The text beside it says it; the pencil is not read.
export function TypingPen() {
  const T = TYPING_KANKI;
  const box = T.penBox;
  return (
    <View
      style={{ width: box.width, height: box.height, marginLeft: SPACING[1] }}
      importantForAccessibility="no-hide-descendants"
    >
      <NativeLoop
        move={PEN}
        style={{
          position: 'absolute',
          left: T.pen.x,
          top: T.pen.y,
          width: T.pen.w,
          height: T.pen.h,
        }}
      >
        <View
          style={{
            width: T.pen.w,
            height: T.pen.h,
            borderRadius: T.pen.w / 2,
            backgroundColor: T.penColor,
          }}
        />
      </NativeLoop>
    </View>
  );
}

// Beside the DM's typing bubble (BekHepsi 5B, "Klavyede kanki"): a buddy typing on a small
// keyboard, its keys lighting pink one after another and the buddy bobbing with each. The
// keyboard and the buddy are drawn once; only the lit keys and the bob move.
export function TypingKanki() {
  const { scheme } = useTheme();
  const T = TYPING_KANKI;
  return (
    <View
      style={{ width: T.width, height: T.height }}
      importantForAccessibility="no-hide-descendants"
    >
      <View style={{ position: 'absolute', left: 0, top: 0 }}>
        <CachedSvg xml={typingKeyboardXml(scheme)} width={T.width} height={T.height} />
      </View>
      {T.keys.map((k, i) => {
        const move = KEYS[i];
        if (!move) return null;
        return (
          <NativeLoop
            key={i}
            move={move}
            style={{ position: 'absolute', left: k.x, top: k.y, width: k.w, height: k.h }}
          >
            <View
              style={{ width: k.w, height: k.h, borderRadius: k.r, backgroundColor: T.keyOn }}
            />
          </NativeLoop>
        );
      })}
      <NativeLoop
        move={BOB}
        style={{ position: 'absolute', left: 0, top: 0, width: T.width, height: T.height }}
      >
        <CachedSvg xml={TYPING_KANKI_XML} width={T.width} height={T.height} />
      </NativeLoop>
    </View>
  );
}
