import { describe, expect, it } from 'vitest';

import {
  isIntent,
  JOIN_REQUEST_TTL_SECONDS,
  LOBBY_READ_GAP_MS,
  LOBBY_READ_JITTER_MS,
  lobbyReadDelay,
  MAX_JOIN_REQUESTS_PER_HOUR,
  proposalNotAccepted,
  proposalView,
  requesterStatus,
  ROOM_CHECK_COLUMNS,
  ROOM_CHECK_LIVE_SECONDS,
  ROOM_CHECK_SECONDS,
  roomCheckDiffers,
  sessionChannel,
  venueChannel,
} from './rooms.ts';

describe('room rules', () => {
  it('matches the spec', () => {
    expect(JOIN_REQUEST_TTL_SECONDS).toBe(60);
    expect(MAX_JOIN_REQUESTS_PER_HOUR).toBe(10);
  });

  it('names data-free broadcast channels', () => {
    expect(venueChannel('v1')).toBe('venue:v1');
    expect(sessionChannel('s1')).toBe('session:s1');
  });
});

describe('requesterStatus', () => {
  const expiresAt = '2026-09-27T10:01:00.000Z';
  const before = Date.parse('2026-09-27T10:00:30.000Z');
  const after = Date.parse('2026-09-27T10:01:00.000Z');

  it('shows accepted at once', () => {
    expect(requesterStatus('accepted', expiresAt, before)).toBe('accepted');
  });

  it('keeps a pending request pending until it expires, then unavailable', () => {
    expect(requesterStatus('pending', expiresAt, before)).toBe('pending');
    expect(requesterStatus('pending', expiresAt, after)).toBe('unavailable');
  });

  it('never lets a requester tell unavailable from pending before expiry', () => {
    expect(requesterStatus('unavailable', expiresAt, before)).toBe('pending');
  });
});

describe('room status check', () => {
  const active = {
    status: 'active',
    owner_session_id: 'o',
    phones: 2,
    visibility: 'private',
  };

  it('reads the columns it compares, often enough to catch a missed change in seconds', () => {
    expect(ROOM_CHECK_COLUMNS.split(', ').sort()).toEqual(
      ['owner_session_id', 'phones', 'status', 'visibility'].sort(),
    );
    expect(ROOM_CHECK_SECONDS).toBeLessThanOrEqual(5);
    expect(ROOM_CHECK_LIVE_SECONDS).toBeGreaterThan(ROOM_CHECK_SECONDS);
    expect(ROOM_CHECK_LIVE_SECONDS).toBeLessThanOrEqual(60);
  });

  it('sees no difference when nothing the screen shows changed', () => {
    expect(roomCheckDiffers(active, { ...active })).toBe(false);
    expect(roomCheckDiffers(null, null)).toBe(false);
    expect(roomCheckDiffers(undefined, null)).toBe(false);
  });

  it('sees a closed table and a table it can no longer read', () => {
    expect(roomCheckDiffers(active, { ...active, status: 'closed' })).toBe(true);
    expect(roomCheckDiffers(active, null)).toBe(true);
    expect(roomCheckDiffers(null, active)).toBe(true);
  });

  it('sees a person joining or leaving, a new owner and the lobby state (docs/SPEC_V4.md §4.E)', () => {
    expect(roomCheckDiffers(active, { ...active, phones: 3 })).toBe(true);
    expect(roomCheckDiffers(active, { ...active, owner_session_id: 'm' })).toBe(true);
    expect(roomCheckDiffers(active, { ...active, visibility: 'open' })).toBe(true);
  });
});

describe('game proposals on screen (docs/SPEC_V3.md §5.3)', () => {
  const now = Date.parse('2026-10-01T12:00:00Z');
  // A row from before Faz 2 has no side: the session decides.
  const proposal = (
    proposer: string,
    secondsLeft: number,
    side: 'owner' | 'guest' | null = null,
  ) => ({
    proposer_session_id: proposer,
    proposer_side: side,
    concept: 'tabu' as const,
    expires_at: new Date(now + secondsLeft * 1000).toISOString(),
  });
  const me = { sessionId: 'me', side: 'owner' as const };

  it("tells this table's proposal from the other's, and drops an expired one", () => {
    expect(proposalView(null, me, now)).toEqual({ kind: 'none' });
    expect(proposalView(proposal('me', 12), me, now)).toEqual({
      kind: 'mine',
      concept: 'tabu',
      secondsLeft: 12,
    });
    expect(proposalView(proposal('other', 30), me, now)).toMatchObject({ kind: 'theirs' });
    expect(proposalView(proposal('me', 0), me, now)).toEqual({ kind: 'none' });
    expect(proposalView(proposal('other', -3), me, now)).toEqual({ kind: 'none' });
  });

  // docs/SPEC_V3.md §22.E: a proposal is its side's; a teammate's is this phone's to wait for.
  it("treats a teammate's proposal as this side's", () => {
    expect(proposalView(proposal('mate', 12, 'owner'), me, now)).toMatchObject({ kind: 'mine' });
    expect(proposalView(proposal('other', 12, 'guest'), me, now)).toMatchObject({ kind: 'theirs' });
    expect(proposalView(proposal('me', 12, 'guest'), me, now)).toMatchObject({ kind: 'theirs' });
  });

  // S7: a decline and a timeout look the same to the proposer; an accepted proposal starts a game.
  it("says 'not accepted' only when this table's proposal goes away without a game", () => {
    const mine = proposalView(proposal('me', 10), me, now);
    const gone = proposalView(null, me, now);
    const expired = proposalView(proposal('me', 10), me, now + 11_000);
    expect(proposalNotAccepted(mine, gone, false)).toBe(true);
    expect(proposalNotAccepted(mine, expired, false)).toBe(true);
    expect(proposalNotAccepted(mine, gone, true)).toBe(false);
    const theirs = proposalView(proposal('other', 10), me, now);
    expect(proposalNotAccepted(theirs, gone, false)).toBe(false);
  });

  it('knows the intents', () => {
    expect(isIntent('game')).toBe(true);
    expect(isIntent('chat')).toBe(true);
    expect(isIntent('sohbet')).toBe(false);
  });
});

describe('lobbyReadDelay', () => {
  it('spreads the first read over the random wait', () => {
    expect(lobbyReadDelay(10_000, null, 0)).toBe(LOBBY_READ_JITTER_MS.min);
    expect(lobbyReadDelay(10_000, null, 0.999999)).toBe(LOBBY_READ_JITTER_MS.max);
    expect(lobbyReadDelay(10_000, null, 0.5)).toBe(900);
  });

  it('keeps the gap since the last read', () => {
    expect(lobbyReadDelay(10_000, 9_000, 0)).toBe(LOBBY_READ_GAP_MS - 1_000);
    expect(lobbyReadDelay(10_000, 10_000, 0.5)).toBe(LOBBY_READ_GAP_MS);
  });

  it('uses the random wait once the gap has passed', () => {
    expect(lobbyReadDelay(20_000, 10_000, 0)).toBe(LOBBY_READ_JITTER_MS.min);
  });

  it('clamps a random value out of range', () => {
    expect(lobbyReadDelay(0, null, -1)).toBe(LOBBY_READ_JITTER_MS.min);
    expect(lobbyReadDelay(0, null, 2)).toBe(LOBBY_READ_JITTER_MS.max);
  });
});
