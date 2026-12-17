// A grouped list's first groups (useOpenRows): whole groups until `limit` rows are in, so a
// group's heading and its count never change as the rest comes. The first group always shows.
export function firstGroups<G>(
  groups: readonly G[],
  limit: number,
  size: (group: G) => number,
): readonly G[] {
  if (limit === Infinity) return groups;
  let rows = 0;
  let end = 0;
  while (end < groups.length && (end === 0 || rows < limit)) {
    rows += size(groups[end] as G);
    end += 1;
  }
  return end === groups.length ? groups : groups.slice(0, end);
}
