// Kankimi Çiz (docs/SPEC_V4.md §4.F "Adım 4.6.11"), a trial feature (`draw_buddy`). The decisions are
// _shared/pure/kankiciz.ts's, as in Kaupholl: each call reads the game without a lock
// (kankiciz_read), decides here, and writes through kankiciz_commit, which under the table's lock
// checks that nothing changed since the read. A changed table means a new read and a new decision.
// What leaves here is only the open state and the caller's own view (rule 3); the secret (the
// kanki, everyone's builds) never does.
import { requireUser, serviceClient } from '../_shared/auth.ts';
import { dbError } from '../_shared/db.ts';
import { z } from '../_shared/deps.ts';
import { requireFeature } from '../_shared/features.ts';
import { handle } from '../_shared/http.ts';
import type { KankicizRequest, KankicizStartAnswer } from '../_shared/pure/api/games.ts';
import type { Json } from '../_shared/pure/database.ts';
import { AppError } from '../_shared/pure/errors.ts';
import {
  decideAction,
  KANKICIZ,
  type KankicizAnswer,
  type KankicizRequest as KankicizDecisionRequest,
  type KankicizSecret,
  type KankicizState,
  publicState,
  shuffle,
  startGame,
  viewFor,
} from '../_shared/pure/kankiciz.ts';
import { withTries } from '../_shared/pure/signum.ts';

// When the time runs out every maker's phone sends at once, and each write that lands makes the
// others read again: one try more than there can be makers.
const TRIES = KANKICIZ.maxPlayers;
const Room = z.uuid();
const Step = z.number().int().min(1).max(1_000_000);
const Part = z.string().min(1).max(40).nullable();

const Body: z.ZodType<KankicizRequest> = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('start'), roomId: Room }),
  z.strictObject({ action: z.literal('view'), roomId: Room }),
  z.strictObject({
    action: z.literal('submit'),
    roomId: Room,
    step: Step,
    build: z.strictObject({ c: Part, e: Part, h: Part, m: Part, n: Part }),
  }),
  z.strictObject({ action: z.literal('ready'), roomId: Room, step: Step }),
  z.strictObject({ action: z.literal('advance'), roomId: Room, step: Step }),
]);

const db = serviceClient();

// The secret kanki rests on this: never Math.random.
function cryptoRandom(): number {
  return (crypto.getRandomValues(new Uint32Array(1))[0] as number) / 2 ** 32;
}

type GameRead = {
  state: KankicizState;
  secret: KankicizSecret;
  rev: number;
  sessionId: string;
  now: string;
};

type PageRead = {
  pregame: Json;
  players: string[];
  looks: string[];
  isOwner: boolean;
  now: string;
};

Deno.serve(
  handle(async (req, raw): Promise<KankicizAnswer | KankicizStartAnswer> => {
    const body = Body.parse(raw);
    const user = await requireUser(req, db);
    requireFeature('draw_buddy');
    switch (body.action) {
      case 'start':
        return start(user.id, body.roomId);
      case 'view':
        return answer(false, await readGame(user.id, body.roomId));
      default:
        return play(user.id, body);
    }
  }),
);

const answer = (
  applied: boolean,
  { state, secret, sessionId }: Pick<GameRead, 'state' | 'secret' | 'sessionId'>,
): KankicizAnswer => ({
  applied,
  room: publicState(state),
  view: viewFor(sessionId, state, secret),
});

async function readGame(userId: string, roomId: string): Promise<GameRead> {
  const { data, error } = await db.rpc('kankiciz_read', {
    target_user_id: userId,
    target_room_id: roomId,
  });
  if (error) throw dbError('kankiciz_read', error);
  return data as unknown as GameRead;
}

type PlayBody = Extract<KankicizRequest, { action: 'submit' | 'ready' | 'advance' }>;

// A build counts only while its phase is open; an advance only once it closed.
const CLOCK = { submit: 'before', ready: 'any', advance: 'after' } as const;

function play(userId: string, body: PlayBody): Promise<KankicizAnswer> {
  const request: KankicizDecisionRequest =
    body.action === 'submit'
      ? { action: 'submit', step: body.step, build: body.build }
      : { action: body.action, step: body.step };
  return withTries(
    TRIES,
    async () => {
      const read = await readGame(userId, body.roomId);
      const decision = decideAction(
        read.state,
        read.secret,
        read.sessionId,
        request,
        new Date(read.now),
      );
      if (decision.kind === 'error') throw new AppError(decision.code, decision.code);
      if (decision.kind === 'noop') return answer(false, read);
      const { data, error } = await db.rpc('kankiciz_commit', {
        target_user_id: userId,
        target_room_id: body.roomId,
        read_state: read.state,
        read_rev: read.rev,
        read_session_id: read.sessionId,
        clock: CLOCK[body.action],
        new_state: decision.state,
        new_secret: decision.secret,
      });
      if (error) throw dbError('kankiciz_commit', error);
      if (!(data as { ok: boolean }).ok) return null;
      return answer(true, { ...decision, sessionId: read.sessionId });
    },
    // Changed at the same moment every time: the table as it is now.
    async () => answer(false, await readGame(userId, body.roomId)),
  );
}

// The owner starts: the order of telling and every round's kanki and parts are dealt here.
function start(userId: string, roomId: string): Promise<KankicizStartAnswer> {
  return withTries<KankicizStartAnswer>(
    3,
    async () => {
      const { data, error } = await db.rpc('kankiciz_pregame_read', {
        target_user_id: userId,
        target_room_id: roomId,
      });
      if (error) throw dbError('kankiciz_pregame_read', error);
      const read = data as unknown as PageRead;
      if (!read.isOwner) throw new AppError('not_owner', 'not_owner');
      if (read.players.length < KANKICIZ.minPlayers) {
        throw new AppError('not_enough_players', 'not_enough_players');
      }
      if (read.players.length > KANKICIZ.maxPlayers) {
        throw new AppError('too_many_players', 'too_many_players');
      }
      const dealt = startGame({
        seats: shuffle(read.players, cryptoRandom),
        avoid: read.looks,
        random: cryptoRandom,
        now: new Date(read.now),
      });
      const started = await db.rpc('kankiciz_start', {
        target_user_id: userId,
        target_room_id: roomId,
        read_pregame: read.pregame,
        new_state: dealt.state,
        new_secret: dealt.secret,
      });
      if (started.error) throw dbError('kankiciz_start', started.error);
      return (started.data as { ok: boolean }).ok ? { applied: true } : null;
    },
    () => Promise.resolve({ applied: false }),
  );
}
