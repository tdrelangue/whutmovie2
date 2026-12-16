import { describe, expect, test } from "vitest";
import { justWatchSearchUrl, movieHref, pickWatchLinks } from "./movie-links";

const link = (platform, region, id = `${platform}-${region}`) => ({ id, platform, region, url: "https://example.test" });

describe("movieHref", () => {
  test("links to the movie page", () => {
    expect(movieHref("chef")).toBe("/movies/chef");
  });

  test("carries the page the visitor came from", () => {
    expect(movieHref("chef", "/categories/deliciously-good")).toBe(
      "/movies/chef?from=%2Fcategories%2Fdeliciously-good"
    );
  });
});

describe("justWatchSearchUrl", () => {
  test("searches JustWatch France for the title", () => {
    expect(justWatchSearchUrl("Me, Myself & Irene")).toBe(
      "https://www.justwatch.com/fr/recherche?q=Me%2C%20Myself%20%26%20Irene"
    );
  });
});

describe("pickWatchLinks", () => {
  test("shows only France when France has links", () => {
    const result = pickWatchLinks([link("NETFLIX", "BE"), link("NETFLIX", "FR"), link("MAX", "FR")]);
    expect(result.map((l) => l.platform)).toEqual(["NETFLIX", "MAX"]);
    expect(result.map((l) => l.regionNote)).toEqual(["", ""]);
  });

  test("falls back to other regions when France has none", () => {
    const result = pickWatchLinks([link("MUBI", "BE")]);
    expect(result.map((l) => l.regionNote)).toEqual(["BE"]);
  });

  test("always shows a website open everywhere, without a region", () => {
    const youtube = link("YouTube", "INTL");
    expect(pickWatchLinks([youtube, link("ARTE", "FR")]).map((l) => l.platform)).toEqual(["ARTE", "YouTube"]);
    expect(pickWatchLinks([youtube])[0].regionNote).toBe("");
  });

  test("drops duplicate platform links in the same region", () => {
    const result = pickWatchLinks([link("NETFLIX", "FR", "a"), link("NETFLIX", "FR", "b")]);
    expect(result.map((l) => l.id)).toEqual(["a"]);
  });

  test("returns nothing for a film without links", () => {
    expect(pickWatchLinks([])).toEqual([]);
    expect(pickWatchLinks(undefined)).toEqual([]);
  });
});
