import { describe, expect, it } from 'vitest';

import { prepareTerms } from './profanity.ts';
import {
  isReservedUsername,
  isRudeUsername,
  typedUsername,
  usernameChangeAt,
  usernameOf,
} from './username.ts';

describe('usernameOf', () => {
  it('keeps letters, digits, dots and underscores, folded', () => {
    expect(usernameOf('elifkaya')).toBe('elifkaya');
    expect(usernameOf(' @Elif.Kaya_9 ')).toBe('elif.kaya_9');
    expect(usernameOf('ÇAĞLA_IŞIK')).toBe('cagla_isik');
    expect(usernameOf('İrem')).toBe('irem');
  });

  it('refuses what cannot be a name', () => {
    for (const raw of ['', 'ab', 'a'.repeat(21), '.elif', 'elif.', 'el..if', 'el if', 'elif-k']) {
      expect(usernameOf(raw), raw).toBeNull();
    }
    expect(usernameOf('05321234567')).toBeNull();
    expect(usernameOf('@@elif')).toBeNull();
    expect(usernameOf('элиф')).toBeNull();
  });
});

describe('typedUsername', () => {
  it('drops what a name cannot hold while it is typed', () => {
    expect(typedUsername('@Elif Kaya!')).toBe('elifkaya');
    expect(typedUsername('elif.')).toBe('elif.');
    expect(typedUsername('ş'.repeat(30))).toBe('s'.repeat(20));
  });
});

describe('refused names', () => {
  it('keeps the names that speak for the app', () => {
    for (const name of [
      'skall',
      'sk.all',
      'skall_destek',
      'ska11',
      'destek',
      'des_tek',
      'admin1',
    ]) {
      expect(isReservedUsername(name), name).toBe(true);
    }
    for (const name of ['elifkaya', 'masal', 'modern', 'destekci']) {
      expect(isReservedUsername(name), name).toBe(false);
    }
  });

  it('keeps names that read as an anonymous nick', () => {
    expect(isReservedUsername('luna_ab12')).toBe(true);
    expect(isReservedUsername('terraab123')).toBe(true);
    expect(isReservedUsername('luna.kaya')).toBe(false);
  });

  it('finds a listed word between digits and marks', () => {
    const terms = prepareTerms(['orospu', 'pic']);
    for (const name of ['orospu', '1orospu1', 'elif_pic', 'o.r.o.s.p.u', 'pi_c']) {
      expect(isRudeUsername(name, terms), name).toBe(true);
    }
    expect(isRudeUsername('picasso', terms)).toBe(false);
  });
});

describe('usernameChangeAt', () => {
  it('waits 30 days', () => {
    const now = new Date('2027-02-10T12:00:00Z');
    expect(usernameChangeAt(null, now)).toBeNull();
    expect(usernameChangeAt('2027-01-01T12:00:00Z', now)).toBeNull();
    expect(usernameChangeAt('2027-02-01T12:00:00Z', now)).toBe('2027-03-03T12:00:00.000Z');
  });
});
