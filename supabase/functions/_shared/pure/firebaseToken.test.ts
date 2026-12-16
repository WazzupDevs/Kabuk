import { describe, expect, it } from 'vitest';

import {
  checkFirebaseClaims,
  FIREBASE_ISSUER_PREFIX,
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
