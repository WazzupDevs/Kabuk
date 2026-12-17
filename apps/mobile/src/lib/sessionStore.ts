import AsyncStorage from '@react-native-async-storage/async-storage';

import { KEY_LENGTH, keyFrom, makeSessionStore, type Sealed } from './sessionStoreCore';

// The session's store on the phone (sessionStoreCore.ts says what it does): an MMKV file of its
// own, encrypted with AES-256; its key is made once on the phone and held by the keystore
// (expo-secure-store), never written anywhere else. The phone's backup holds neither
// (app.json → android.allowBackup: false).
const FILE = 'skall.session';
// The keystore's name for the file's key.
const KEY_NAME = 'skall.session.key';

// Opened once, the first time the session is read. A build without the native sides (an older
// development build) and a keystore that refuses twice give null: the session then stays in
// AsyncStorage as before, and nothing here throws.
function open(): Sealed | null {
  try {
    // Read here, not at the top: a build without the native side throws as the module loads.
    /* eslint-disable @typescript-eslint/no-require-imports */
    const mmkv = require('react-native-mmkv') as typeof import('react-native-mmkv');
    const secure = require('expo-secure-store') as typeof import('expo-secure-store');
    const crypto = require('expo-crypto') as typeof import('expo-crypto');
    /* eslint-enable @typescript-eslint/no-require-imports */
    let key: string | null;
    try {
      key = secure.getItem(KEY_NAME);
    } catch {
      // The keystore cannot give the key back (its own key is gone): the file cannot be read
      // again either. Both start over; the person signs in once more.
      key = null;
    }
    if (key === null) {
      // No key: a file left from before (a key the keystore lost) is unreadable and goes.
      if (mmkv.existsMMKV(FILE)) mmkv.deleteMMKV(FILE);
      key = keyFrom(crypto.getRandomBytes(KEY_LENGTH));
      secure.setItem(KEY_NAME, key);
    }
    return mmkv.createMMKV({ id: FILE, encryptionKey: key, encryptionType: 'AES-256' });
  } catch {
    return null;
  }
}

let store: ReturnType<typeof makeSessionStore> | undefined;
const opened = () => (store ??= makeSessionStore(open(), AsyncStorage));

// Supabase's client reads the session through this (lib/supabase.ts).
export const sessionStore = {
  getItem: (key: string) => opened().getItem(key),
  setItem: (key: string, value: string) => opened().setItem(key, value),
  removeItem: (key: string) => opened().removeItem(key),
};
