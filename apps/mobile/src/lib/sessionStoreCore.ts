// The session's store, without the phone's modules (sessionStore.ts gives them; tested here).
//
// The session (Supabase's access and refresh token) used to lie in AsyncStorage as plain text. It
// now lies in an encrypted file whose key the phone's keystore holds. The session's key name is the
// one it always had (CLAUDE.md → Proje: stored key names never change); only where it lies moved.
// What an earlier build left in AsyncStorage is carried over the first time it is read and removed
// from there, so nobody is signed out by the move.

// The encrypted file (MMKV's shape).
export type Sealed = {
  getString: (key: string) => string | undefined;
  set: (key: string, value: string) => void;
  remove: (key: string) => unknown;
};

// The plain store the session used to lie in (AsyncStorage's shape).
export type Plain = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

// What Supabase's client asks of a store.
export type SessionStore = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

// `sealed` null: this build has no encrypted file (an older development build, or the keystore
// refused): the session stays where it was, and nothing here throws.
export function makeSessionStore(sealed: Sealed | null, plain: Plain): SessionStore {
  if (!sealed) return plain;
  // The plain copy goes; a failure leaves it to the next read or write.
  const drop = (key: string) => plain.removeItem(key).catch(() => undefined);
  return {
    async getItem(key) {
      const now = sealed.getString(key);
      if (now !== undefined) return now;
      // Not carried over yet: what an earlier build left.
      const old = await plain.getItem(key).catch(() => null);
      if (old === null) return null;
      sealed.set(key, old);
      await drop(key);
      return old;
    },
    async setItem(key, value) {
      sealed.set(key, value);
      await drop(key);
    },
    async removeItem(key) {
      sealed.remove(key);
      await drop(key);
    },
  };
}

// The file's key: 32 characters of a 64-letter alphabet (AES-256 takes 32 bytes; 192 bits here),
// one from each random byte.
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const KEY_LENGTH = 32;
export function keyFrom(bytes: Uint8Array): string {
  if (bytes.length < KEY_LENGTH) throw new Error('short key');
  let out = '';
  for (let i = 0; i < KEY_LENGTH; i += 1) out += LETTERS[(bytes[i] ?? 0) & 63];
  return out;
}
