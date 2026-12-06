import { requireOptionalNativeModule } from 'expo';
import { useEffect, useEffectEvent } from 'react';
import { Platform } from 'react-native';

import { codeIn } from '@/features/auth/smsText';

// The sign-in code read from its SMS (modules/skall-auth; the owner's call, 6 Aralık): Android's
// SMS Retriever, no permission asked. Play services gives the app only a message that ends with
// this build's own hash (the server adds it: `SMS_APP_HASH`, _shared/pure/sms.ts) and only for
// five minutes after the listening starts. The message is read here for its digits and kept
// nowhere. A build without the module, iOS, or a server that adds no hash: the code is typed (or
// offered by the keyboard) as before.
type SkallAuth = {
  listenForSms(): Promise<boolean>;
  stopSms(): void;
  smsHash(): string | null;
  integrityToken(cloudProject: string, requestHash: string): Promise<string | null>;
  addListener(name: 'sms', listener: (event: { message?: string }) => void): { remove(): void };
};

const native =
  Platform.OS === 'android' ? requireOptionalNativeModule<SkallAuth>('SkallAuth') : null;

// Listens for the code's SMS while the screen is shown; `again` changing (a code sent again)
// starts the five minutes anew.
export function useSmsCode(length: number, again: number, onCode: (code: string) => void): void {
  const heard = useEffectEvent(onCode);
  useEffect(() => {
    if (!native) return undefined;
    const sub = native.addListener('sms', (event) => {
      const code = typeof event.message === 'string' ? codeIn(event.message, length) : null;
      if (code) heard(code);
    });
    void native.listenForSms().catch(() => false);
    return () => {
      sub.remove();
      native.stopSms();
    };
  }, [length, again]);
}

// A Play Integrity token for a request (null where Play gives none, and on a build without the
// module). Not asked for by anything yet: the server's check comes with the Play Console link.
export function integrityToken(cloudProject: string, requestHash: string): Promise<string | null> {
  return native
    ? native.integrityToken(cloudProject, requestHash).catch(() => null)
    : Promise.resolve(null);
}
