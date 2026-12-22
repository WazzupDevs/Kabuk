import { describe, expect, it } from 'vitest';

import { prepareTerms } from './profanity.ts';
import {
  checkCapsuleText,
  isCapsuleKind,
  prepareCapsuleText,
  TIME_CAPSULE,
} from './timeCapsule.ts';

const terms = prepareTerms(['kötüsöz'], []);

describe('prepareCapsuleText', () => {
  it('trims, collapses inner whitespace and counts code points', () => {
    expect(prepareCapsuleText('  bir \n\n iki  ')).toBe('bir iki');
    expect(prepareCapsuleText('   ')).toBeNull();
    expect(prepareCapsuleText('🎈'.repeat(TIME_CAPSULE.maxLength))).not.toBeNull();
    expect(prepareCapsuleText('a'.repeat(TIME_CAPSULE.maxLength + 1))).toBeNull();
  });
});

describe('checkCapsuleText', () => {
  it('takes plain words and says why it refuses the rest', () => {
    expect(checkCapsuleText(' Kurabiyeyi ben yedim. ', terms)).toEqual({
      ok: true,
      value: 'Kurabiyeyi ben yedim.',
    });
    expect(checkCapsuleText('', terms)).toEqual({ ok: false, reason: 'length' });
    expect(checkCapsuleText('Ara beni 0532 123 45 67', terms)).toEqual({
      ok: false,
      reason: 'contact',
    });
    expect(checkCapsuleText('Instagram: @elif.kaya', terms)).toEqual({
      ok: false,
      reason: 'contact',
    });
    expect(checkCapsuleText('ne kötüsöz bir gün', terms)).toEqual({
      ok: false,
      reason: 'profanity',
    });
  });
});

describe('isCapsuleKind', () => {
  it('knows the three kinds', () => {
    expect(isCapsuleKind('confession')).toBe(true);
    expect(isCapsuleKind('itiraf')).toBe(false);
  });
});
