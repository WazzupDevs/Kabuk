import { pushRoute } from '@shared/navigation.ts';
import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { DISTRICT_NOTICE_TARGET } from '@/features/district/continueNotice';
import { preloadDm } from '@/features/friends/queries';
import {
  configureNativePush,
  hasNativePush,
  onPushArrived,
  setDeviceKey,
} from '@/features/push/skallPush';
import { useSessionStore } from '@/features/auth/session';
import { callAccount } from '@/lib/api';

// In the app, requests and answers show in the UI; system banners are for the background.
export function configureNotifications(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

function easProjectId(): string | null {
  const extra: unknown = Constants.expoConfig?.extra;
  if (typeof extra !== 'object' || extra === null || !('eas' in extra)) return null;
  const eas: unknown = extra.eas;
  if (typeof eas !== 'object' || eas === null || !('projectId' in eas)) return null;
  return typeof eas.projectId === 'string' && eas.projectId !== '' ? eas.projectId : null;
}

// Asked at the first meaningful moment (opening a room to the venue, sending a join request),
// never during onboarding (MVP_SPEC §9 Push). Without an EAS project id, or on any failure, it
// silently does nothing: push is optional and must never block the flow. `ask: false` registers
// only when the permission is already given (each launch, after every sign-in): a guest who only
// joined other tables never got a token before (audit AUTH-2, 28 Ekim).
export async function registerForPush({ ask = true }: { ask?: boolean } = {}): Promise<void> {
  try {
    const projectId = easProjectId();
    if (!projectId) return;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    let { granted } = await Notifications.getPermissionsAsync();
    if (!granted && ask) ({ granted } = await Notifications.requestPermissionsAsync());
    if (!granted) return;

    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    // With the phone's own notification code (0.13.0 on): format 2, the content comes from our
    // server with the device key, never through Expo or Google (docs/SPEC_V4.md §4.AB).
    if (hasNativePush) {
      configureNativePush();
      const res = await callAccount({ action: 'register-push', token, format: 2 });
      setDeviceKey(res.deviceKey ?? null);
      return;
    }
    await callAccount({ action: 'register-push', token });
  } catch {
    // Optional feature: ignore.
  }
}

// On sign-out the token must stop receiving this account's pushes.
export async function unregisterPush(): Promise<void> {
  // The key is revoked on the server too; this phone forgets it and empties the shade.
  setDeviceKey(null);
  try {
    await callAccount({ action: 'register-push', token: null });
  } catch {
    // The session may already be gone.
  }
}

// A tapped push opens its screen (docs/SPEC_V3.md §18.3): Mesajlar for a DM, Bildirimler for a
// friend request. The payload carries only that target (pure/navigation.ts → pushRoute); an old or
// unknown payload opens nothing and never throws. Each response is handled once, also the one that
// started the app.
let handled: string | null = null;

function open(response: Notifications.NotificationResponse): void {
  const id = response.notification.request.identifier;
  if (id === handled) return;
  handled = id;
  // The phone's own "Devam?" notification (features/district/continueNotice.ts): the room with
  // its sheet.
  const data: unknown = response.notification.request.content.data;
  if (
    typeof data === 'object' &&
    data !== null &&
    (data as { target?: unknown }).target === DISTRICT_NOTICE_TARGET
  ) {
    router.navigate({ pathname: '/district/room', params: { ask: '1' } });
    return;
  }
  const route = pushRoute(data);
  if (route) router.navigate(route);
}

// Once per signed-in app session (the (app) group mounts after sign-in and sign-up): the token
// is registered again without asking, so sign-out's unregister and a new install heal by
// themselves.
export function useSilentPushRegistration(): void {
  useEffect(() => {
    void registerForPush({ ask: false });
  }, []);
}

export function usePushNavigation(): void {
  useEffect(() => {
    void Notifications.getLastNotificationResponseAsync()
      .then((last) => {
        if (last) open(last);
      })
      .catch(() => undefined);
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      try {
        open(response);
      } catch {
        // A bad payload must never take the app down.
      }
    });
    return () => sub.remove();
  }, []);
}

// A DM's push reads its conversation at once (the owner's call, 6 Aralık; Telegram's chats open
// with the message already in): only while the app's process lives; a closed app reads it on
// opening as before.
export function usePushPreload(): void {
  const queryClient = useQueryClient();
  const userId = useSessionStore((s) => s.session?.user.id);
  useEffect(() => {
    if (!userId) return;
    return onPushArrived((groups) => {
      for (const group of groups) {
        if (!group.startsWith('dm:')) continue;
        void preloadDm(queryClient, userId, group.slice(3), new Date().toISOString()).catch(
          () => undefined,
        );
      }
    });
  }, [queryClient, userId]);
}
