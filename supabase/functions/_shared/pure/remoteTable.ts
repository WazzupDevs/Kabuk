// Uzak Masa (deneme özelliği `remote_table`, docs/SPEC_V4.md §4.AJ): two tables of different
// venues play Signum, each table one team (the host's Mor, the guest's Pembe). What leaves the
// server of the other table is what the lobby shows: its name, icon and phone count.
import type { SignumSeat, SignumTeam } from './signum.ts';

export type RemoteOpponent = { name: string | null; icon: string | null; phones: number };

export type RemoteMatch =
  | { state: 'none' }
  | { state: 'searching' }
  | {
      state: 'matched';
      matchId: string;
      // This table hosts the game (its people are Mor); the guest's are Pembe.
      host: boolean;
      // The guest's way to the game: the host table's id (null for the host).
      hostRoomId: string | null;
      gameNo: number | null;
      playing: boolean;
      // The host's open Signum state of the match's game, for the guest only.
      game: unknown;
      opponent: RemoteOpponent;
    };

export type RemoteTeams = Record<SignumTeam, string[]>;

// The seats of the match's game: every person of a table on its team, one captain a team drawn by
// `rng` (the server passes a cryptographic one). Null when a team has nobody.
export function remoteSeats(teams: RemoteTeams, rng: () => number): SignumSeat[] | null {
  const seats: SignumSeat[] = [];
  for (const team of ['a', 'b'] as const) {
    const sids = [...teams[team]].sort();
    if (sids.length === 0) return null;
    const captain = sids[Math.min(sids.length - 1, Math.floor(rng() * sids.length))];
    for (const sid of sids) {
      seats.push({ sid, team, role: sid === captain ? 'captain' : 'guesser' });
    }
  }
  return seats;
}

// remote_match_for's answer as the app reads it; anything unexpected is no match.
export function readRemoteMatch(value: unknown): RemoteMatch {
  if (typeof value !== 'object' || value === null) return { state: 'none' };
  const v = value as Record<string, unknown>;
  if (v.state === 'searching') return { state: 'searching' };
  if (v.state !== 'matched' || typeof v.matchId !== 'string') return { state: 'none' };
  const o = (typeof v.opponent === 'object' && v.opponent !== null ? v.opponent : {}) as Record<
    string,
    unknown
  >;
  return {
    state: 'matched',
    matchId: v.matchId,
    host: v.host === true,
    hostRoomId: typeof v.hostRoomId === 'string' ? v.hostRoomId : null,
    gameNo: typeof v.gameNo === 'number' ? v.gameNo : null,
    playing: v.playing === true,
    game: v.game ?? null,
    opponent: {
      name: typeof o.name === 'string' ? o.name : null,
      icon: typeof o.icon === 'string' ? o.icon : null,
      phones: typeof o.phones === 'number' ? o.phones : 0,
    },
  };
}
