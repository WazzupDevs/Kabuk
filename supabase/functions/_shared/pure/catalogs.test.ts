import { describe, expect, it } from 'vitest';

import { MAX_TABLE_PHONES } from './tables.ts';
import { GAME_CATEGORIES, TABLE_GAMES } from './tableGames.ts';
import { TABLE_ICON_THEMES, TABLE_ICONS } from './tableIcons.ts';
import {
  DEFAULT_VENUE_CATEGORY,
  isVenueCategory,
  isVenueKind,
  VENUE_CATEGORIES,
} from './venueKind.ts';

// The generated catalogs (`pnpm seed`) decide what a table can play and which icons it can wear.
// A bad row (a game that cannot start, a duplicate icon id) would break table setup for everyone,
// so the invariants are pinned here.
describe('table games catalog', () => {
  it('has unique ids and posters', () => {
    const ids = TABLE_GAMES.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    const posters = TABLE_GAMES.map((g) => g.poster);
    expect(new Set(posters).size).toBe(posters.length);
  });

  it('keeps every player range playable at a table', () => {
    for (const g of TABLE_GAMES) {
      expect(g.minPlayers, g.id).toBeGreaterThanOrEqual(1);
      expect(g.minPlayers, g.id).toBeLessThanOrEqual(g.maxPlayers);
      expect(g.maxPlayers, g.id).toBeLessThanOrEqual(MAX_TABLE_PHONES);
    }
  });

  it('puts every game in at least one known category', () => {
    const known = new Set(GAME_CATEGORIES.map((c) => c.id));
    for (const g of TABLE_GAMES) {
      expect(g.categories.length, g.id).toBeGreaterThan(0);
      for (const c of g.categories) expect(known.has(c), `${g.id}: ${c}`).toBe(true);
    }
  });

  it('offers at least one game that can be started', () => {
    expect(TABLE_GAMES.some((g) => g.available)).toBe(true);
  });

  it('gives team games enough players for two teams', () => {
    for (const g of TABLE_GAMES.filter((x) => x.teams)) {
      expect(g.minPlayers, g.id).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('table icons catalog', () => {
  it('has unique ids and names, each with a known theme', () => {
    const ids = TABLE_ICONS.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    const names = TABLE_ICONS.map((i) => i.name);
    expect(new Set(names).size).toBe(names.length);
    for (const i of TABLE_ICONS) expect(TABLE_ICON_THEMES, i.id).toContain(i.theme);
  });

  it('numbers its ids in order from 01', () => {
    TABLE_ICONS.forEach((icon, index) => {
      expect(icon.id.startsWith(String(index + 1).padStart(2, '0') + '-'), icon.id).toBe(true);
    });
  });
});

describe('venue kinds', () => {
  it('accepts only the known kinds and categories', () => {
    expect(isVenueKind('cafe')).toBe(true);
    expect(isVenueKind('campus')).toBe(true);
    expect(isVenueKind('bar')).toBe(false);
    expect(isVenueKind(null)).toBe(false);
    for (const c of VENUE_CATEGORIES) expect(isVenueCategory(c)).toBe(true);
    expect(isVenueCategory('')).toBe(false);
    expect(isVenueCategory(undefined)).toBe(false);
  });

  it('defaults to a kafe', () => {
    expect(DEFAULT_VENUE_CATEGORY).toBe('kafe');
    expect(isVenueCategory(DEFAULT_VENUE_CATEGORY)).toBe(true);
  });
});
