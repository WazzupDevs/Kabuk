import { type Feature, featuresAllowed } from './pure/features.ts';
import { AppError } from './pure/errors.ts';

// Deneme özellikleri (pure/features.ts): an action behind a flag answers feature_off on the pilot.
export function requireFeature(feature: Feature): void {
  if (!featuresAllowed(Deno.env.get('SUPABASE_URL'))) {
    throw new AppError('feature_off', `${feature} is off here`);
  }
}
