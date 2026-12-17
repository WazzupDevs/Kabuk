import { type ReactNode, useMemo } from 'react';

import { loopMove, swing } from '@/components/capsulePlayer/loopKit';
import { NativeLoop } from '@/components/capsulePlayer/NativeLoop';

// A small thing hanging from its top's middle, swinging there and back for ever (a set balloon's
// bauble: the accessory canvas's `.fx-sw`, `deg` in `ms`). On the player's clock (NativeLoop);
// still while its screen is not on top, in the background and with reduce motion.
export function Swing({
  width,
  height,
  deg,
  ms,
  children,
}: {
  width: number;
  height: number;
  deg: number;
  ms: number;
  children: ReactNode;
}) {
  const move = useMemo(
    () => loopMove({ ms, ease: 'easeIo', origin: [width / 2, 0], rotate: swing(0, deg) }),
    [ms, width, deg],
  );
  return (
    <NativeLoop move={move} style={{ width, height }}>
      {children}
    </NativeLoop>
  );
}
