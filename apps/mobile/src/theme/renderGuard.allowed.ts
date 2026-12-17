// renderGuard.test.ts: the files that still open a Modal (a window of their own). A layer that
// opens over a screen is drawn in the app's layer (motion/menuLayer.tsx) instead (CLAUDE.md →
// Çizim bütçesi, 21 Kasım). A ratchet: a new file fails, a listed file that no longer opens one must
// leave the list. Deneme (teleport-deneme): the dialog, the photo and the request open in
// motion/OverlayWindow.tsx, whose Modal, like the sheet's and the layer's, is the way back only
// (OVERLAY_PORTAL false).
export const MODAL_ALLOWED: readonly string[] = [
  'src/features/games/FirstGameIntro.tsx',
  'src/motion/OverlayWindow.tsx',
  'src/motion/Sheet.tsx',
  'src/motion/menuLayer.tsx',
];
