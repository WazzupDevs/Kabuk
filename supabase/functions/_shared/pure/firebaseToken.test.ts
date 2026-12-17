import { describe, expect, it } from 'vitest';

import {
  checkFirebaseClaims,
  FIREBASE_ISSUER_PREFIX,
  keepsCodeSignIn,
  parseLoginMode,
  SIGN_IN_MAX_AGE_SECONDS,
} from './firebaseToken.ts';

const NOW = 1_800_000_000;
const PROJECT = 'skall-test';

function claims(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    iss: `${FIREBASE_ISSUER_PREFIX}${PROJECT}`,
    aud: PROJECT,
    sub: 'firebase-uid-1',
    iat: NOW - 5,
    exp: NOW + 3600,
    auth_time: NOW - 5,
    phone_number: '+905551112233',
    firebase: { sign_in_provider: 'phone', identities: { phone: ['+905551112233'] } },
    ...over,
  };
}

describe('checkFirebaseClaims', () => {
  it('takes a fresh phone token of this project', () => {
    expect(checkFirebaseClaims(claims(), PROJECT, NOW)).toEqual({
      ok: true,
      uid: 'firebase-uid-1',
      phone: '+905551112233',
      authTime: NOW - 5,
    });
  });

  it('refuses another project, a wrong issuer and missing or bad times', () => {
    for (const over of [
      { aud: 'another-project' },
      { iss: `${FIREBASE_ISSUER_PREFIX}another-project` },
      { iss: 'https://accounts.google.com' },
      { sub: '' },
      { sub: 7 },
      { sub: 'x'.repeat(129) },
      { exp: NOW },
      { exp: undefined },
      { iat: NOW + 120 },
      { auth_time: undefined },
      { auth_time: NOW + 120 },
    ]) {
      expect(checkFirebaseClaims(claims(over), PROJECT, NOW)).toEqual({
        ok: false,
        reason: 'claims',
      });
    }
    expect(checkFirebaseClaims(claims(), '', NOW)).toEqual({ ok: false, reason: 'claims' });
  });

  it('refuses a sign-in older than ten minutes', () => {
    const at = NOW - SIGN_IN_MAX_AGE_SECONDS;
    expect(checkFirebaseClaims(claims({ auth_time: at }), PROJECT, NOW).ok).toBe(true);
    expect(checkFirebaseClaims(claims({ auth_time: at - 1 }), PROJECT, NOW)).toEqual({
      ok: false,
      reason: 'stale',
    });
  });

  it('refuses a token that is not a phone sign-in', () => {
    expect(
      checkFirebaseClaims(claims({ firebase: { sign_in_provider: 'google.com' } }), PROJECT, NOW),
    ).toEqual({ ok: false, reason: 'not_phone' });
    expect(checkFirebaseClaims(claims({ firebase: undefined }), PROJECT, NOW).ok).toBe(false);
    expect(checkFirebaseClaims(claims({ phone_number: undefined }), PROJECT, NOW)).toEqual({
      ok: false,
      reason: 'not_phone',
    });
  });

  it('takes only Turkish mobile numbers in E.164', () => {
    for (const phone of ['+15551112233', '+902121112233', '+90555111223', '05551112233']) {
      expect(checkFirebaseClaims(claims({ phone_number: phone }), PROJECT, NOW)).toEqual({
        ok: false,
        reason: 'phone_not_allowed',
      });
    }
  });
});

describe('parseLoginMode', () => {
  it('is firebase only when asked and a Firebase project is set', () => {
    expect(parseLoginMode('firebase', true)).toBe('firebase');
    expect(parseLoginMode('firebase', false)).toBe('otp');
    expect(parseLoginMode(undefined, true)).toBe('otp');
    expect(parseLoginMode('otp', true)).toBe('otp');
    expect(parseLoginMode('FIREBASE', true)).toBe('otp');
  });
});

describe('keepsCodeSignIn', () => {
  it('keeps the code for listed test numbers and the review number, in any spelling', () => {
    const list = '+90 555 000 00 01, 05550000002\n905550000003';
    expect(keepsCodeSignIn('+905550000001', list, undefined)).toBe(true);
    expect(keepsCodeSignIn('0555 000 00 02', list, undefined)).toBe(true);
    expect(keepsCodeSignIn('+905550000003', list, undefined)).toBe(true);
    expect(keepsCodeSignIn('+905550000009', list, '0555 000 00 09')).toBe(true);
  });

  it('sends every other number, and no number, to Firebase', () => {
    expect(keepsCodeSignIn('+905551112233', '+905550000001', '+905550000009')).toBe(false);
    expect(keepsCodeSignIn(undefined, '+905550000001', undefined)).toBe(false);
    expect(keepsCodeSignIn('+905550000001', undefined, undefined)).toBe(false);
    expect(keepsCodeSignIn('+905550000001', '', '')).toBe(false);
    expect(keepsCodeSignIn('not a number', 'not a number', undefined)).toBe(false);
  });
});
