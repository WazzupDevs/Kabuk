import { useCallback, useEffect, useState } from 'react';

import { betterFit, type ClockFit, sampleFit } from '@shared/clockSync.ts';
import { askServerClock } from '@/lib/api';

// How far this phone's clock is from the server's (deneme özelliği phone_to_phone): a few questions
// one after another as the page opens, then two now and then while it stays open. The best answer is
// kept (@shared/clockSync.ts → betterFit).
const FIRST_ASKS = 10;
const LATER_ASKS = 2;
const ASK_GAP_MS = 120;
const AGAIN_MS = 10_000;

export type ServerClock = {
  state: 'syncing' | 'ready' | 'failed' | 'old';
  fit: ClockFit | null;
  retry: () => void;
};

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function useServerClock(): ServerClock {
  const [state, setState] = useState<ServerClock['state']>('syncing');
  const [fit, setFit] = useState<ClockFit | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let best: ClockFit | null = null;

    const ask = async (times: number, first: boolean) => {
      let old = false;
      for (let i = 0; i < times && live; i++) {
        try {
          const sample = await askServerClock();
          old = sample === null;
          if (sample) best = betterFit(best, sampleFit(sample));
        } catch {
          // A lost question teaches nothing; the ones after it may come back.
        }
        await pause(ASK_GAP_MS);
      }
      if (!live) return;
      setFit(best);
      if (first) setState(best ? 'ready' : old ? 'old' : 'failed');
      if (best) timer = setTimeout(() => void ask(LATER_ASKS, false), AGAIN_MS);
    };

    void ask(FIRST_ASKS, true);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [round]);

  const retry = useCallback(() => {
    setState('syncing');
    setRound((n) => n + 1);
  }, []);
  return { state, fit, retry };
}
