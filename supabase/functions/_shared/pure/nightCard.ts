// Gece Kartı (deneme özelliği `night_card`, docs/SPEC_V4.md §4.AI): the story-sized card the
// person may share after leaving a venue. It is built on the phone from the person's own rows only:
// their game results (RLS: own rows) and the records of tonight whose pair became friends at that
// encounter (my_history_friends, joined with their own play history). Nothing about anyone else
// goes on the card: no name, no face, no alias; new friends are a count.

export type NightResult = { concept: string; won: boolean | null; completed_at: string };

// A record whose pair became friends there: its time and the friend's profile id (only counted).
export type NightFriend = { played_at: string; public_id: string };

export type NightGame = { concept: string; played: number; won: number };

export type NightSummary = {
  // Tonight's games, in the order they were first finished.
  games: NightGame[];
  // Games won tonight, all games together.
  wins: number;
  // Distinct people who became friends tonight; null when it could not be read (then the card says
  // nothing about it).
  newKanki: number | null;
};

// The night from the check-in's start: null when no game was finished in it (no card is offered).
export function nightSummary(
  startedAt: string,
  results: readonly NightResult[],
  friends: readonly NightFriend[] | null,
): NightSummary | null {
  const from = Date.parse(startedAt);
  if (Number.isNaN(from)) return null;
  const tonight = results
    .filter((r) => Date.parse(r.completed_at) >= from)
    .sort((a, b) => Date.parse(a.completed_at) - Date.parse(b.completed_at));
  if (tonight.length === 0) return null;
  const byConcept = new Map<string, NightGame>();
  for (const r of tonight) {
    const game = byConcept.get(r.concept) ?? { concept: r.concept, played: 0, won: 0 };
    game.played += 1;
    if (r.won === true) game.won += 1;
    byConcept.set(r.concept, game);
  }
  const games = [...byConcept.values()];
  const wins = games.reduce((n, g) => n + g.won, 0);
  const newKanki =
    friends === null
      ? null
      : new Set(friends.filter((f) => Date.parse(f.played_at) >= from).map((f) => f.public_id))
          .size;
  return { games, wins, newKanki };
}
