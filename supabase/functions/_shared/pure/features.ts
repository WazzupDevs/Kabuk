import { isDevProjectUrl, isLocalUrl } from './devProject.ts';

// Deneme özellikleri (the owner's call, 13 Aralık 2026, docs/decisions/deneme-ozellikleri.md): the
// roadmap's new features come behind one flag each, so the owner tries them on the dev build and
// keeps or drops each one. A flag is on in test builds (preview, development) and where the
// functions run on the local stack or the dev project; it is off in the production build and on
// the pilot. Keeping a feature is removing its flag (the code then runs everywhere); dropping it is
// removing its entry here and the code that reads it.
export const FEATURES = [
  'daily_question',
  'venue_week',
  'capsule_marks',
  'remote_table',
  'shared_kanki',
  'venue_buddy',
  'phone_to_phone',
  'time_capsule',
] as const;

export type Feature = (typeof FEATURES)[number];

export function isFeature(value: string): value is Feature {
  return (FEATURES as readonly string[]).includes(value);
}

// The server's side: every flag is on on the local stack and the dev project, none on the pilot.
export function featuresAllowed(supabaseUrl: string | undefined): boolean {
  const url = supabaseUrl ?? '';
  return isLocalUrl(url) || isDevProjectUrl(url);
}
