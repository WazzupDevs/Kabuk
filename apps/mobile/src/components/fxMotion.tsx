import { createContext, type ReactNode, useContext } from 'react';

import { createLru } from '@/lib/lru';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { stillSvg } from '@/theme/capsuleFx';

// Where the accessories move (the owner's call, 7 Kasım): the opened card, the profile's capsule,
// Kapsülünü süsle's big capsule, the venue chat, the table and its games. Everywhere else (lists,
// Süsle's small capsules, the pack's card under the rip) a drawing is still, as the boards draw it.
export const FxMotion = createContext(false);

export function FxMoves({ children, on = true }: { children: ReactNode; on?: boolean }) {
  return <FxMotion.Provider value={on}>{children}</FxMotion.Provider>;
}

// Whether a drawing here moves (FxMoves), with reduce motion off: the native player's choice
// (capsulePlayer/NativeFx.tsx) between itself and the still picture.
export function useFxMoving(xml: string): boolean {
  const moves = useContext(FxMotion);
  const reduceMotion = useReduceMotion();
  return moves && !reduceMotion && xml.includes(' data-fx="');
}

// stillSvg's result for a text, made once.
const stills = createLru<string>(600);
export function stillOf(xml: string): string {
  const hit = stills.get(xml);
  if (hit !== undefined) return hit;
  const made = stillSvg(xml);
  stills.set(xml, made);
  return made;
}
