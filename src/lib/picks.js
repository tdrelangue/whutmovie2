/**
 * Where a pick goes in a category. Putting an item at a rank that is taken
 * moves the item already there to the honorable mentions instead of
 * deleting it.
 *
 * @param {{ itemId: string, rank: number | null }[]} current  picks now in the category
 * @param {string} itemId  the film or group being placed
 * @param {number | null} rank  1-3, or null for an honorable mention
 * @returns {{ demotedId: string | null }}
 */
export function planPlacement(current, itemId, rank) {
  if (!rank) return { demotedId: null };
  const holder = current.find((p) => p.rank === rank && p.itemId !== itemId);
  return { demotedId: holder ? holder.itemId : null };
}

/**
 * Turns the category editor's submitted list into rows to save, checking
 * that ranks 1-3 are used at most once and nothing appears twice.
 * @param {unknown} raw  parsed JSON from the form
 * @returns {{ picks: { itemId: string, rank: number | null, angleLabel: string | null }[] } | { error: string }}
 */
export function parsePicks(raw) {
  if (!Array.isArray(raw)) return { error: "The picks didn't come through. Reload the page and try again." };
  const seen = new Set();
  const ranks = new Set();
  const picks = [];
  for (const p of raw) {
    const itemId = typeof p?.itemId === "string" ? p.itemId : null;
    const rank = [1, 2, 3].includes(p?.rank) ? p.rank : null;
    if (!itemId || seen.has(itemId)) return { error: "A film is listed twice in this category." };
    if (rank && ranks.has(rank)) return { error: `Two films are set as #${rank}.` };
    seen.add(itemId);
    if (rank) ranks.add(rank);
    const angle = typeof p.angleLabel === "string" ? p.angleLabel.trim().slice(0, 80) : "";
    picks.push({ itemId, rank, angleLabel: angle || null });
  }
  return { picks };
}
