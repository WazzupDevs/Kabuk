import { type Fetch, pickFetch } from './netFetchCore';

// Deneme (teleport-deneme): the app's requests leave by the fast network stack
// (netFetchCore.ts says which ones). false: the built-in stack, as before.
export const FAST_FETCH = true;

// Read once, the first time a request is sent. A build without the native side (an older
// development build) gives null, and every request leaves by the built-in stack.
function open(): Fetch | null {
  if (!FAST_FETCH) return null;
  try {
    // Read here, not at the top: a build without the native side throws as the module loads.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const nitro = require('react-native-nitro-fetch') as typeof import('react-native-nitro-fetch');
    return nitro.fetch as Fetch;
  } catch {
    return null;
  }
}

let picked: Fetch | undefined;

// What the app sends with (lib/supabase.ts).
export const netFetch: Fetch = (input, init) => (picked ??= pickFetch(open(), fetch))(input, init);
