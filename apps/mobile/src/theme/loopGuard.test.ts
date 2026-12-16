import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

const mobile = join(import.meta.dirname, '..', '..');

// A motion that goes on by itself (a loader, the live dot, the steam, the typing dots, a timer's
// pulse) runs on React Native's native driver, not on Reanimated: on Android every frame of a
// Reanimated loop commits the whole UI tree (its native flag ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS
// is off), which kept the main thread busy on every frame on a long screen (WazzupDevs/Kabuk#201:
// the v46 gallery, Keşfet's list). Reanimated stays for motions that end by themselves (a press, a
// row coming in, a field's ring).
const SOURCES = ['app', 'src'];

// Where a Reanimated frame loop stays, and why.
const FRAME_LOOPS: Record<string, string> = {
  // The old Şarkıda Geçsin's record and equaliser: the game goes in step 4.5 (owner, 21 October:
  // not to be touched).
  'src/components/game/Vinyl.tsx': 'old game, goes in 4.5',
  // Only while the launch curtain plays; its clock stops when the curtain goes.
  'src/features/launch/LaunchCurtain.tsx': 'launch only',
  // Çizim ölçümü's frame counter: only while the lab is open, in test builds.
  'src/features/design/DrawLabPanel.tsx': 'draw lab only',
  // Kapsül ölçümü's frame gaps: the callback is active only during its 30 s, in test builds.
  'src/features/design/capsuleMeasurePreview.tsx': 'capsule measure only',
  // The stress test's one Skia canvas (kapsul-hareket-yontemi.md → Stres): the measuring route only.
  'src/features/design/gorsel/stres/StresCanvas.tsx': 'stress test only',
  // Lottie deneme's clock (docs/decisions/lottie-deneme.md): only on its route, in test builds.
  'src/features/design/lottieLab.tsx': 'Lottie trial only',
  // The capsule's Skia drawing (skia-build-plani.md → P6): a Skia canvas takes only a shared value,
  // and its clock moves the canvas's own drawing, no view's props. Behind CAPSULE_SKIA (Süsle) and
  // the lab's switch; held only while the drawing moves (FxSvg → useLoopActive, reduce motion).
  'src/components/FxSkia.tsx': 'Skia drawing, behind its switch',
  // Kapsülünü süsle's floating capsule (iskelet.md → 5.10): an SVG under a view the native driver
  // moves was not drawn until the move ended (CapsuleStage, 27 Ekim), and the float never ends. Only
  // transform and opacity (synchronous UI props); held only while the screen is on top with the app
  // in front (useLoopActive), still with reduce motion.
  'src/motion/Float.tsx': 'Süsle float, SVG under it',
  // Kapsülünü süsle's ground (tuval A3, 26 Kasım): a Skia canvas takes only shared values, its one
  // clock moves the canvas's own drawing, no view's props; held while the screen is not on top
  // (useLoopActive), still with reduce motion.
  'src/motion/AuraBackdrop.tsx': 'Süsle ground, Skia drawing',
  // The opened gift card's Geçit ground (27 Kasım): the same, a Skia canvas on one clock.
  'src/motion/GecitGround.tsx': 'opened gift card ground, Skia drawing',
};

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const sources = SOURCES.flatMap((d) => files(join(mobile, d))).map((path) => ({
  file: relative(mobile, path).split('\\').join('/'),
  text: readFileSync(path, 'utf8'),
}));

describe('motions that go on by themselves', () => {
  it('do not loop on Reanimated (withRepeat, useFrameCallback), but where listed', () => {
    const found = sources
      .filter((s) => /\bwithRepeat\b|\buseFrameCallback\b/.test(s.text))
      .map((s) => s.file);
    expect(found.sort()).toEqual(Object.keys(FRAME_LOOPS).sort());
  });

  it('loop on the native driver (Animated.loop with useNativeDriver: true only)', () => {
    const loops = sources.filter((s) => /\bAnimated\.loop\(/.test(s.text));
    expect(loops.length).toBeGreaterThan(0);
    for (const s of loops) {
      expect(s.text, s.file).toMatch(/useNativeDriver: true/);
      expect(s.text, s.file).not.toMatch(/useNativeDriver: false/);
    }
  });

  it('the loaders: the mark loops on the native driver', () => {
    const mark = sources.find((s) => s.file === 'src/components/Mark.tsx')?.text ?? '';
    expect(mark).toMatch(/Animated\.loop\(run\)/);
    expect(mark).toMatch(/useNativeDriver: true/);
    expect(mark).not.toMatch(/react-native-reanimated/);
  });
});
