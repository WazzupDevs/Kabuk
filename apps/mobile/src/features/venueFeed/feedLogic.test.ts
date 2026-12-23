import type { VenuePost } from '@shared/venueFeed.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  feedAge,
  feedLength,
  feedOver,
  mapPost,
  isPast,
  nextBefore,
  nextCursor,
  throttleCalls,
  withReaction,
} from './feedLogic';

const NOW = Date.parse('2026-11-17T12:00:00Z');
const ago = (ms: number) => new Date(NOW - ms).toISOString();
const post = (over: Partial<VenuePost> = {}): VenuePost => ({
  id: 'p1',
  displayName: 'Elif',
  photoUrl: null,
  body: 'Merhaba',
  createdAt: ago(0),
  fromMe: false,
  likes: 2,
  liked: false,
  reaction: null,
  topReactions: ['like'],
  replies: 0,
  quotes: 0,
  lastReply: null,
  quote: null,
  answer: null,
  ...over,
});

describe('feedAge', () => {
  it('says now under a minute, and for a post from a moment ahead', () => {
    expect(feedAge(ago(30_000), NOW)).toEqual({ unit: 'now' });
    expect(feedAge(ago(-5_000), NOW)).toEqual({ unit: 'now' });
  });
  it('counts minutes, hours and days, rounding down', () => {
    expect(feedAge(ago(60_000), NOW)).toEqual({ unit: 'minutes', n: 1 });
    expect(feedAge(ago(59 * 60_000 + 59_000), NOW)).toEqual({ unit: 'minutes', n: 59 });
    expect(feedAge(ago(3_600_000), NOW)).toEqual({ unit: 'hours', n: 1 });
    expect(feedAge(ago(23 * 3_600_000 + 1), NOW)).toEqual({ unit: 'hours', n: 23 });
    expect(feedAge(ago(86_400_000), NOW)).toEqual({ unit: 'days', n: 1 });
  });
});

describe('the counter', () => {
  it('counts the trimmed text in code points', () => {
    expect(feedLength('  merhaba  ')).toBe(7);
    expect(feedLength('😀😀')).toBe(2);
  });
  it('is over only past 280', () => {
    expect(feedOver('a'.repeat(280))).toBe(false);
    expect(feedOver('a'.repeat(281))).toBe(true);
  });
});

describe('the optimistic reaction', () => {
  it('adds one and marks it, and takes it back', () => {
    const liked = withReaction(post(), 'like');
    expect(liked).toMatchObject({ liked: true, reaction: 'like', likes: 3 });
    expect(withReaction(liked, null)).toMatchObject({ liked: false, reaction: null, likes: 2 });
  });
  it('replaces one kind by another without counting it twice', () => {
    const changed = withReaction(post({ liked: true, reaction: 'like', likes: 3 }), 'haha');
    expect(changed).toMatchObject({ reaction: 'haha', likes: 3, topReactions: ['like', 'haha'] });
  });
  it('drops the reader’s previous kind when only the reader gave it', () => {
    const mine = post({ liked: true, reaction: 'like', likes: 1, topReactions: ['like'] });
    expect(withReaction(mine, 'haha').topReactions).toEqual(['haha']);
    expect(withReaction(mine, null).topReactions).toEqual([]);
    const two = post({ liked: true, reaction: 'love', likes: 2, topReactions: ['like', 'love'] });
    expect(withReaction(two, 'sad').topReactions).toEqual(['like', 'sad']);
  });
  it('keeps the previous kind when someone else gave it too', () => {
    const shared = post({ liked: true, reaction: 'like', likes: 2, topReactions: ['like'] });
    expect(withReaction(shared, 'haha').topReactions).toEqual(['like', 'haha']);
  });
  it('keeps the three most given when they are full', () => {
    const full = post({ topReactions: ['love', 'haha', 'sad'] });
    expect(withReaction(full, 'angry').topReactions).toEqual(['love', 'haha', 'sad']);
  });
  it('changes nothing when the state is already there', () => {
    const p = post({ liked: true, reaction: 'love' });
    expect(withReaction(p, 'love')).toBe(p);
  });
  it('never goes under zero', () => {
    expect(withReaction(post({ liked: true, reaction: 'like', likes: 0 }), null).likes).toBe(0);
  });
  it('changes only the post asked for', () => {
    const a = post({ id: 'a' });
    const b = post({ id: 'b' });
    const out = mapPost([a, b], 'b', (p) => withReaction(p, 'like'));
    expect(out[0]).toBe(a);
    expect(out[1]).toMatchObject({ id: 'b', liked: true });
  });
});

describe('nextBefore', () => {
  it('is the oldest post of a full page, nothing for a short one', () => {
    const full = Array.from({ length: 30 }, (_, i) => post({ id: `p${i}`, createdAt: ago(i) }));
    expect(nextBefore(full)).toBe(full[29]?.createdAt);
    expect(nextBefore(full.slice(0, 29))).toBeUndefined();
  });

  it('names the post too where old times are only days', () => {
    const full = Array.from({ length: 30 }, (_, i) => post({ id: `p${i}`, createdAt: ago(i) }));
    expect(nextCursor(full)).toEqual({ before: full[29]?.createdAt, beforeId: 'p29' });
    expect(nextCursor(full.slice(0, 29))).toBeUndefined();
  });
});

describe('isPast', () => {
  it('does not take the start of a day for a time before that day’s posts', () => {
    const exact = '2026-12-19T12:20:00.000Z';
    expect(isPast('2026-12-18T21:00:00.000Z', exact)).toBe(false);
    expect(isPast('2026-12-17T21:00:00.000Z', exact)).toBe(true);
    expect(isPast(exact, '2026-12-18T21:00:00.000Z')).toBe(false);
  });
});

describe('throttleCalls', () => {
  afterEach(() => vi.useRealTimers());

  it('runs the first call at once and the calls meanwhile once at the end of the window', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const fn = vi.fn();
    const t = throttleCalls(fn, 1000);
    t.call();
    expect(fn).toHaveBeenCalledTimes(1);
    t.call();
    t.call();
    t.call();
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(fn).toHaveBeenCalledTimes(2);
    // Quiet for a window: the next one is at once again.
    vi.advanceTimersByTime(1000);
    t.call();
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('drops the call waiting on cancel', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    const fn = vi.fn();
    const t = throttleCalls(fn, 1000);
    t.call();
    t.call();
    t.cancel();
    vi.advanceTimersByTime(2000);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
