import { describe, expect, it } from "vitest";
import { describeImport, readBackup } from "./backup-format";

const movie = (slug, extra = {}) => ({ slug, title: slug.toUpperCase(), whutSummary: "Funny.", genres: [], ...extra });

describe("readBackup", () => {
  it("refuses a file without movies", () => {
    expect(readBackup({ hello: 1 }).error).toMatch(/isn't a WhutMovie backup/);
    expect(readBackup(null).error).toBeTruthy();
  });

  it("skips broken entries and counts them", () => {
    const { backup, skipped } = readBackup({ movies: [movie("a"), { title: "no slug" }], riddles: [{ door: "beer", text: "?", answers: [] }] });
    expect(backup.movies.map((m) => m.slug)).toEqual(["a"]);
    expect(skipped).toBe(2);
  });

  it("reads old exports: honorable mentions become rankless picks", () => {
    const { backup } = readBackup({
      movies: [movie("a"), movie("b")],
      categories: [{ slug: "c", title: "C", description: "D", picks: [{ movieSlug: "a", rank: 1 }], honorableMentions: [{ movieSlug: "b" }] }],
    });
    expect(backup.categories[0].picks).toEqual([{ slug: "a", rank: 1, angleLabel: null }, { slug: "b", rank: null, angleLabel: null }]);
    expect(backup.categories[0].categoryType).toBe("MOVIES");
  });

  it("drops posters and links that aren't https", () => {
    const { backup } = readBackup({ movies: [movie("a", { posterUrl: "http://x", streamingLinks: [{ platform: "NETFLIX", region: "FR", url: "javascript:1" }] })] });
    expect(backup.movies[0].posterUrl).toBeNull();
    expect(backup.movies[0].streamingLinks).toEqual([]);
  });
});

describe("describeImport", () => {
  const site = readBackup({
    movies: [movie("a", { year: 2000 }), movie("b"), movie("gone")],
    categories: [{ slug: "c", title: "C", description: "D", picks: [{ movieSlug: "a", rank: 1 }] }],
  }).backup;

  it("lists new, changed and kept films, and categories whose picks change", () => {
    const file = readBackup({
      movies: [movie("a", { year: 2001 }), movie("b"), movie("new")],
      categories: [{ slug: "c", title: "C", description: "D", picks: [{ movieSlug: "b", rank: 1 }] }, { slug: "d", title: "Dee", description: "D" }],
    }).backup;
    expect(describeImport(site, file)).toMatchObject({
      newMovies: ["NEW"], updatedMovies: ["A"], newCategories: ["Dee"], changedPicks: ["C"], keptMovies: 1,
    });
  });

  it("reports nothing when the file matches the site", () => {
    const d = describeImport(site, site);
    expect([d.newMovies, d.updatedMovies, d.changedPicks]).toEqual([[], [], []]);
  });
});
