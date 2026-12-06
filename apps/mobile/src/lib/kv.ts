import AsyncStorage from '@react-native-async-storage/async-storage';

// The phone's store for the two caches a screen opens from: a DM's newest page (dmCache.ts) and the
// kept reads (queryPersist.ts). MMKV (the owner's call, 6 Aralık): read at once from a memory-mapped
// file, with no size limit of its own; AsyncStorage on Android holds 6 MB in all and fails writes
// silently past it. In the app's private storage, unencrypted as before; the phone's backup never
// holds it (app.json → android.allowBackup: false). The session and the small settings stay in
// AsyncStorage under their old names (CLAUDE.md → Proje: stored key names never change).
//
// What these two caches had in AsyncStorage is carried over once, the first time the store is used,
// and removed from there. A build without MMKV's native side (an older development build) keeps
// using AsyncStorage: nothing here throws.

// The caches' keys (only these are carried over).
const MOVED_PREFIXES = ['skall.dm.v1:', 'skall.queries.v1.'] as const;
const MOVED_FLAG = 'skall.kv.moved';

type Fast = {
  getString: (key: string) => string | undefined;
  set: (key: string, value: string) => void;
  remove: (key: string) => unknown;
  getAllKeys: () => string[];
};

let fast: Fast | null | undefined;
function open(): Fast | null {
  if (fast !== undefined) return fast;
  try {
    // Read here, not at the top: a build without the native side throws as the module loads.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mmkv = require('react-native-mmkv') as typeof import('react-native-mmkv');
    fast = mmkv.createMMKV({ id: 'skall.cache' });
  } catch {
    fast = null;
  }
  return fast;
}

let moving: Promise<void> | null = null;
// Carries the caches over from AsyncStorage, once for the phone.
function moved(store: Fast): Promise<void> {
  if (store.getString(MOVED_FLAG) !== undefined) return Promise.resolve();
  moving ??= (async () => {
    try {
      const keys = (await AsyncStorage.getAllKeys()).filter((k) =>
        MOVED_PREFIXES.some((p) => k.startsWith(p)),
      );
      if (keys.length > 0) {
        for (const [key, value] of await AsyncStorage.multiGet(keys)) {
          if (value !== null && store.getString(key) === undefined) store.set(key, value);
        }
        // Removed meanwhile (a sign-out while the copy ran): not carried over after all.
        const still = new Set(await AsyncStorage.getAllKeys());
        for (const key of keys) {
          if (!still.has(key)) store.remove(key);
        }
        await AsyncStorage.multiRemove(keys);
      }
      store.set(MOVED_FLAG, '1');
    } catch {
      // AsyncStorage away: tried again the next time the app starts.
    }
  })();
  return moving;
}

// The carry-over failed (AsyncStorage was away): what is still there is listed and removed there
// too, so a sign-out leaves nothing of the account in either store.
const left = (store: Fast): boolean => store.getString(MOVED_FLAG) === undefined;
async function oldKeys(): Promise<string[]> {
  try {
    return (await AsyncStorage.getAllKeys()).filter((k) =>
      MOVED_PREFIXES.some((p) => k.startsWith(p)),
    );
  } catch {
    return [];
  }
}

export const kv = {
  async getItem(key: string): Promise<string | null> {
    const store = open();
    if (!store) return AsyncStorage.getItem(key);
    await moved(store);
    return store.getString(key) ?? null;
  },
  async setItem(key: string, value: string): Promise<void> {
    const store = open();
    if (!store) return AsyncStorage.setItem(key, value);
    await moved(store);
    store.set(key, value);
  },
  async removeItem(key: string): Promise<void> {
    const store = open();
    if (!store) return AsyncStorage.removeItem(key);
    await moved(store);
    store.remove(key);
    if (left(store)) await AsyncStorage.removeItem(key).catch(() => undefined);
  },
  async getAllKeys(): Promise<readonly string[]> {
    const store = open();
    if (!store) return AsyncStorage.getAllKeys();
    await moved(store);
    const keys = store.getAllKeys().filter((k) => k !== MOVED_FLAG);
    return left(store) ? [...new Set([...keys, ...(await oldKeys())])] : keys;
  },
  async multiRemove(keys: readonly string[]): Promise<void> {
    const store = open();
    if (!store) return AsyncStorage.multiRemove([...keys]);
    await moved(store);
    for (const key of keys) store.remove(key);
    if (left(store)) await AsyncStorage.multiRemove([...keys]).catch(() => undefined);
  },
};
