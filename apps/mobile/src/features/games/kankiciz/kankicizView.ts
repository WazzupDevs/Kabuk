import {
  KANKICIZ_SLOTS,
  type KankicizBuild,
  type KankicizSlot,
  type KankicizState,
  lookOfParts,
} from '@shared/kankiciz.ts';
import { readPregame } from '@shared/gameFrame.ts';

import { lookStand } from '../../../theme/capsuleLook';
import { KANKICIZ_UI as U } from '../../../theme/kankiciz';

// What Kankimi Çiz's screens read of the table's row, and its drawings (KankicizGame.tsx).

type Row = { concept: string | null; game_state: unknown };
export type KankicizTable = KankicizState & { gameNo: number };
export type KankicizMode = 'pregame' | 'play' | 'end' | null;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

// The server writes the whole state in one piece (kankiciz_commit); its shape is checked where it
// decides which screen is drawn.
function isState(v: unknown): v is KankicizTable {
  return (
    isRecord(v) &&
    (v.phase === 'build' || v.phase === 'reveal' || v.phase === 'over') &&
    typeof v.step === 'number' &&
    typeof v.round === 'number' &&
    typeof v.endsAt === 'string' &&
    typeof v.closesAt === 'string' &&
    Array.isArray(v.seats) &&
    Array.isArray(v.tellers) &&
    Array.isArray(v.gone) &&
    isRecord(v.options) &&
    isRecord(v.scores)
  );
}

export const readKankicizState = (gameState: unknown): KankicizTable | null =>
  isState(gameState) ? gameState : null;

// The last game's end, only of a finished one: a game left half way goes back to the table.
export function readKankicizResult(gameState: unknown): KankicizTable | null {
  if (!isRecord(gameState) || !isRecord(gameState.lastGame)) return null;
  const last = gameState.lastGame;
  if (last.concept !== 'kankiciz' || last.abandoned === true) return null;
  return isState(last.kankiciz) ? last.kankiciz : null;
}

export function kankicizMode(room: Row): KankicizMode {
  if (room.concept === 'kankiciz' && readKankicizState(room.game_state)) return 'play';
  if (readPregame(room.game_state)?.concept === 'kankiciz') return 'pregame';
  if (readKankicizResult(room.game_state)) return 'end';
  return null;
}

export const EMPTY_BUILD: KankicizBuild = { c: null, e: null, h: null, m: null, n: null };

export const chosenCount = (build: KankicizBuild): number =>
  KANKICIZ_SLOTS.filter((slot) => build[slot] !== null).length;

// Before a colour and eyes are chosen the kanki stands grey, with the plain eyes.
export function kankiXml(build: KankicizBuild, view: KankicizSlot | 'full' = 'full'): string {
  const look = lookOfParts({ ...build, c: build.c ?? 'gri', e: build.e ?? 'klasik' });
  return lookStand(look).replace(/viewBox="[^"]*"/, `viewBox="${U.view[view]}"`);
}

// On the podium: its feet on the step, whatever the room over it.
export const standingXml = (build: KankicizBuild): string =>
  kankiXml(build).replace('<svg ', '<svg preserveAspectRatio="xMidYMax meet" ');

// A tile: the person's own kanki with this part on, near the part. A colour fills its tile.
export const tileXml = (build: KankicizBuild, slot: KankicizSlot, id: string): string =>
  slot === 'c'
    ? kankiXml({ ...EMPTY_BUILD, c: id }, 'c').replace(
        '<svg ',
        '<svg preserveAspectRatio="xMidYMid slice" ',
      )
    : kankiXml({ ...build, [slot]: id }, slot);

export type ScoreRow = { sid: string; score: number; place: number };

// Who stayed to the end, the highest first; the same points share a place.
export function scoreRows(state: Pick<KankicizState, 'seats' | 'gone' | 'scores'>): ScoreRow[] {
  const score = (sid: string) => state.scores[sid] ?? 0;
  const stayed = state.seats.filter((sid) => !state.gone.includes(sid));
  return stayed
    .map((sid) => ({
      sid,
      score: score(sid),
      place: 1 + stayed.filter((o) => score(o) > score(sid)).length,
    }))
    .sort((a, b) => a.place - b.place);
}

// The podium as it stands: the second at the left, the first in the middle, the third at the right.
export function podiumOf(rows: readonly ScoreRow[]): { row: ScoreRow; step: number }[] {
  return [1, 0, 2].flatMap((step) => {
    const row = rows[step];
    return row ? [{ row, step }] : [];
  });
}
