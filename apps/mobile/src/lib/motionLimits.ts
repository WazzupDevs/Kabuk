// Measuring only (docs/decisions/kapsul-hareket-yontemi.md): the chat's motion limits off (every
// face and set balloon on the screen moves, also while the stream scrolls). Set by the visual
// gate's route (`masa:///gorsel?…&sinir=0`) before the state mounts; never in the app itself.
let off = false;

export function motionLimitsOff(): boolean {
  return off;
}

export function setMotionLimitsOff(value: boolean): void {
  off = value;
}

// Measuring: the capsules' pictures drawn as images (components/RasterSvg.tsx), `&resim=1`.
let raster = false;

export function rasterOn(): boolean {
  return raster;
}

export function setRasterOn(value: boolean): void {
  raster = value;
}

// Measuring: every gate state with its motion running, as the app shows it (`&canli=1`); the
// gate otherwise holds motion still for steady shots (GateState.tsx).
let gateLive = false;

export function gateMotionLive(): boolean {
  return gateLive;
}

export function setGateMotionLive(value: boolean): void {
  gateLive = value;
}

// Measuring: capsules drawn by the native player (features/design/gorsel/stres/NativeCapsule.tsx;
// `&yerel=1`), and its clock's mode (`&fps=60`, `&bir=1`: CapsuleSpriteView.kt → SpriteClock).
let nativeCapsules = false;

export function nativeCapsulesOn(): boolean {
  return nativeCapsules;
}

export function setNativeCapsulesOn(value: boolean): void {
  nativeCapsules = value;
}
