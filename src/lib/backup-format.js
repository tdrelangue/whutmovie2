/**
 * The backup file: everything needed to rebuild the site's content.
 * Pure helpers (no database) so they can be tested: reading a file safely,
 * and describing what importing it would change.
 *
 * Version 2 adds runtime, posters, groups, category type, angle labels and
 * riddles. Version 1 files (the old export) still import.
 */

export const BACKUP_VERSION = 2;

const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);
const int = (v) => (Number.isInteger(v) ? v : null);
const rank = (v) => ([1, 2, 3].includes(v) ? v : null);
const list = (v) => (Array.isArray(v) ? v : []);

function readMovie(m) {
  const slug = str(m?.slug);
  const title = str(m?.title);
  const whutSummary = str(m?.whutSummary);
  if (!slug || !title || !whutSummary) return null;
  return {
    slug, title, whutSummary,
    description: str(m.description), year: int(m.year), tmdbId: int(m.tmdbId), runtime: int(m.runtime),
    posterUrl: str(m.posterUrl)?.startsWith("https://") ? str(m.posterUrl) : null,
    genres: list(m.genres).map(str).filter(Boolean),
    streamingLinks: list(m.streamingLinks)
      .filter((l) => str(l?.platform) && str(l?.region) && str(l?.url)?.startsWith("https://"))
      .map((l) => ({ platform: str(l.platform), region: str(l.region), url: str(l.url) })),
  };
}

function readPicks(picks, mentions, key) {
  const ranked = list(picks).map((p) => ({ slug: str(p?.[key]), rank: rank(p?.rank), angleLabel: str(p?.angleLabel) }));
  const hms = list(mentions).map((p) => ({ slug: str(p?.[key]), rank: null, angleLabel: str(p?.angleLabel) }));
  return [...ranked, ...hms].filter((p) => p.slug);
}

function readCategory(c) {
  const slug = str(c?.slug);
  const title = str(c?.title);
  const description = str(c?.description);
  if (!slug || !title || !description) return null;
  return {
    slug, title, description,
    categoryType: c.categoryType === "GROUPS" ? "GROUPS" : "MOVIES",
    picks: readPicks(c.picks, c.honorableMentions, "movieSlug"),
    groupPicks: readPicks(c.groupPicks, c.groupHonorableMentions, "groupSlug"),
  };
}

function readGroup(g) {
  const slug = str(g?.slug);
  const title = str(g?.title);
  if (!slug || !title) return null;
  const members = list(g.members).map((m) => ({ movieSlug: str(m?.movieSlug), spoilerHidden: m?.spoilerHidden === true })).filter((m) => m.movieSlug);
  return { slug, title, description: str(g.description), members };
}

function readRiddle(r) {
  const door = ["beer", "popcorn", "final"].includes(r?.door) ? r.door : null;
  const text = str(r?.text);
  const answers = list(r?.answers).map(str).filter(Boolean);
  return door && text && answers.length ? { door, text, answers } : null;
}

/**
 * Checks a parsed file and keeps only well-formed entries.
 * @returns {{ backup: object, skipped: number } | { error: string }}
 */
export function readBackup(data) {
  if (!data || typeof data !== "object" || !Array.isArray(data.movies)) {
    return { error: "This isn't a WhutMovie backup: there's no list of movies in it." };
  }
  const parts = {
    genres: list(data.genres).map((g) => (str(g?.slug) && str(g?.name) ? { slug: str(g.slug), name: str(g.name) } : null)),
    movies: data.movies.map(readMovie),
    groups: list(data.groups).map(readGroup),
    categories: list(data.categories).map(readCategory),
    riddles: list(data.riddles).map(readRiddle),
  };
  const raw = Object.values(parts).reduce((n, arr) => n + arr.length, 0);
  const backup = Object.fromEntries(Object.entries(parts).map(([k, arr]) => [k, arr.filter(Boolean)]));
  const kept = Object.values(backup).reduce((n, arr) => n + arr.length, 0);
  return { backup, skipped: raw - kept };
}

const MOVIE_FIELDS = ["title", "whutSummary", "description", "year", "tmdbId", "runtime", "posterUrl"];

function movieChanged(site, file) {
  return MOVIE_FIELDS.some((f) => file[f] !== null && file[f] !== site[f]) || file.genres.join() !== [...site.genres].sort().join();
}

function picksKey(picks) {
  return picks.map((p) => `${p.slug}:${p.rank ?? "hm"}`).sort().join("|");
}

/**
 * What importing `file` into a site that currently holds `site` would do.
 * Both are in backup shape. Imports add and update; they never delete.
 */
export function describeImport(site, file) {
  const siteMovies = new Map(site.movies.map((m) => [m.slug, m]));
  const siteCats = new Map(site.categories.map((c) => [c.slug, c]));
  const fileMovieSlugs = new Set(file.movies.map((m) => m.slug));
  const sortedFileMovies = file.movies.map((m) => ({ ...m, genres: [...m.genres].sort() }));
  return {
    newMovies: file.movies.filter((m) => !siteMovies.has(m.slug)).map((m) => m.title),
    updatedMovies: sortedFileMovies.filter((m) => siteMovies.has(m.slug) && movieChanged(siteMovies.get(m.slug), m)).map((m) => m.title),
    newCategories: file.categories.filter((c) => !siteCats.has(c.slug)).map((c) => c.title),
    changedPicks: file.categories
      .filter((c) => siteCats.has(c.slug))
      .filter((c) => picksKey(c.picks) !== picksKey(siteCats.get(c.slug).picks) || picksKey(c.groupPicks) !== picksKey(siteCats.get(c.slug).groupPicks))
      .map((c) => c.title),
    keptMovies: site.movies.filter((m) => !fileMovieSlugs.has(m.slug)).length,
    groups: file.groups.length,
    riddles: file.riddles.length,
  };
}
