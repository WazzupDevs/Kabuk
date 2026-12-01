import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CapIcon } from '@/aura/CapIcon';
import { Glass, T } from '@/aura/kit';
import { tr } from '@/i18n/tr';
import { Tap } from '@/motion/Tap';
import { KAUPHOLL_STAGE } from '@/theme/kauphollStage';
import { useTheme } from '@/theme/ThemeProvider';

// "Oyun yarıda kaldı" over the table (KaupholYarida): the game left half way returns everyone to
// the table without an end. It goes after a while or at a touch. It is the table's, in the app's
// own look, not the hall's.
export function AbandonedNotice({ onDone }: { onDone: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const N = KAUPHOLL_STAGE.notice;
  // The table draws again often: the time runs from the notice's first showing.
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const timer = setTimeout(() => done.current(), N.ms);
    return () => clearTimeout(timer);
  }, [N.ms]);
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute',
        left: N.side,
        right: N.side,
        top: insets.top + N.top,
        zIndex: 50,
      }}
    >
      <Tap testID="kaupholl-abandoned" accessibilityRole="alert" sink={false} onPress={onDone}>
        <Glass
          radius={N.radius}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: N.gap,
            paddingVertical: N.padY,
            paddingHorizontal: N.padX,
          }}
        >
          <View
            style={{
              width: N.disc,
              height: N.disc,
              borderRadius: N.disc / 2,
              backgroundColor: colors.warnSoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <CapIcon name="warn" color={colors.onWarnSoft} />
          </View>
          <View style={{ flex: 1 }}>
            <T v="h3">{tr.kaupholl.abandoned}</T>
          </View>
        </Glass>
      </Tap>
    </View>
  );
}
