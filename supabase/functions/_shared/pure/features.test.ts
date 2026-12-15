import { describe, expect, it } from 'vitest';

import { DEV_PROJECT_HOST } from './devProject.ts';
import { FEATURES, featuresAllowed, isFeature } from './features.ts';

describe('features', () => {
  it('are on on the local stack and the dev project only', () => {
    expect(featuresAllowed('http://kong:8000')).toBe(true);
    expect(featuresAllowed('http://127.0.0.1:54321')).toBe(true);
    expect(featuresAllowed(`https://${DEV_PROJECT_HOST}`)).toBe(true);
    expect(featuresAllowed('https://pilotprojectref.supabase.co')).toBe(false);
    expect(featuresAllowed(undefined)).toBe(false);
  });

  it('knows its keys', () => {
    for (const key of FEATURES) expect(isFeature(key)).toBe(true);
    expect(isFeature('nope')).toBe(false);
    expect(new Set(FEATURES).size).toBe(FEATURES.length);
  });
});
