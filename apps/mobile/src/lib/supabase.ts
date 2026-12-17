import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import type { Database } from '@shared/database.ts';

import { env } from './env';
import { netFetch } from './netFetch';
import { isOffline } from './offline';
import { sessionStore } from './sessionStore';

// Off the network (the visual gate, lib/offline.ts) every request fails before it leaves the phone.
const send: typeof fetch = (input, init) =>
  isOffline() ? Promise.reject(new Error('offline')) : netFetch(input, init);

export const supabase = createClient<Database>(env.supabaseUrl, env.supabasePublishableKey, {
  global: { fetch: send },
  auth: {
    // Encrypted on the phone, its key in the keystore (lib/sessionStore.ts).
    storage: sessionStore,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
