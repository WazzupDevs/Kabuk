// A kit text style as Skia's paragraph has it (a text drawn inside a Skia picture: the set card's
// words, motion/SetCardCanvas.tsx): the size, the weight read from the face's name, the letter
// spacing, and the line as a multiple of the size. `k` shrinks it (a line fitted to its room).
type KitText = {
  fontFamily?: string;
  fontSize?: number;
  lineHeight?: number;
  letterSpacing?: number;
};

export function skiaText(kind: KitText, k = 1) {
  const size = kind.fontSize ?? 1;
  return {
    fontSize: size * k,
    fontStyle: { weight: Number((kind.fontFamily ?? '').split('_')[1]?.slice(0, 3)) || 400 },
    letterSpacing: (kind.letterSpacing ?? 0) * k,
    heightMultiplier: (kind.lineHeight ?? size) / size,
    halfLeading: true,
  };
}
