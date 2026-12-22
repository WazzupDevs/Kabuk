// Kankimi Çiz (docs/SPEC_V4.md §4.F "Adım 4.6.11"; docs/decisions/kankimi-ciz.md): one player sees a
// secret kanki and tells it in words, the others build it from the same parts on their own phones.
// Pure and without dependencies: the Edge Function decides with it, the app reads its types and
// the parts' names. The secret (every round's kanki and parts, everyone's build) never leaves
// through publicState; viewFor gives a phone only what its role may see (rule 3).
import { CAPSULE_CATALOG } from './capsuleCatalog.ts';

export const KANKICIZ = {
  minPlayers: 3,
  maxPlayers: 8,
  // Fewer than this many left in the game: it is abandoned (one to tell, one to build).
  abandonBelow: 2,
  optionCount: 8,
  // Of the seven wrong options, this many come from the right one's own family.
  lookAlikes: 3,
  fullBonus: 2,
  buildSeconds: 75,
  // The phones send what they have when the time runs out; the server waits this long for it.
  graceSeconds: 3,
  revealSeconds: 25,
} as const;

// The parts a kanki is built from. No face part (`f`): glasses cover the eyes.
export const KANKICIZ_SLOTS = ['c', 'e', 'h', 'm', 'n'] as const;
export type KankicizSlot = (typeof KANKICIZ_SLOTS)[number];

export type KankicizParts = Record<KankicizSlot, string>;
// What a player made; a slot left empty is null.
export type KankicizBuild = Record<KankicizSlot, string | null>;
export type KankicizOptions = Record<KankicizSlot, string[]>;

// The catalogue's parts the game uses, in families that look alike at a glance. Left out: parts
// that cover the eyes or the neck (Astronot kaskı, Sakal, Uzun sakal, Haydut bandanası, Ninja
// maskesi, Halka) and parts too faint to tell on a small tile (Çiller, Atom rozeti).
export const KANKICIZ_FAMILIES: Record<KankicizSlot, readonly (readonly string[])[]> = {
  c: [
    ['mercan', 'seftali', 'hardal', 'krem', 'limon'],
    ['gok', 'lacivert', 'turkuaz', 'nane', 'yesil'],
    ['mor', 'lavanta', 'pembe', 'toz', 'gri', 'komur'],
  ],
  e: [
    ['kirpik', 'parilti', 'uzunkirpik', 'far', 'saskin'],
    ['kasli', 'sert', 'ninjagoz', 'klasik'],
    ['mutlu', 'uykulu', 'yorgun', 'kirp'],
    ['koyu', 'robot', 'ucgoz', 'sihirgoz'],
    ['yildiz', 'kalp', 'cekirdek', 'panda', 'nazargoz', 'zombi'],
  ],
  h: [
    ['kovboy', 'fotr', 'hasir', 'silindir', 'cadi', 'sihirbaz', 'korsan', 'kep'],
    ['tac', 'kraltac', 'prensestac', 'tacband', 'karttac'],
    ['kedi', 'tilki', 'ayi', 'tavsan', 'kurbaga'],
    ['anten', 'uzayli', 'kalptac', 'boynuz', 'geyik', 'tekboynuz'],
    ['kulaklik', 'headset', 'walkman', 'kulakpelus', 'mikrofon'],
    ['bere', 'noel', 'elf', 'barista', 'berefr', 'kasket', 'terssapka', 'kask'],
    ['havlu', 'denizci', 'ascisapka', 'balkabagi', 'parti'],
    ['bandanak', 'terbandi', 'neonbant', 'ninjabant', 'payet', 'cicek'],
    ['topuz', 'atkuyrugu', 'rocksac', 'afro', 'civata'],
    ['mohawk', 'elektrik', 'ibik', 'yele'],
    ['fiyonk', 'papatya', 'kelebek', 'kartanesi', 'orumcek', 'kalem'],
    ['kitap', 'fincan', 'kek', 'dondurma', 'cilek', 'hale'],
  ],
  m: [
    ['kivrik', 'biyik', 'kalinbiyik', 'atnali', 'dahibiyik', 'cikolata', 'kopuk', 'keci'],
    ['gulumse', 'kahkaha', 'dil', 'vampir', 'ohh'],
    ['ruj', 'parlakruj', 'opucuk', 'allik', 'kalpyanak'],
    ['sakiz', 'lolipop', 'gaga', 'domuz', 'kirmiziburun', 'cinko', 'kirli'],
  ],
  n: [
    ['fular', 'bandanae', 'sefful', 'atki', 'yilbasiatki', 'bogazli'],
    ['boa', 'simidi', 'kurk', 'lei', 'inci'],
    ['zincir', 'zilkolye', 'dikenli', 'can'],
    ['papyon', 'kravat', 'takimyaka', 'onluk', 'forma'],
    ['kalpkolye', 'elmas', 'pena', 'donut', 'zar', 'kumsaati', 'kure', 'nazar', 'simit'],
    ['madalya', 'duduk', 'kartaski', 'yakakarti'],
    ['yakacicek', 'ugur', 'mektup', 'rozet', 'latte', 'gezegen', 'kaset', 'serif', 'cay'],
    ['pelerin', 'buyupelerin', 'perikanat'],
  ],
};

export type KankicizPhase = 'build' | 'reveal' | 'over';

// The open state (rooms.game_state): every phone at the table reads it.
export type KankicizState = {
  phase: KankicizPhase;
  // One more at every phase; an action names the step it was made for.
  step: number;
  round: number;
  rounds: number;
  // The clock the phones show, and the moment the server closes the phase: in a build a few
  // seconds later (graceSeconds), so what the phones send at the end still counts.
  endsAt: string;
  closesAt: string;
  // Session ids. `tellers` is who tells in each round.
  seats: string[];
  gone: string[];
  tellers: string[];
  // This round's parts to choose from, the same for everyone.
  options: KankicizOptions;
  // Who has finished building in this round (not what they built).
  done: string[];
  reveal: {
    target: KankicizParts;
    builds: Record<string, KankicizBuild>;
    hits: Record<string, number>;
  } | null;
  // This round's points, from its reveal.
  points: Record<string, number>;
  scores: Record<string, number>;
  // For the end: each player's best kanki so far, and how many they got all right.
  best: Record<string, { build: KankicizBuild; hits: number }>;
  fulls: Record<string, number>;
  ready: string[];
  winners: string[] | null;
};

export type KankicizRound = { target: KankicizParts; options: KankicizOptions };

export type KankicizSecret = {
  plan: KankicizRound[];
  // This round's finished builds.
  builds: Record<string, KankicizBuild>;
};

// 0 ≤ x < 1; the server passes a cryptographic one.
export type Random = () => number;

const pick = <T>(items: readonly T[], random: Random): T =>
  items[Math.floor(random() * items.length)] as T;

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

export const slotPool = (slot: KankicizSlot): string[] => KANKICIZ_FAMILIES[slot].flat();

// The right part, some that look like it and some that do not, in a random order.
function dealOptions(slot: KankicizSlot, right: string, random: Random): string[] {
  const family = KANKICIZ_FAMILIES[slot].find((f) => f.includes(right)) ?? [];
  const alike = shuffle(
    family.filter((id) => id !== right),
    random,
  ).slice(0, KANKICIZ.lookAlikes);
  const others = shuffle(
    slotPool(slot).filter((id) => !family.includes(id)),
    random,
  ).slice(0, KANKICIZ.optionCount - 1 - alike.length);
  return shuffle([right, ...alike, ...others], random);
}

const eachSlot = <T>(make: (slot: KankicizSlot) => T): Record<KankicizSlot, T> => ({
  c: make('c'),
  e: make('e'),
  h: make('h'),
  m: make('m'),
  n: make('n'),
});

// The parts of a look code ("c:mor e:klasik h:korsan"); a slot without one is null.
export function partsOfLook(look: string): KankicizBuild {
  const worn = new Map(look.split(' ').map((p) => [p.slice(0, 1), p.slice(2)]));
  return eachSlot((slot) => worn.get(slot) ?? null);
}

// The look code the capsule is drawn from. An empty colour or eyes falls back to the drawing's own.
export function lookOfParts(parts: KankicizBuild): string {
  return KANKICIZ_SLOTS.flatMap((slot) => (parts[slot] ? [`${slot}:${parts[slot]}`] : [])).join(
    ' ',
  );
}

const sameParts = (a: KankicizBuild, b: KankicizBuild): boolean =>
  KANKICIZ_SLOTS.every((slot) => a[slot] === b[slot]);

// Every round's secret kanki. A part is not the right one twice in a game, and no kanki is one that
// somebody at the table wears (`avoid`: their look codes): the game never points at a person (rule 4).
export function dealPlan(
  rounds: number,
  avoid: readonly string[],
  random: Random,
): KankicizRound[] {
  const worn = avoid.map(partsOfLook);
  const used = eachSlot(() => new Set<string>());
  return Array.from({ length: rounds }, () => {
    let target: KankicizParts;
    do {
      target = eachSlot((slot) =>
        pick(
          slotPool(slot).filter((id) => !used[slot].has(id)),
          random,
        ),
      );
    } while (worn.some((w) => sameParts(w, target)));
    for (const slot of KANKICIZ_SLOTS) used[slot].add(target[slot]);
    return { target, options: eachSlot((slot) => dealOptions(slot, target[slot], random)) };
  });
}

// Everyone tells once; at a table of three, twice.
export const roundsFor = (players: number): number =>
  players <= KANKICIZ.minPlayers ? players * 2 : players;

const at = (now: Date, seconds: number): string =>
  new Date(now.getTime() + seconds * 1000).toISOString();

function buildClock(now: Date): { endsAt: string; closesAt: string } {
  return {
    endsAt: at(now, KANKICIZ.buildSeconds),
    closesAt: at(now, KANKICIZ.buildSeconds + KANKICIZ.graceSeconds),
  };
}

function revealClock(now: Date): { endsAt: string; closesAt: string } {
  const end = at(now, KANKICIZ.revealSeconds);
  return { endsAt: end, closesAt: end };
}

type Halves = { state: KankicizState; secret: KankicizSecret };

export function startGame(input: {
  // Already in a random order: it is the order of telling.
  seats: readonly string[];
  avoid: readonly string[];
  random: Random;
  now: Date;
}): Halves {
  const seats = [...input.seats];
  const rounds = roundsFor(seats.length);
  const plan = dealPlan(rounds, input.avoid, input.random);
  return {
    state: {
      phase: 'build',
      step: 1,
      round: 0,
      rounds,
      ...buildClock(input.now),
      seats,
      gone: [],
      tellers: Array.from({ length: rounds }, (_, n) => seats[n % seats.length] as string),
      options: (plan[0] as KankicizRound).options,
      done: [],
      reveal: null,
      points: {},
      scores: Object.fromEntries(seats.map((s) => [s, 0])),
      best: {},
      fulls: {},
      ready: [],
      winners: null,
    },
    secret: { plan, builds: {} },
  };
}

export const tellerOf = (state: KankicizState): string => state.tellers[state.round] as string;

export const isPlayer = (state: KankicizState, sid: string): boolean =>
  state.seats.includes(sid) && !state.gone.includes(sid);

const activeSeats = (state: KankicizState): string[] =>
  state.seats.filter((s) => !state.gone.includes(s));

// Who builds in this round.
export const makersOf = (state: KankicizState): string[] =>
  activeSeats(state).filter((s) => s !== tellerOf(state));

const tellerLeft = (state: KankicizState): boolean => state.gone.includes(tellerOf(state));

const closed = (state: KankicizState, now: Date): boolean =>
  now.getTime() >= Date.parse(state.closesAt);

// Nothing left to wait for in this phase.
function phaseDone(state: KankicizState): boolean {
  if (state.phase === 'build') {
    return tellerLeft(state) || makersOf(state).every((s) => state.done.includes(s));
  }
  return state.phase === 'reveal' && activeSeats(state).every((s) => state.ready.includes(s));
}

export const hitsOf = (build: KankicizBuild, target: KankicizParts): number =>
  KANKICIZ_SLOTS.filter((slot) => build[slot] === target[slot]).length;

export const pointsFor = (hits: number): number =>
  hits + (hits === KANKICIZ_SLOTS.length ? KANKICIZ.fullBonus : 0);

function openReveal({ state, secret }: Halves, now: Date): Halves {
  const { target } = secret.plan[state.round] as KankicizRound;
  const empty = eachSlot(() => null);
  const makers = makersOf(state);
  const builds = Object.fromEntries(makers.map((s) => [s, secret.builds[s] ?? empty]));
  const hits = Object.fromEntries(
    makers.map((s) => [s, hitsOf(builds[s] as KankicizBuild, target)]),
  );
  const points: Record<string, number> = Object.fromEntries(
    makers.map((s) => [s, pointsFor(hits[s] ?? 0)]),
  );
  // The teller earns what the best maker got right: telling well is what pays.
  points[tellerOf(state)] = Math.max(0, ...Object.values(hits));
  const scores = { ...state.scores };
  for (const [s, p] of Object.entries(points)) scores[s] = (scores[s] ?? 0) + p;
  const best = { ...state.best };
  const fulls = { ...state.fulls };
  for (const s of makers) {
    const n = hits[s] ?? 0;
    if (n > 0 && n >= (best[s]?.hits ?? 0))
      best[s] = { build: builds[s] as KankicizBuild, hits: n };
    if (n === KANKICIZ_SLOTS.length) fulls[s] = (fulls[s] ?? 0) + 1;
  }
  return {
    state: {
      ...state,
      phase: 'reveal',
      step: state.step + 1,
      ...revealClock(now),
      reveal: { target, builds, hits },
      points,
      scores,
      best,
      fulls,
      ready: [],
    },
    secret,
  };
}

function finish({ state, secret }: Halves, now: Date): Halves {
  const best = Math.max(0, ...activeSeats(state).map((s) => state.scores[s] ?? 0));
  const end = now.toISOString();
  return {
    state: {
      ...state,
      phase: 'over',
      step: state.step + 1,
      endsAt: end,
      closesAt: end,
      ready: [],
      winners: best > 0 ? activeSeats(state).filter((s) => state.scores[s] === best) : [],
    },
    secret: { ...secret, builds: {} },
  };
}

// The next round whose teller is still in the game, or the end.
function nextRound(halves: Halves, now: Date): Halves {
  const { state, secret } = halves;
  const round = state.tellers.findIndex((s, n) => n > state.round && !state.gone.includes(s));
  if (round === -1) return finish(halves, now);
  return {
    state: {
      ...state,
      phase: 'build',
      step: state.step + 1,
      round,
      ...buildClock(now),
      options: (secret.plan[round] as KankicizRound).options,
      done: [],
      reveal: null,
      points: {},
      ready: [],
    },
    secret: { ...secret, builds: {} },
  };
}

function nextPhase(halves: Halves, now: Date): Halves {
  // A round whose teller left counts for nobody.
  if (halves.state.phase === 'build' && !tellerLeft(halves.state)) return openReveal(halves, now);
  return nextRound(halves, now);
}

export type KankicizRequest =
  | { action: 'submit'; step: number; build: KankicizBuild }
  | { action: 'ready'; step: number }
  | { action: 'advance'; step: number };

export type KankicizDecision =
  | { kind: 'applied'; state: KankicizState; secret: KankicizSecret }
  | { kind: 'noop' }
  | { kind: 'error'; code: 'bad_request' | 'not_player' };

export function decideAction(
  state: KankicizState,
  secret: KankicizSecret,
  sid: string,
  request: KankicizRequest,
  now: Date,
): KankicizDecision {
  // Anyone at the table may move a clock that ran out, one phase at a time.
  if (request.action === 'advance') {
    if (state.phase === 'over' || request.step !== state.step || !closed(state, now)) {
      return { kind: 'noop' };
    }
    return { kind: 'applied', ...nextPhase({ state, secret }, now) };
  }
  if (!isPlayer(state, sid)) return { kind: 'error', code: 'not_player' };
  if (request.step !== state.step) return { kind: 'noop' };

  let next: Halves;
  if (request.action === 'submit') {
    if (state.phase !== 'build') return { kind: 'noop' };
    if (sid === tellerOf(state)) return { kind: 'error', code: 'not_player' };
    // The first one counts; the same step again changes nothing.
    if (state.done.includes(sid) || closed(state, now)) return { kind: 'noop' };
    const { build } = request;
    if (KANKICIZ_SLOTS.some((s) => build[s] !== null && !state.options[s].includes(build[s]))) {
      return { kind: 'error', code: 'bad_request' };
    }
    next = {
      state: { ...state, done: [...state.done, sid] },
      secret: { ...secret, builds: { ...secret.builds, [sid]: eachSlot((s) => build[s]) } },
    };
  } else {
    if (state.phase !== 'reveal' || state.ready.includes(sid)) return { kind: 'noop' };
    next = { state: { ...state, ready: [...state.ready, sid] }, secret };
  }
  return { kind: 'applied', ...(phaseDone(next.state) ? nextPhase(next, now) : next) };
}

// What the open state may say: named field by field, so nothing else of the row goes out.
export function publicState(state: KankicizState): KankicizState {
  const shown = state.phase !== 'build';
  return {
    phase: state.phase,
    step: state.step,
    round: state.round,
    rounds: state.rounds,
    endsAt: state.endsAt,
    closesAt: state.closesAt,
    seats: state.seats,
    gone: state.gone,
    tellers: state.tellers,
    options: state.options,
    done: state.done,
    reveal: shown ? state.reveal : null,
    points: shown ? state.points : {},
    scores: state.scores,
    best: state.best,
    fulls: state.fulls,
    ready: state.ready,
    winners: state.phase === 'over' ? state.winners : null,
  };
}

// What one phone may see besides the open state. `target`: the round's secret, for the teller and
// for the watchers. Who left the game sees nothing: they were building a moment ago.
export type KankicizView =
  | { role: 'teller' | 'watcher'; target: KankicizParts }
  | { role: 'maker'; build: KankicizBuild | null }
  | { role: 'out' };

export function viewFor(sid: string, state: KankicizState, secret: KankicizSecret): KankicizView {
  if (state.gone.includes(sid)) return { role: 'out' };
  const { target } = secret.plan[state.round] as KankicizRound;
  if (!state.seats.includes(sid)) return { role: 'watcher', target };
  if (sid === tellerOf(state)) return { role: 'teller', target };
  return { role: 'maker', build: secret.builds[sid] ?? null };
}

// Every play action's answer. `applied: false` is not an error: the phone shows the room as it is.
export type KankicizAnswer = {
  applied: boolean;
  room: KankicizState;
  view: KankicizView;
};

const NAMES: Record<KankicizSlot, ReadonlyMap<string, string>> = {
  c: new Map(CAPSULE_CATALOG.colors.map((x) => [x.id, x.name])),
  e: new Map(CAPSULE_CATALOG.eyes.map((x) => [x.id, x.name])),
  h: new Map(CAPSULE_CATALOG.parts.filter((x) => x.slot === 'h').map((x) => [x.id, x.name])),
  m: new Map(CAPSULE_CATALOG.parts.filter((x) => x.slot === 'm').map((x) => [x.id, x.name])),
  n: new Map(CAPSULE_CATALOG.parts.filter((x) => x.slot === 'n').map((x) => [x.id, x.name])),
};

export const partName = (slot: KankicizSlot, id: string): string => NAMES[slot].get(id) ?? '';

// The words the teller may not say: the parts' own names.
export const forbiddenWords = (target: KankicizParts): string[] =>
  KANKICIZ_SLOTS.map((slot) => partName(slot, target[slot]));
