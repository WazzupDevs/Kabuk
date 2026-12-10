import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

// Kare sayacı's native side (modules/skall-glass → JankMeter.kt, androidx JankStats): the screen's
// frames by the system's own timing, so 120 Hz is counted as 120 Hz. Android only; a build from
// before it has no such functions and the counter says so.
// `missed`: frames past the screen's own deadline (8.3 ms at 120 Hz); `late`: past twice that.
export type JankRead = {
  frames: number;
  late: number;
  missed?: number;
  worstMs: number;
  hz: number;
  // Çizdireni bul: the views that asked for the most frames, each "count× what @x,y".
  who?: string[];
};
type Native = {
  jankStart?: () => Promise<void>;
  jankStop?: () => Promise<void>;
  jankReset?: () => void;
  jankRead?: () => JankRead;
  jankWatch?: (on: boolean) => Promise<void>;
};
const native = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('SkallGlass') : null;

export const jankMeterHere = typeof native?.jankRead === 'function';

export function jankStart(): void {
  void native?.jankStart?.().catch(() => undefined);
}

export function jankStop(): void {
  void native?.jankStop?.().catch(() => undefined);
}

export function jankWatch(on: boolean): void {
  void native?.jankWatch?.(on).catch(() => undefined);
}

export function jankReset(): void {
  native?.jankReset?.();
}

export function jankRead(): JankRead | null {
  return native?.jankRead?.() ?? null;
}

// The late frames' share, one decimal, with the Turkish comma.
export function latePercent(frames: number, late: number): string {
  if (frames <= 0) return '0';
  return (Math.round((late / frames) * 1000) / 10).toString().replace('.', ',');
}
