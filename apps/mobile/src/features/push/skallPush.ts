import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

import { tr } from '@/i18n/tr';
import { env } from '@/lib/env';

// The phone's notification code (modules/skall-push; docs/SPEC_V4.md §4.AB): it fetches what to
// draw with the device key and draws it while the app is closed. A build from before 0.13.0 has no
// such module: it stays on today's pushes (format 1).
type SkallPush = {
  configure(url: string, apiKey: string, texts: Record<string, string>): void;
  setDeviceKey(key: string | null): void;
  setVisibleGroup(group: string | null): void;
  clearGroup(group: string): void;
  refresh(): Promise<void>;
};

const native =
  Platform.OS === 'android' ? requireOptionalNativeModule<SkallPush>('SkallPush') : null;

export const hasNativePush = native !== null;

// Where the push function is and the words the phone draws with (tr.ts → pushNative).
export function configureNativePush(): void {
  native?.configure(`${env.supabaseUrl}/functions/v1/push`, env.supabasePublishableKey, {
    ...tr.pushNative,
  });
}

export function setDeviceKey(key: string | null): void {
  native?.setDeviceKey(key);
}

// The conversation or post on screen: its cards leave the shade and new ones are not drawn while
// it is shown. null when it is left.
export function setVisibleGroup(group: string | null): void {
  native?.setVisibleGroup(group);
}

export function clearPushGroup(group: string): void {
  native?.clearGroup(group);
}
