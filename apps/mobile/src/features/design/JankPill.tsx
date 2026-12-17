import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { T, useKit } from '@/aura/kit';
import { spriteStats } from '@/components/capsulePlayer/NativeFx';
import { tr } from '@/i18n/tr';
import { DRAW_LAB, useDrawLab } from '@/lib/drawLab';
import {
  type JankRead,
  jankMeterHere,
  jankRead,
  jankReset,
  jankStart,
  jankStop,
  jankWatch,
  latePercent,
} from '@/lib/jankMeter';
import { Tap } from '@/motion/Tap';
import { KIT } from '@/theme/auraKit';

// Kare sayacı (Ayarlar → Test sürümü): one small line over every screen with the screen's frames
// since the last tap, by the system's own timing (lib/jankMeter.ts): the rate, the frames, the late
// ones and the longest. Scroll a list, read the line; a tap starts over. Touches around it pass
// through. Test builds only.
const READ_MS = 500;

export function JankPill() {
  const on = useDrawLab((s) => s.jank);
  if (!DRAW_LAB || !on) return null;
  return <Pill />;
}

function Pill() {
  const insets = useSafeAreaInsets();
  const { c } = useKit();
  const [read, setRead] = useState<JankRead | null>(null);
  const [sprites, setSprites] = useState(spriteStats);
  const who = useDrawLab((s) => s.jankWho);
  useEffect(() => {
    if (!jankMeterHere || !who) return undefined;
    jankWatch(true);
    return () => jankWatch(false);
  }, [who]);
  useEffect(() => {
    if (!jankMeterHere) return undefined;
    jankStart();
    const timer = setInterval(() => {
      setRead(jankRead());
      setSprites(spriteStats());
    }, READ_MS);
    return () => {
      clearInterval(timer);
      jankStop();
    };
  }, []);
  const t = tr.design.drawLab;
  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', top: insets.top, left: 0, right: 0, alignItems: 'center' }}
    >
      <Tap
        accessibilityLabel={t.jankReset}
        onPress={() => {
          jankReset();
          setRead(jankRead());
        }}
        style={{
          paddingVertical: KIT.size.btnGap / 2,
          paddingHorizontal: KIT.size.liPadX,
          borderRadius: KIT.size.glassRadiusSm,
          borderWidth: KIT.size.edge,
          borderColor: c.glassEdge,
          backgroundColor: c.sheetBase,
        }}
      >
        <T v="fine" ink>
          {jankMeterHere && read
            ? t.jankLine(
                Math.round(read.hz),
                read.frames,
                read.missed ?? 0,
                latePercent(read.frames, read.missed ?? 0),
                read.late,
                Math.round(read.worstMs),
              )
            : t.jankNone}
        </T>
        {sprites.again + sprites.failed > 0 ? (
          <T v="fine" ink>
            {t.spriteLine(sprites.made, sprites.again, sprites.failed)}
          </T>
        ) : null}
        {who
          ? (read?.who ?? []).map((line) => (
              <T key={line} v="fine" ink>
                {line}
              </T>
            ))
          : null}
      </Tap>
    </View>
  );
}
