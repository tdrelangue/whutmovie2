import { expect, test } from "vitest";
import { sanitizeFromUrl } from "./from-url";
import { oneParam, pageParam } from "./search-params";

test("a back link stays on this site", () => {
  expect(sanitizeFromUrl("/movies?genre=drama")).toBe("/movies?genre=drama");
  for (const bad of ["//evil.example", "/\\evil.example", "%2F%2Fevil.example", "https://evil.example", "javascript:alert(1)", "%", null, ["/a"]]) {
    expect(sanitizeFromUrl(bad)).toBeNull();
  }
});

test("a page number is always usable", () => {
  expect(["3", "-5", "0", "abc", undefined, "99999999999", ["2", "7"]].map(pageParam)).toEqual([3, 1, 1, 1, 1, 10000, 2]);
});

test("a repeated parameter counts once", () => {
  expect([oneParam(["a", "b"]), oneParam("a"), oneParam(undefined)]).toEqual(["a", "a", ""]);
});
