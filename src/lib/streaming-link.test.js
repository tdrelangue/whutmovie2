import { describe, expect, test } from "vitest";
import { OTHER_SITE, isOpenEverywhere, readStreamingLink, siteNameFromUrl } from "./streaming-link";

const url = "https://www.youtube.com/watch?v=abc";
const other = (over) => readStreamingLink({ platform: OTHER_SITE, siteName: "", region: "INTL", url, ...over });

describe("siteNameFromUrl", () => {
  test.each([
    ["https://www.youtube.com/watch?v=abc", "YouTube"],
    ["https://m.youtube.com/watch?v=abc", "YouTube"],
    ["https://youtu.be/abc", "YouTube"],
    ["https://archive.org/details/x", "Internet Archive"],
    ["https://www.example.org/film", "example.org"],
    ["https://youtube.com.example.org/film", "youtube.com.example.org"],
    ["http://youtube.com/x", ""],
    ["nope", ""],
  ])("%s is %s", (address, name) => {
    expect(siteNameFromUrl(address)).toBe(name);
  });
});

describe("readStreamingLink", () => {
  test("keeps a platform from the list", () => {
    expect(readStreamingLink({ platform: "ARTE", region: "FR", url })).toEqual({ platform: "ARTE", region: "FR", url });
  });

  test("names another website from its address when no name is typed", () => {
    expect(other()).toEqual({ platform: "YouTube", region: "INTL", url });
  });

  test("keeps the name typed for another website", () => {
    expect(other({ siteName: "Old Films Club" }).platform).toBe("Old Films Club");
  });

  test("recognises a listed platform typed as another website", () => {
    expect(other({ siteName: "france.TV" }).platform).toBe("FRANCE_TV");
  });

  test.each([
    ["an unknown platform", { platform: "NOPE" }],
    ["an unknown region", { region: "XX" }],
    ["an http address", { url: "http://youtube.com/x" }],
    ["a script address", { url: "javascript:alert(1)" }],
    ["a name that is too long", { siteName: "x".repeat(41) }],
  ])("refuses %s", (_what, over) => {
    expect(other(over)).toBeNull();
  });
});

describe("isOpenEverywhere", () => {
  test("is only for other websites in the international region", () => {
    expect(isOpenEverywhere({ platform: "YouTube", region: "INTL" })).toBe(true);
    expect(isOpenEverywhere({ platform: "YouTube", region: "BE" })).toBe(false);
    expect(isOpenEverywhere({ platform: "NETFLIX", region: "INTL" })).toBe(false);
  });
});
