// Saklambaç, the venue buddy's game (deneme özelliği `venue_buddy`, docs/SPEC_V4.md §4.AJ): it hides
// under a cup, the cups change places, the person finds it. One person, on one phone: no score
// leaves it and nothing is won, so the round is made here and not on the server.

export type CupRound = {
  // How many cups stand on the table.
  cups: number;
  // The cup it hides under (a cup's number is where it stood at the start).
  home: number;
  // Each step swaps the cups standing in two places.
  swaps: readonly (readonly [number, number])[];
  // One swap's length (ms).
  swapMs: number;
};

const CUPS = 3;
const MORE_CUPS = 4;
// From this round on a cup more.
export const MORE_FROM = 6;
const MAX_SWAPS = 12;
const FIRST_MS = 512;
const FASTER_MS = 48;
const LEAST_MS = 190;

function below(n: number, random: () => number): number {
  return Math.min(n - 1, Math.floor(random() * n));
}

// Round 1, 2, … : more swaps, each quicker. The same two places are never swapped twice in a row
// (it would only undo the step before).
export function cupRound(round: number, random: () => number = Math.random): CupRound {
  const cups = round < MORE_FROM ? CUPS : MORE_CUPS;
  const pairs: [number, number][] = [];
  for (let a = 0; a < cups; a += 1) for (let b = a + 1; b < cups; b += 1) pairs.push([a, b]);
  const swaps: [number, number][] = [];
  const count = Math.min(MAX_SWAPS, 2 + round);
  let last: [number, number] | undefined;
  for (let i = 0; i < count; i += 1) {
    const open = pairs.filter((p) => p !== last);
    last = open[below(open.length, random)];
    if (last) swaps.push(last);
  }
  return {
    cups,
    home: below(cups, random),
    swaps,
    swapMs: Math.max(LEAST_MS, FIRST_MS - FASTER_MS * (round - 1)),
  };
}

// Where each cup stands after every step: paths[cup][step], step 0 the start.
export function cupPaths(round: CupRound): number[][] {
  const paths = Array.from({ length: round.cups }, (_, cup) => [cup]);
  for (const [a, b] of round.swaps) {
    for (const path of paths) {
      const at = path[path.length - 1] ?? 0;
      path.push(at === a ? b : at === b ? a : at);
    }
  }
  return paths;
}
