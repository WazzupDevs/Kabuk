import { describe, expect, it } from 'vitest';

import { nightSummary } from './nightCard.ts';

const START = '2026-12-13T19:00:00.000Z';
const r = (concept: string, at: string, won: boolean | null = null) => ({
  concept,
  won,
  completed_at: `2026-12-13T${at}:00.000Z`,
});
const f = (id: string, at: string) => ({ public_id: id, played_at: `2026-12-13T${at}:00.000Z` });

describe('nightSummary', () => {
  it('is null when no game was finished since the check-in began', () => {
    expect(nightSummary(START, [], [])).toBeNull();
    expect(nightSummary(START, [r('tabu', '18:59', true)], [])).toBeNull();
  });

  it('groups tonight by game in the order first finished, with wins', () => {
    const s = nightSummary(
      START,
      [r('signum', '21:00', true), r('tabu', '19:30', false), r('signum', '20:00', null)],
      [],
    );
    expect(s).toEqual({
      games: [
        { concept: 'tabu', played: 1, won: 0 },
        { concept: 'signum', played: 2, won: 1 },
      ],
      wins: 1,
      newKanki: 0,
    });
  });

  it('counts each new friend of tonight once', () => {
    const s = nightSummary(
      START,
      [r('tabu', '20:00', true)],
      [f('a', '20:00'), f('a', '21:00'), f('b', '19:10'), f('c', '18:00')],
    );
    expect(s?.newKanki).toBe(2);
  });

  it('says nothing of friends it could not read', () => {
    expect(nightSummary(START, [r('tabu', '20:00')], null)?.newKanki).toBeNull();
  });

  it('is null for a start it cannot read', () => {
    expect(nightSummary('x', [r('tabu', '20:00')], [])).toBeNull();
  });
});
