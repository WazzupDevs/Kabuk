import { createContext, useContext, useSyncExternalStore } from 'react';

import { motionLimitsOff } from '@/lib/motionLimits';

// What a stream tells its rows about its motion (ChatList holds one and writes to it). A store and
// not a context value (the drawing budget, docs/decisions/cizim-butcesi.md): a scroll's start and
// end and a change in the rows on the screen draw again only the row whose own answer changed.
export type ChatMotion = {
  // True from a drag or a fling's start to a moment after it ends.
  scrolling: () => boolean;
  // The rows whose face moves (lib/faceMovers.ts).
  movers: () => ReadonlySet<string>;
  setScrolling: (next: boolean) => void;
  setMovers: (next: ReadonlySet<string>) => void;
  subscribe: (listener: () => void) => () => void;
};

const NO_MOVERS: ReadonlySet<string> = new Set();

export function createChatMotion(): ChatMotion {
  let scrolling = false;
  let movers = NO_MOVERS;
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((listener) => listener());
  return {
    scrolling: () => scrolling,
    movers: () => movers,
    setScrolling: (next) => {
      if (next === scrolling) return;
      scrolling = next;
      tell();
    },
    setMovers: (next) => {
      if (next === movers) return;
      movers = next;
      tell();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

// Outside a stream: nothing scrolls and no face is among the movers.
export const ChatMotionContext = createContext<ChatMotion>(createChatMotion());

// The stream is being scrolled: what moves in a bubble (a set balloon's ornaments) stands still
// meanwhile. `on` false (the native player draws it, which needs no pause): always false, and the
// row is not drawn again for a scroll.
export function useChatScrolling(on = true): boolean {
  const motion = useContext(ChatMotionContext);
  return useSyncExternalStore(
    motion.subscribe,
    () => on && motion.scrolling() && !motionLimitsOff(),
  );
}

// Whether this row's face moves; a face outside the movers is drawn still. `on` as above.
export function useChatMoves(id: string, on = true): boolean {
  const motion = useContext(ChatMotionContext);
  return useSyncExternalStore(motion.subscribe, () => on && motion.movers().has(id));
}
