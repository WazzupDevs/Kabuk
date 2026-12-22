import { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Btn, Round, Seg, T } from '@/aura/kit';
import { tr } from '@/i18n/tr';
import { useGameAwake } from '@/lib/gameAwake';
import type { SeamSide } from '@/lib/seamScene';
import { SeamStage } from '@/motion/SeamStage';
import { Tap } from '@/motion/Tap';
import { AURA } from '@/theme/aura';
import { DarkScope } from '@/theme/ThemeProvider';
import { SPACING } from '@/theme/tokens';

type View_ = 'scene' | 'counter';
// One step of the counter's last digit.
const NUDGE_MS = 10;

// The stage of Telefondan telefona, the whole screen in the dark on both phones (their frames melt
// into it). A touch puts the buttons away, for a video of the two phones; Android's back leaves it.
export function SeamPlay({
  side,
  offset,
  onClose,
}: {
  side: SeamSide;
  offset: number;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const [size, setSize] = useState({ width, height });
  const insets = useSafeAreaInsets();
  const [view, setView] = useState<View_>('scene');
  const [nudge, setNudge] = useState(0);
  const [bare, setBare] = useState(false);
  useGameAwake(true);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  return (
    <DarkScope on>
      <View
        testID="seam-stage"
        style={styles.stage}
        onLayout={(e) => {
          const box = e.nativeEvent.layout;
          setSize({ width: box.width, height: box.height });
        }}
      >
        <SeamStage
          side={side}
          width={size.width}
          height={size.height}
          offset={offset + nudge}
          counter={view === 'counter'}
        />
        <View style={StyleSheet.absoluteFill}>
          <Tap
            sink={false}
            testID="seam-bare"
            accessibilityLabel={tr.settings.seam.sceneNote}
            onPress={() => setBare((on) => !on)}
            style={size}
          >
            {null}
          </Tap>
        </View>
        {bare ? null : (
          <>
            <View style={[styles.close, { top: insets.top + SPACING[2] }]}>
              <Round
                icon="close"
                label={tr.settings.seam.close}
                testID="seam-close"
                onPress={onClose}
              />
            </View>
            <View style={[styles.foot, { bottom: insets.bottom + SPACING[4] }]}>
              <T v="note" center>
                {view === 'scene' ? tr.settings.seam.sceneNote : tr.settings.seam.counterNote}
              </T>
              <Seg<View_>
                accessibilityLabel={tr.settings.seam.view}
                value={view}
                onChange={setView}
                options={[
                  { value: 'scene', label: tr.settings.seam.scene, testID: 'seam-scene' },
                  { value: 'counter', label: tr.settings.seam.counter, testID: 'seam-counter' },
                ]}
              />
              <View style={styles.nudge}>
                <Btn
                  sm
                  variant="glassy"
                  label={tr.settings.seam.back}
                  testID="seam-back"
                  onPress={() => setNudge((n) => n - NUDGE_MS)}
                />
                <T v="body" strong tabular>
                  {tr.settings.seam.nudge(nudge)}
                </T>
                <Btn
                  sm
                  variant="glassy"
                  label={tr.settings.seam.forward}
                  testID="seam-forward"
                  onPress={() => setNudge((n) => n + NUDGE_MS)}
                />
              </View>
            </View>
          </>
        )}
      </View>
    </DarkScope>
  );
}

const styles = StyleSheet.create({
  stage: { ...StyleSheet.absoluteFill, backgroundColor: AURA.dark.ground },
  close: { position: 'absolute', left: SPACING[4] },
  foot: { position: 'absolute', left: SPACING[5], right: SPACING[5], gap: SPACING[3] },
  nudge: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
