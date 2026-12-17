import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { getFilm, parseLang, rankTrailers, searchFilms } from "./qpub-films";

const video = (key, extra) => ({ site: "YouTube", type: "Trailer", official: true, iso_639_1: "en", name: key, key, ...extra });

function tmdbAnswers(body) {
  const fetchMock = vi.fn(async () => ({ ok: true, json: async () => body }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => vi.stubEnv("TMDB_API_KEY", "test"));
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("ranking a film's trailers", () => {
  test("puts the game's language first, then the film's own", () => {
    const ranked = rankTrailers([
      video("german00000", { iso_639_1: "de" }),
      video("english0000"),
      video("french00000", { iso_639_1: "fr" }),
    ], "fr", "en");
    expect(ranked.map((trailer) => trailer.name)).toEqual(["french00000", "english0000", "german00000"]);
  });

  test("puts trailers before teasers, official ones first", () => {
    const ranked = rankTrailers([
      video("teaser00000", { type: "Teaser" }),
      video("reupload000", { official: false }),
      video("official000"),
    ], "en", "en");
    expect(ranked.map((trailer) => trailer.name)).toEqual(["official000", "reupload000", "teaser00000"]);
  });

  test("drops other sites, other kinds of video and broken ids", () => {
    expect(rankTrailers([
      video("vimeo000000", { site: "Vimeo" }),
      video("makingof000", { type: "Featurette" }),
      video("bad id"),
    ], "fr", "en")).toEqual([]);
  });
});

test("searches in the game's language and keeps what the list shows", async () => {
  const fetchMock = tmdbAnswers({ results: [{ id: 14160, title: "Là-haut", original_title: "Up", release_date: "2009-05-28", poster_path: "/up.jpg" }] });
  expect(await searchFilms("là-haut", "fr")).toEqual([
    { tmdbId: 14160, title: "Là-haut", originalTitle: "Up", year: "2009", thumbUrl: "https://image.tmdb.org/t/p/w92/up.jpg" },
  ]);
  expect(fetchMock.mock.calls[0][0].searchParams.get("language")).toBe("fr-FR");
});

test("a film without image, date, trailer or crew still gives a card", async () => {
  tmdbAnswers({ id: 1, title: "Obscur", original_title: "Obscur", runtime: 0 });
  expect(await getFilm(1, "fr")).toEqual({
    tmdbId: 1, title: "Obscur", originalTitle: "Obscur", year: "", runtime: null, director: "", posterUrl: null, sceneUrl: null, trailers: [],
  });
});

test("an unknown language reads as French", () => {
  expect([parseLang("en"), parseLang("xx"), parseLang(null), parseLang("constructor")]).toEqual(["en", "fr", "fr", "fr"]);
});
