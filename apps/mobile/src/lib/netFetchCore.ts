// Which network stack a request leaves by, without the phone's modules (netFetch.ts gives them;
// tested here).
//
// The fast stack (react-native-nitro-fetch: Cronet on Android, with HTTP/2 and HTTP/3 and one
// connection kept open across requests) carries what the app sends all day: JSON and requests
// without a body. Anything else (a file, form data, bytes) leaves by the built-in stack as before.
// A request is sent once, by one stack: a failure is the caller's to see and is never sent again
// by the other one (CLAUDE.md → Kod kuralları: only IDEMPOTENT_CALLS are repeated, by apiRetry).

export type Fetch = typeof fetch;

// A body the fast stack carries: none, or text.
export function isPlain(init: RequestInit | undefined): boolean {
  const body = init?.body;
  return body === undefined || body === null || typeof body === 'string';
}

// `fast` null: this build has no fast stack (an older build, or the switch is off).
export function pickFetch(fast: Fetch | null, builtIn: Fetch): Fetch {
  if (!fast) return builtIn;
  return (input, init) => (isPlain(init) ? fast(input, init) : builtIn(input, init));
}
