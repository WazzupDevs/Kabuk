// Single place for Edge Function dependencies and their pinned versions.
export { createClient } from 'npm:@supabase/supabase-js@2.117.0';
export type { SupabaseClient, User } from 'npm:@supabase/supabase-js@2.117.0';
export { z } from 'npm:zod@4.6.5';
// Firebase ID tokens (Google's keys) and the Firebase service account's own token (login).
export { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from 'npm:jose@6.3.1';
