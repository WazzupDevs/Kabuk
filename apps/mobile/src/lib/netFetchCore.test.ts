import { describe, expect, it } from 'vitest';

import { type Fetch, isPlain, pickFetch } from './netFetchCore';

function stack(name: string) {
  const calls: string[] = [];
  const send = ((input: RequestInfo | URL) => {
    calls.push(String(input));
    return Promise.reject(new Error(name));
  }) as Fetch;
  return { calls, send };
}

describe('the network stack a request leaves by', () => {
  it('text and no body are the fast stack’s', () => {
    expect(isPlain(undefined)).toBe(true);
    expect(isPlain({ method: 'GET' })).toBe(true);
    expect(isPlain({ body: null })).toBe(true);
    expect(isPlain({ body: '{"action":"ping"}' })).toBe(true);
  });

  it('bytes and form data are not', () => {
    expect(isPlain({ body: new ArrayBuffer(4) })).toBe(false);
    expect(isPlain({ body: new URLSearchParams('a=1') })).toBe(false);
  });

  it('without a fast stack everything leaves by the built-in one', () => {
    const builtIn = stack('built-in');
    expect(pickFetch(null, builtIn.send)).toBe(builtIn.send);
  });

  it('sends each request once, by one stack, and never again by the other when it fails', async () => {
    const fast = stack('fast');
    const builtIn = stack('built-in');
    const send = pickFetch(fast.send, builtIn.send);
    await expect(send('https://x/json', { method: 'POST', body: '{}' })).rejects.toThrow('fast');
    await expect(
      send('https://x/file', { method: 'PUT', body: new ArrayBuffer(4) }),
    ).rejects.toThrow('built-in');
    expect(fast.calls).toEqual(['https://x/json']);
    expect(builtIn.calls).toEqual(['https://x/file']);
  });
});
