import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  BUDDY_COLORS,
  BUDDY_HATS,
  buddyLook,
  buddyMood,
  isBuddyMood,
  venueBuddy,
} from './venueBuddy.ts';

const catalog = JSON.parse(
  readFileSync(new URL('../../../../content/capsule-catalog.json', import.meta.url), 'utf8'),
) as {
  colors: { id: string }[];
  eyes: { id: string }[];
  parts: { id: string; slot: string }[];
};
const NAMES = ['Lokum', 'Çakıl', 'Kestane'];

describe('venueBuddy', () => {
  it('is the same for a venue every time and differs between venues', () => {
    const id = '7c0e8a52-0000-4000-8000-000000000001';
    expect(venueBuddy(id, NAMES)).toEqual(venueBuddy(id, NAMES));
    const looks = new Set(
      Array.from({ length: 40 }, (_, i) => buddyLook(venueBuddy(`venue-${i}`, NAMES), 'awake')),
    );
    expect(looks.size).toBeGreaterThan(25);
  });

  it('wears only parts the catalog has', () => {
    const colors = catalog.colors.map((c) => c.id);
    const hats = catalog.parts.filter((p) => p.slot === 'h').map((p) => p.id);
    expect(BUDDY_COLORS.filter((c) => !colors.includes(c))).toEqual([]);
    expect(BUDDY_HATS.filter((h) => !hats.includes(h))).toEqual([]);
    const eyes = catalog.eyes.map((e) => e.id);
    const buddy = venueBuddy('a', NAMES);
    for (const face of ['asleep', 'awake', 'party', 'surprised'] as const) {
      const eye = /e:(\S+)/.exec(buddyLook(buddy, face))?.[1];
      expect(eyes).toContain(eye);
    }
  });
});

describe('buddyMood', () => {
  it('sleeps with no table, wakes for one, parties when the venue has been playing', () => {
    expect(buddyMood({ hasTable: false, lively: false })).toBe('asleep');
    expect(buddyMood({ hasTable: true, lively: false })).toBe('awake');
    expect(buddyMood({ hasTable: true, lively: true })).toBe('party');
  });
  it('never parties over an empty lobby: it would tell of a table hidden from the person', () => {
    expect(buddyMood({ hasTable: false, lively: true })).toBe('asleep');
  });
  it('reads a mood from a route', () => {
    expect(isBuddyMood('party')).toBe(true);
    expect(isBuddyMood('surprised')).toBe(false);
    expect(isBuddyMood(undefined)).toBe(false);
  });
});
