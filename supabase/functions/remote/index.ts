// Uzak Masa (deneme özelliği remote_table; docs/SPEC_V4.md §4.AJ): the owner of a table looks for a
// table in another venue (search), stops looking or ends the match (cancel), and starts the
// match's Signum (start): each table one team, one captain a team drawn here. The decisions on the
// board are signum's own (supabase/functions/signum); the guest's phones play there with the host
// table's id. Nothing of the other table leaves here.
import { requireUser, serviceClient } from '../_shared/auth.ts';
import { dbError } from '../_shared/db.ts';
import { z } from '../_shared/deps.ts';
import { requireFeature } from '../_shared/features.ts';
import { handle } from '../_shared/http.ts';
import type {
  RemoteCancelAnswer,
  RemoteRequest,
  RemoteSearchAnswer,
  RemoteStartAnswer,
} from '../_shared/pure/api/remote.ts';
import { AppError } from '../_shared/pure/errors.ts';
import { remoteSeats, type RemoteTeams } from '../_shared/pure/remoteTable.ts';
import { startGame, withTries } from '../_shared/pure/signum.ts';

const Room = z.uuid();

const Body: z.ZodType<RemoteRequest> = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('search'), roomId: Room }),
  z.strictObject({ action: z.literal('cancel'), roomId: Room }),
  z.strictObject({ action: z.literal('start'), roomId: Room }),
]);

const db = serviceClient();
const TRIES = 3;

// The key's and the captains' secrecy rest on this: never Math.random.
function cryptoRandom(): number {
  return (crypto.getRandomValues(new Uint32Array(1))[0] as number) / 2 ** 32;
}

Deno.serve(
  handle(async (req, raw): Promise<RemoteSearchAnswer | RemoteCancelAnswer | RemoteStartAnswer> => {
    const body = Body.parse(raw);
    requireFeature('remote_table');
    const user = await requireUser(req, db);
    switch (body.action) {
      case 'search': {
        const { data, error } = await db.rpc('remote_search', {
          target_user_id: user.id,
          target_room_id: body.roomId,
        });
        if (error) throw dbError('remote_search', error);
        return { state: data === 'matched' ? 'matched' : 'searching' };
      }
      case 'cancel': {
        const { error } = await db.rpc('remote_cancel', {
          target_user_id: user.id,
          target_room_id: body.roomId,
        });
        if (error) throw dbError('remote_cancel', error);
        return { state: 'none' };
      }
      case 'start':
        return start(user.id, body.roomId);
    }
  }),
);

type StartRead = { gameNo: number; teams: RemoteTeams; now: string };

async function loadPool(): Promise<string[]> {
  const { data, error } = await db
    .from('cards')
    .select('word')
    .eq('deck', 'signum')
    .eq('is_active', true);
  if (error) throw dbError('signum_pool', error);
  return data.map((row) => row.word).filter((word): word is string => word !== null);
}

function start(userId: string, roomId: string): Promise<RemoteStartAnswer> {
  return withTries<RemoteStartAnswer>(
    TRIES,
    async () => {
      const { data: raw, error: readError } = await db.rpc('remote_start_read', {
        target_user_id: userId,
        target_room_id: roomId,
      });
      if (readError) throw dbError('remote_start_read', readError);
      const read = raw as unknown as StartRead;
      const seats = remoteSeats(read.teams, cryptoRandom);
      if (!seats) throw new AppError('not_enough_players', 'not_enough_players');
      const started = startGame(
        {
          gameNo: read.gameNo + 1,
          seats,
          pool: await loadPool(),
          now: new Date(read.now),
          channels: { a: crypto.randomUUID(), b: crypto.randomUUID() },
        },
        cryptoRandom,
      );
      if ('error' in started) throw new AppError(started.error, started.error);
      const { data, error } = await db.rpc('remote_start', {
        target_user_id: userId,
        target_room_id: roomId,
        read_teams: read.teams,
        new_state: started.state,
        new_secret: started.secret,
      });
      if (error) throw dbError('remote_start', error);
      return (data as { ok: boolean }).ok ? { applied: true } : null;
    },
    () => Promise.resolve({ applied: false, reason: 'busy' }),
  );
}
