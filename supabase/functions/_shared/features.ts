import { type Feature, featuresAllowed, GAME_FEATURES } from './pure/features.ts';
import { AppError } from './pure/errors.ts';

// Deneme özellikleri (pure/features.ts): an action behind a flag answers feature_off on the pilot.
export function requireFeature(feature: Feature): void {
  if (!featuresAllowed(Deno.env.get('SUPABASE_URL'))) {
    throw new AppError('feature_off', `${feature} is off here`);
  }
}

// The same for a table game behind a flag (GAME_FEATURES).
export function requireGameFeature(game: string | null): void {
  const feature = game === null ? undefined : GAME_FEATURES[game];
  if (feature) requireFeature(feature);
}
