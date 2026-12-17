import { describe, expect, it } from 'vitest';

import { KEY_LENGTH, keyFrom, makeSessionStore, type Plain, type Sealed } from './sessionStoreCore';

const KEY = 'sb-ref-auth-token';

function sealedStore() {
  const map = new Map<string, string>();
  const store: Sealed = {
    getString: (k) => map.get(k),
    set: (k, v) => void map.set(k, v),
    remove: (k) => map.delete(k),
  };
  return { map, store };
}

function plainStore(broken = false) {
  const map = new Map<string, string>();
  const fail = () => Promise.reject(new Error('away'));
  const store: Plain = {
    getItem: (k) => (broken ? fail() : Promise.resolve(map.get(k) ?? null)),
    setItem: (k, v) => (broken ? fail() : Promise.resolve(void map.set(k, v))),
    removeItem: (k) => (broken ? fail() : Promise.resolve(void map.delete(k))),
  };
  return { map, store };
}

describe('the session store', () => {
  it('carries an earlier build’s session over on the first read and removes the plain copy', async () => {
    const sealed = sealedStore();
    const plain = plainStore();
    plain.map.set(KEY, 'old-session');
    const store = makeSessionStore(sealed.store, plain.store);
    expect(await store.getItem(KEY)).toBe('old-session');
    expect(sealed.map.get(KEY)).toBe('old-session');
    expect(plain.map.has(KEY)).toBe(false);
    // The second read is the encrypted file's.
    expect(await store.getItem(KEY)).toBe('old-session');
  });

  it('reads nothing where neither store has it', async () => {
    const store = makeSessionStore(sealedStore().store, plainStore().store);
    expect(await store.getItem(KEY)).toBeNull();
  });

  it('writes to the encrypted file only and leaves no plain copy', async () => {
    const sealed = sealedStore();
    const plain = plainStore();
    plain.map.set(KEY, 'old-session');
    const store = makeSessionStore(sealed.store, plain.store);
    await store.setItem(KEY, 'new-session');
    expect(sealed.map.get(KEY)).toBe('new-session');
    expect(plain.map.has(KEY)).toBe(false);
    expect(await store.getItem(KEY)).toBe('new-session');
  });

  it('a sign-out removes it from both, so the old copy is not carried over afterwards', async () => {
    const sealed = sealedStore();
    const plain = plainStore();
    plain.map.set(KEY, 'old-session');
    const store = makeSessionStore(sealed.store, plain.store);
    await store.removeItem(KEY);
    expect(sealed.map.has(KEY)).toBe(false);
    expect(plain.map.has(KEY)).toBe(false);
    expect(await store.getItem(KEY)).toBeNull();
  });

  it('never throws when the plain store is away', async () => {
    const sealed = sealedStore();
    const store = makeSessionStore(sealed.store, plainStore(true).store);
    expect(await store.getItem(KEY)).toBeNull();
    await store.setItem(KEY, 'new-session');
    expect(await store.getItem(KEY)).toBe('new-session');
    await store.removeItem(KEY);
    expect(await store.getItem(KEY)).toBeNull();
  });

  it('without an encrypted file the session stays where it was', async () => {
    const plain = plainStore();
    const store = makeSessionStore(null, plain.store);
    await store.setItem(KEY, 'session');
    expect(plain.map.get(KEY)).toBe('session');
    expect(await store.getItem(KEY)).toBe('session');
  });
});

describe('the file’s key', () => {
  it('is 32 letters of the alphabet, one from each byte', () => {
    const bytes = Uint8Array.from({ length: 32 }, (_v, i) => i * 7 + 200);
    const key = keyFrom(bytes);
    expect(key).toHaveLength(KEY_LENGTH);
    expect(key).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(keyFrom(bytes)).toBe(key);
    expect(keyFrom(Uint8Array.from({ length: 32 }, () => 1))).not.toBe(key);
  });

  it('refuses fewer bytes than it needs', () => {
    expect(() => keyFrom(new Uint8Array(16))).toThrow();
  });
});
