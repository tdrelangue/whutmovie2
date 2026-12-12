import { describe, expect, it } from "vitest";
import { parseMembers } from "./group-members";

describe("parseMembers", () => {
  it("numbers films in the order given and keeps spoiler flags", () => {
    expect(parseMembers([{ movieId: "b", spoilerHidden: true }, { movieId: "a" }])).toEqual({
      members: [{ movieId: "b", order: 0, spoilerHidden: true }, { movieId: "a", order: 1, spoilerHidden: false }],
    });
  });
  it("refuses a film listed twice", () => {
    expect(parseMembers([{ movieId: "a" }, { movieId: "a" }]).error).toMatch(/twice/);
  });
  it("refuses something that isn't a list", () => {
    expect(parseMembers("nope").error).toBeTruthy();
  });
});
