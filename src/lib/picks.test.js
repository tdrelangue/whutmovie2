import { describe, expect, it } from "vitest";
import { parsePicks, planPlacement } from "./picks";

describe("planPlacement", () => {
  const current = [{ itemId: "a", rank: 1 }, { itemId: "b", rank: 2 }, { itemId: "c", rank: null }];

  it("moves the film holding a taken rank to the mentions", () => {
    expect(planPlacement(current, "c", 2)).toEqual({ demotedId: "b" });
  });
  it("demotes nobody when the rank is free or the film already holds it", () => {
    expect(planPlacement(current, "c", 3)).toEqual({ demotedId: null });
    expect(planPlacement(current, "a", 1)).toEqual({ demotedId: null });
  });
  it("demotes nobody for an honorable mention", () => {
    expect(planPlacement(current, "d", null)).toEqual({ demotedId: null });
  });
});

describe("parsePicks", () => {
  it("keeps ranks, mentions and trimmed angles", () => {
    expect(parsePicks([{ itemId: "a", rank: 1, angleLabel: " Goofy " }, { itemId: "b", rank: null }])).toEqual({
      picks: [{ itemId: "a", rank: 1, angleLabel: "Goofy" }, { itemId: "b", rank: null, angleLabel: null }],
    });
  });
  it("refuses a rank used twice", () => {
    expect(parsePicks([{ itemId: "a", rank: 1 }, { itemId: "b", rank: 1 }])).toEqual({ error: "Two films are set as #1." });
  });
  it("refuses a film listed twice", () => {
    expect(parsePicks([{ itemId: "a", rank: 1 }, { itemId: "a", rank: null }]).error).toMatch(/twice/);
  });
  it("refuses something that isn't a list", () => {
    expect(parsePicks(null).error).toBeTruthy();
  });
  it("treats an out-of-range rank as a mention", () => {
    expect(parsePicks([{ itemId: "a", rank: 7 }]).picks[0].rank).toBeNull();
  });
});
