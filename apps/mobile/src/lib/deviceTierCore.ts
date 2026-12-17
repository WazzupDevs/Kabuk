// How strong the phone is, from what it says about itself (expo-device; deviceTier.ts reads it).
// Three steps, so a screen can spend less on a weak phone (fewer living capsules, shadows, motion)
// without measuring anything itself. Memory decides; the year class only where memory is unknown.
export type DeviceTier = 'low' | 'mid' | 'high';

const GB = 1024 ** 3;
// A phone sold as "3 GB" reports a little under it, one sold as "8 GB" a little under 8.
export const LOW_BELOW_BYTES = 3.5 * GB;
export const HIGH_FROM_BYTES = 7 * GB;
export const LOW_YEAR = 2016;
export const HIGH_YEAR = 2021;

export function tierOf(totalMemory: number | null, yearClass: number | null): DeviceTier {
  if (totalMemory !== null && totalMemory > 0) {
    if (totalMemory < LOW_BELOW_BYTES) return 'low';
    return totalMemory >= HIGH_FROM_BYTES ? 'high' : 'mid';
  }
  if (yearClass !== null && yearClass > 0) {
    if (yearClass <= LOW_YEAR) return 'low';
    return yearClass >= HIGH_YEAR ? 'high' : 'mid';
  }
  // Nothing known: neither spared nor loaded.
  return 'mid';
}
