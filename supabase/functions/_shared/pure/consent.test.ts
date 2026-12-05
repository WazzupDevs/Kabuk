import { describe, expect, it } from 'vitest';

import {
  acceptsLocationConsent,
  CURRENT_KVKK_VERSION,
  CURRENT_LOCATION_CONSENT_VERSION,
  CURRENT_TERMS_VERSION,
  needsConsent,
  needsOnboarding,
  needsProfile,
} from './consent.ts';

describe('needsConsent', () => {
  it('is required without a profile', () => {
    expect(needsConsent(null)).toBe(true);
  });

  it('is not required when both current versions are accepted', () => {
    expect(
      needsConsent({ terms_version: CURRENT_TERMS_VERSION, kvkk_version: CURRENT_KVKK_VERSION }),
    ).toBe(false);
  });

  it('is required again when either text changes', () => {
    expect(needsConsent({ terms_version: 'old', kvkk_version: CURRENT_KVKK_VERSION })).toBe(true);
    expect(needsConsent({ terms_version: CURRENT_TERMS_VERSION, kvkk_version: 'old' })).toBe(true);
  });
});

describe('needsOnboarding', () => {
  const done = {
    terms_version: CURRENT_TERMS_VERSION,
    kvkk_version: CURRENT_KVKK_VERSION,
    display_name: 'Deniz',
    has_birth_date: true,
  };

  it('opens the app once the consents and the profile are there', () => {
    expect(needsOnboarding(done)).toBe(false);
  });

  it('keeps an account without the name or the birth date in sign-up', () => {
    expect(needsProfile({ ...done, display_name: null })).toBe(true);
    expect(needsOnboarding({ ...done, has_birth_date: false })).toBe(true);
  });
});

describe('acceptsLocationConsent', () => {
  it("takes the button's consent and the box an older app still shows", () => {
    expect(acceptsLocationConsent(CURRENT_LOCATION_CONSENT_VERSION)).toBe(true);
    expect(acceptsLocationConsent('draft-1')).toBe(true);
    expect(acceptsLocationConsent('draft-0')).toBe(true);
  });

  it('refuses a version no app ever showed', () => {
    expect(acceptsLocationConsent('')).toBe(false);
    expect(acceptsLocationConsent('draft-2')).toBe(false);
  });
});
