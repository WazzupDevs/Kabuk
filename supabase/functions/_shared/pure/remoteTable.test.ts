import { describe, expect, it } from 'vitest';

import { readRemoteMatch, remoteSeats } from './remoteTable.ts';

describe('remoteSeats', () => {
  it('puts each table on its team with one captain each', () => {
    const seats = remoteSeats({ a: ['s2', 's1'], b: ['s4', 's3', 's5'] }, () => 0);
    expect(seats).toEqual([
      { sid: 's1', team: 'a', role: 'captain' },
      { sid: 's2', team: 'a', role: 'guesser' },
      { sid: 's3', team: 'b', role: 'captain' },
      { sid: 's4', team: 'b', role: 'guesser' },
      { sid: 's5', team: 'b', role: 'guesser' },
    ]);
  });

  it('draws the captain with the given random and never past the last', () => {
    const seats = remoteSeats({ a: ['x', 'y'], b: ['p', 'q'] }, () => 0.999999);
    expect(seats?.filter((s) => s.role === 'captain').map((s) => s.sid)).toEqual(['y', 'q']);
  });

  it('refuses an empty team', () => {
    expect(remoteSeats({ a: ['x'], b: [] }, () => 0)).toBeNull();
  });
});

describe('readRemoteMatch', () => {
  it('reads none, searching and a match; anything else is none', () => {
    expect(readRemoteMatch(null)).toEqual({ state: 'none' });
    expect(readRemoteMatch({ state: 'searching' })).toEqual({ state: 'searching' });
    expect(readRemoteMatch({ state: 'matched' })).toEqual({ state: 'none' });
    expect(
      readRemoteMatch({
        state: 'matched',
        matchId: 'm',
        host: false,
        hostRoomId: 'h',
        gameNo: null,
        playing: false,
        game: null,
        opponent: { name: 'Mavi Masa', icon: 'kedi', phones: 3 },
      }),
    ).toEqual({
      state: 'matched',
      matchId: 'm',
      host: false,
      hostRoomId: 'h',
      gameNo: null,
      playing: false,
      game: null,
      opponent: { name: 'Mavi Masa', icon: 'kedi', phones: 3 },
    });
  });
});
