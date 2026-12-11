import { Redirect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect } from 'react';

import { AppToast } from '@/components/AppToast';
import { OverlayHost } from '@/components/OverlayHost';
import { GateState } from '@/features/design/gorsel/GateState';
import { dropMenu, MenuHost } from '@/motion/Menu';
import { MenuLayer } from '@/motion/menuLayer';
import { setSpriteMode } from '@/components/capsulePlayer/NativeFx';
import {
  setGateMotionLive,
  setMotionLimitsOff,
  setNativeCapsulesOn,
  setRasterOn,
} from '@/lib/motionLimits';
import { designPickerEnabled } from '@/theme/ThemeProvider';
import { setPartsOff } from '@/lib/drawLab';

// The visual gate's route (CLAUDE.md → Görsel kapı): masa:///gorsel?durum=<key>&tema=light|dark
// &sayfa=<0…>&sayfalar=<n>[&genislik=<dp>]&n=<shot>, opened by the gate's Maestro flows
// (scripts/visual/flow.ts).
// Outside the signed-in groups: a gate state needs no account. Test builds only. Every shot mounts
// a fresh state (its key), and the screens of the shots before it are dropped from the stack: the
// gate opens one state after another in the running app.
export default function GorselScreen() {
  const navigation = useNavigation();
  useEffect(() => {
    if (!designPickerEnabled) return;
    const state = navigation.getState();
    const current = state?.routes[state.index];
    if (state && current && state.routes.length > 1) {
      // React Navigation's CommonActions.reset, which this package does not import directly.
      navigation.dispatch({ type: 'RESET', payload: { ...state, index: 0, routes: [current] } });
    }
  }, [navigation]);
  const p = useLocalSearchParams<{
    durum?: string;
    tema?: string;
    sayfa?: string;
    sayfalar?: string;
    genislik?: string;
    n?: string;
    sinir?: string;
    resim?: string;
    canli?: string;
    yerel?: string;
    fps?: string;
    bir?: string;
    birles?: string;
    kapat?: string;
  }>();
  // Test builds only, before anything reads the link: in a store build any web page or message can
  // open masa:///gorsel, and these switches outlive the route (the capsules' frame rate, the
  // chat's motion limits, parts of the drawing turned off) until the app restarts.
  if (designPickerEnabled) {
    // Measuring: the chat's motion limits off (lib/motionLimits.ts), before the state mounts.
    setMotionLimitsOff(p.sinir === '0');
    setRasterOn(p.resim === '1');
    setGateMotionLive(p.canli === '1');
    setNativeCapsulesOn(p.yerel === '1' ? true : p.yerel === '0' ? false : null);
    setSpriteMode(Number(p.fps ?? 0), p.bir === '1', p.birles === '1');
    // Measuring: parts turned off (lib/drawLab.ts → Çizim ölçümü's parts), e.g. `&kapat=golge,buzlu`.
    setPartsOff(p.kapat ?? '');
  }
  // A menu the shot before opened (its store outlives the route) is not this shot's.
  useEffect(() => {
    dropMenu();
  }, [p.n]);
  if (!designPickerEnabled) return <Redirect href="/" />;
  return (
    <>
      {/* The menus a screen opens (menuLayer.tsx), as in the signed-in group's layout. */}
      <MenuLayer>
        <GateState
          key={p.n ?? '0'}
          shot={p.n ?? '0'}
          stateKey={p.durum ?? ''}
          scheme={p.tema === 'dark' ? 'dark' : 'light'}
          page={Number(p.sayfa ?? 0)}
          pages={Math.max(1, Number(p.sayfalar ?? 1))}
          width={p.genislik ? Number(p.genislik) : undefined}
        />
        {/* The menus a screen opens with openMenu (motion/Menu.tsx): drawn here, never in it. */}
        <MenuHost />
      </MenuLayer>
      {/* The confirmation dialogs a screen opens (`confirm`, overlayStore.ts): the signed-in
          group's layout draws them, this route is outside it. */}
      <AppToast />
      <OverlayHost />
    </>
  );
}
