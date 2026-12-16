/**
 * Link helpers shared by the category page cards.
 */

import { isOpenEverywhere } from "./streaming-link.js";

const PRIMARY_REGION = "FR";

/**
 * Movie page URL, carrying the page the visitor came from for the back link.
 * @param {string} slug
 * @param {string} [fromUrl]
 * @returns {string}
 */
export function movieHref(slug, fromUrl) {
  return fromUrl ? `/movies/${slug}?from=${encodeURIComponent(fromUrl)}` : `/movies/${slug}`;
}

/**
 * JustWatch France search, used when a film has no streaming links.
 * @param {string} title
 * @returns {string}
 */
export function justWatchSearchUrl(title) {
  return `https://www.justwatch.com/fr/recherche?q=${encodeURIComponent(title)}`;
}

/**
 * Pick the streaming links to show on a compact card: France only when France
 * has any, otherwise every other region. Websites open everywhere (a free film
 * on YouTube) always show. One link per platform and region; `regionNote` is
 * the region to warn about, empty when the link works in France.
 * @param {Array<{ id: string, platform: string, region: string, url: string }>} links
 * @returns {Array<{ id: string, platform: string, region: string, url: string, regionNote: string }>}
 */
export function pickWatchLinks(links) {
  const all = links ?? [];
  const primary = all.filter((l) => l.region === PRIMARY_REGION);
  const chosen = primary.length > 0 ? [...primary, ...all.filter(isOpenEverywhere)] : all;
  const seen = new Set();
  const unique = chosen.filter((l) => {
    const key = `${l.platform}/${l.region}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return unique.map((l) => ({ ...l, regionNote: l.region === PRIMARY_REGION || isOpenEverywhere(l) ? "" : l.region }));
}
