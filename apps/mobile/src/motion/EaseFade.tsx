import { type ReactNode, useState } from 'react';
import { View } from 'react-native';
import { EaseView } from 'react-native-ease';

import { useReduceMotion } from '@/lib/useReduceMotion';

// Deneme (teleport-deneme): a part that fades in when it comes and out when it goes, moved by
// Android's own animator (react-native-ease) instead of a worklet: nothing runs in JS or on the
// UI runtime while it fades. false: the caller's earlier Reanimated fade.
export const EASE_ON = true;

type Props = {
  show: boolean;
  ms: number;
  children: ReactNode;
};

// Mounted from the first `show` until the fade out has ended; hidden, it draws nothing.
export function EaseFade({ show, ms, children }: Props) {
  const reduce = useReduceMotion();
  const [here, setHere] = useState(show);
  if (show && !here) setHere(true);
  if (reduce) return show ? <View>{children}</View> : null;
  if (!here) return null;
  return (
    <EaseView
      initialAnimate={{ opacity: 0 }}
      animate={{ opacity: show ? 1 : 0 }}
      transition={{ type: 'timing', duration: ms, easing: 'easeInOut' }}
      pointerEvents={show ? 'auto' : 'none'}
      onTransitionEnd={({ finished }) => {
        if (finished && !show) setHere(false);
      }}
    >
      {children}
    </EaseView>
  );
}
