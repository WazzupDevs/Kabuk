import { type ReactNode, useEffect, useState } from 'react';
import { BackHandler, Modal, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Portal } from 'react-native-teleport';

import { useLeaveKeyboard } from '@/lib/modalKeyboard';

// Deneme (teleport-deneme): what opens over every screen (sheet, dialog, request, photo, the
// menus' layer) is drawn in the root's overlay host (app/_layout.tsx → PortalHost) instead of a
// Modal window of its own. The content stays in its owner's React tree and only its place on the
// screen moves: no window for Android to build as it opens, nothing copied into another tree.
// Later ones stand over earlier ones (the host appends in mount order). false: the Modal windows.
export const OVERLAY_PORTAL = true;
export const OVERLAY_HOST = 'overlay';

type Props = {
  // Android's back: the last one opened hears it first.
  onBack?: () => void;
  // On the screen: at once in the host, the window's own `onShow` in a Modal.
  onShow?: () => void;
  // The Modal's own fade (the photo's); the host draws what it is given.
  modalFade?: boolean;
  children: ReactNode;
};

// Mounted while its content is on the screen: the owner unmounts it when the content has left.
export function OverlayWindow({ onBack, onShow, modalFade, children }: Props) {
  // Whatever opens here lets go of the focused field, as every Modal does.
  useLeaveKeyboard(true);
  // Once, as it comes: the first `onShow` it was given.
  const [show] = useState(() => onShow);
  useEffect(() => {
    if (OVERLAY_PORTAL) show?.();
  }, [show]);
  useEffect(() => {
    if (!OVERLAY_PORTAL || !onBack) return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [onBack]);
  if (OVERLAY_PORTAL) {
    return (
      <Portal hostName={OVERLAY_HOST}>
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          {children}
        </View>
      </Portal>
    );
  }
  return (
    <Modal
      transparent
      animationType={modalFade ? 'fade' : 'none'}
      statusBarTranslucent
      navigationBarTranslucent
      visible
      onShow={onShow}
      onRequestClose={onBack ?? noop}
    >
      {/* A Modal is a window of its own: gestures need their own root there. */}
      <GestureHandlerRootView style={{ flex: 1 }}>{children}</GestureHandlerRootView>
    </Modal>
  );
}

function noop() {}
