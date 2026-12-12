import type { Concept } from './rooms.ts';
import { gameTag } from './tableCard.ts';

// "Oyuncu aranıyor" (docs/SPEC_V4.md §4.AG): the owner of a table in the lobby calls for players and
// the venue chat shows an unnamed line that takes the reader to the lobby. A call stands `ttl`; the
// same table calls again only `cooldown` after its last call (ending it early does not shorten the
// wait), so a venue's chat hears a table at most once a quarter of an hour.
export const TABLE_CALL = {
  ttlSeconds: 15 * 60,
  cooldownSeconds: 15 * 60,
} as const;

// A call as the chat's page carries it: the lobby's own table id and game tag, nothing else.
export type TableCall = {
  roomId: string;
  gameTag: Concept | null;
  calledAt: string;
  endsAt: string;
};

export function toTableCall(row: {
  room_id: string;
  game_tag: string | null;
  called_at: string;
  ends_at: string;
}): TableCall {
  return {
    roomId: row.room_id,
    gameTag: gameTag(row.game_tag),
    calledAt: row.called_at,
    endsAt: row.ends_at,
  };
}

// Standing at `now` (ms): the chat drops a line whose time ran out without reading again.
export function callStands(call: Pick<TableCall, 'endsAt'>, now: number): boolean {
  return Date.parse(call.endsAt) > now;
}

// The owner's table calls now: in the lobby, its call standing.
export function tableCalling(
  room: { visibility: string; call_ends_at: string | null } | null | undefined,
  now: number,
): boolean {
  return (
    !!room &&
    room.visibility === 'open' &&
    !!room.call_ends_at &&
    callStands({ endsAt: room.call_ends_at }, now)
  );
}

// Merged into a newest-first stream by time: each call goes before the first row older than it.
export function withCalls<R, C extends Pick<TableCall, 'calledAt'>>(
  rows: readonly R[],
  timeOf: (row: R) => string,
  calls: readonly C[],
): (R | C)[] {
  const pending = [...calls].sort((a, b) => Date.parse(a.calledAt) - Date.parse(b.calledAt));
  const out: (R | C)[] = [];
  for (const row of rows) {
    const at = Date.parse(timeOf(row));
    let next = pending.at(-1);
    while (next && Date.parse(next.calledAt) >= at) {
      out.push(next);
      pending.pop();
      next = pending.at(-1);
    }
    out.push(row);
  }
  out.push(...pending.reverse());
  return out;
}
