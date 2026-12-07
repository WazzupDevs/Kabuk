import { type DeviceTier, tierOf } from './deviceTierCore';

let tier: DeviceTier | undefined;

// The phone's strength, read once (deviceTierCore.ts). A build without the native side (an older
// development build) is 'mid': nothing here throws.
export function deviceTier(): DeviceTier {
  if (tier !== undefined) return tier;
  try {
    // Read here, not at the top: a build without the native side throws as the module loads.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const device = require('expo-device') as typeof import('expo-device');
    tier = tierOf(device.totalMemory, device.deviceYearClass);
  } catch {
    tier = 'mid';
  }
  return tier;
}
