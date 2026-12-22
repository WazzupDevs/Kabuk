import { describe, expect, it } from 'vitest';

import {
  KANKI_HAPPY_MS,
  KANKI_SLEEP_MS,
  kankiGrowth,
  kankiMood,
  kankiName,
  type SharedKankiRow,
  toSharedKanki,
} from './sharedKanki.ts';

const row: SharedKankiRow = {
  born: true,
  viewer_ready: true,
  friend_ready: true,
  viewers_film: true,
  own_film_kind: 'sc',
  own_song_kind: 'po',
  friend_film_kind: 'rm',
  friend_song_kind: 'tu',
  nights: 4,
  tonight: false,
};
// The same kanki as the friend's phone reads it.
const theirs: SharedKankiRow = {
  ...row,
  viewers_film: false,
  own_film_kind: 'rm',
  own_song_kind: 'tu',
  friend_film_kind: 'sc',
  friend_song_kind: 'po',
};

describe('toSharedKanki', () => {
  it('is the same kanki on both phones, each knowing whose film it was', () => {
    const mine = toSharedKanki(row);
    expect(mine).toEqual({
      state: 'born',
      film: 'sc',
      song: 'tu',
      ownFilm: true,
      moods: ['joker', 'devotion'],
      nights: 4,
      tonight: false,
    });
    expect(toSharedKanki(theirs)).toEqual({ ...mine, ownFilm: false });
  });

  it('is an egg before both have a kimya, and for a kind the app does not know', () => {
    const egg = { ...row, born: false, friend_ready: false };
    expect(toSharedKanki(egg)).toEqual({ state: 'egg', ownReady: true, friendReady: false });
    expect(toSharedKanki({ ...row, own_film_kind: 'xx' }).state).toBe('egg');
  });
});

describe('kankiGrowth', () => {
  it.each([
    [0, 'chick', 'little'],
    [2, 'chick', 'little'],
    [3, 'little', 'pal'],
    [10, 'pal', 'legend'],
    [24, 'pal', 'legend'],
    [25, 'legend', undefined],
    [400, 'legend', undefined],
  ])('%i nights', (nights, stage, next) => {
    const g = kankiGrowth(nights);
    expect(g.stage).toBe(stage);
    expect(g.next?.stage).toBe(next);
  });

  it('fills towards the next stage', () => {
    expect(kankiGrowth(5).progress).toBe(0.5);
    expect(kankiGrowth(30).progress).toBe(1);
  });
});

it('names it with both moods, a shared one once', () => {
  expect(kankiName(['joker', 'rose'])).toBe('Joker Rose');
  expect(kankiName(['joker', 'joker'])).toBe('Joker');
});

it('is happy after a message, asleep after two days, happy on a night together', () => {
  const now = 1_000_000_000_000;
  expect(kankiMood(null, false, now)).toBe('awake');
  expect(kankiMood(now - 1, false, now)).toBe('happy');
  expect(kankiMood(now - KANKI_HAPPY_MS, false, now)).toBe('awake');
  expect(kankiMood(now - KANKI_SLEEP_MS, false, now)).toBe('sleep');
  expect(kankiMood(now - KANKI_SLEEP_MS, true, now)).toBe('happy');
});
