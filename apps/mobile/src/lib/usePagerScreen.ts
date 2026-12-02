import { useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { BackHandler } from 'react-native';

import type { PagerControl } from '@/motion/TabPager';

type Nav = {
  addListener: (event: 'tabPress', listener: () => void) => () => void;
  isFocused: () => boolean;
  getParent: () => Nav | undefined;
  getState: () => { type?: string } | undefined;
};

// The tab navigator over a screen (the screen may sit in its tab's own stack).
function tabsOf(navigation: Nav): Nav {
  let at: Nav | undefined = navigation;
  while (at && at.getState()?.type !== 'tab') at = at.getParent();
  return at ?? navigation;
}

// A tab's screen with pages side by side (TabPager), as X and Telegram behave (the owner's call,
// 2 Aralık): a press on its tab while it is open takes the shown page to its top, and Android's
// back on any page but the first goes to the first before it leaves the app.
export function usePagerScreen(control: PagerControl, index: number, toFirst: () => void): void {
  const navigation = useNavigation() as unknown as Nav;
  useEffect(
    () =>
      tabsOf(navigation).addListener('tabPress', () => {
        if (navigation.isFocused()) control.toTop(index);
      }),
    [navigation, control, index],
  );
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (index === 0) return false;
        toFirst();
        return true;
      });
      return () => sub.remove();
    }, [index, toFirst]),
  );
}
