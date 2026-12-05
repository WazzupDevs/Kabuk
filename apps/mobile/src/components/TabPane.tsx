import { type ReactNode, useEffect, useState } from 'react';
import { View } from 'react-native';

import { MOTION } from '@/theme/aura';

// A tab's page that stays built once built (the owner's report, 26 Kasım: every tab switch built
// its page again, a few hundred ms, behind the switch's slide). The way Mekan's "Masalar | Akış"
// already worked (venue.tsx, 25 Kasım) and Telegram Android's pages: a switch only shows one page
// and hides the others; nothing is built again, and its arrival (Reveal) does not play again.

const HIDDEN = { display: 'none' } as const;

// How long a screen's arrival plays: its last part's delay and its fade (aura/Reveal, Screen's
// cascade).
const ARRIVAL_MS = MOTION.stagger.max * MOTION.stagger.part + MOTION.dissolve.inMs;

// The tabs built so far: the chosen one at once, the others once the screen's arrival has played,
// so even the first switch finds its page ready. Not on InteractionManager: it ran before the
// first frames, and a page out of sight made them some 100 ms longer (Keşfet's Semt, 5 Aralık).
export function useBuiltTabs<T extends string>(tab: T, all: readonly T[]): ReadonlySet<T> {
  const [built, setBuilt] = useState<ReadonlySet<T>>(() => new Set([tab]));
  if (!built.has(tab)) setBuilt(new Set([...built, tab]));
  const key = all.join('|');
  useEffect(() => {
    const id = setTimeout(
      () => setBuilt((now) => (all.every((t) => now.has(t)) ? now : new Set([...now, ...all]))),
      ARRIVAL_MS,
    );
    return () => clearTimeout(id);
    // `all` is read through its key: a new array of the same tabs is the same tabs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return built;
}

// One tab's page: nothing until it is built, then shown or hidden.
export function TabPane({
  built,
  shown,
  grow,
  children,
}: {
  built: boolean;
  shown: boolean;
  // Filling the room it stands in (Mesajlar: the empty and loading states centre in it).
  grow?: boolean;
  children: ReactNode;
}) {
  if (!built) return null;
  return <View style={shown ? (grow ? GROW : undefined) : HIDDEN}>{children}</View>;
}
const GROW = { flexGrow: 1 } as const;
