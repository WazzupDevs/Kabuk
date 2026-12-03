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
