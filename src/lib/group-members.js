/**
 * Reads the group editor's submitted member list: films in watching order,
 * each with its spoiler setting. Refuses duplicates.
 * @param {unknown} raw parsed JSON
 * @returns {{ members: { movieId: string, order: number, spoilerHidden: boolean }[] } | { error: string }}
 */
export function parseMembers(raw) {
  if (!Array.isArray(raw)) return { error: "The film list didn't come through. Reload the page and try again." };
  const seen = new Set();
  const members = [];
  for (const m of raw) {
    const movieId = typeof m?.movieId === "string" ? m.movieId : null;
    if (!movieId || seen.has(movieId)) return { error: "A film is in the group twice." };
    seen.add(movieId);
    members.push({ movieId, order: members.length, spoilerHidden: m.spoilerHidden === true });
  }
  return { members };
}
