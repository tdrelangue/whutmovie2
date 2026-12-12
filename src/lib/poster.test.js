import { describe, expect, it } from "vitest";
import { posterAt } from "./poster";

describe("posterAt", () => {
  it("swaps the TMDB size", () => {
    expect(posterAt("https://image.tmdb.org/t/p/w500/abc.jpg", "w92")).toBe("https://image.tmdb.org/t/p/w92/abc.jpg");
  });
  it("returns null without a poster", () => {
    expect(posterAt(null, "w92")).toBeNull();
  });
});
