import { describe, expect, it } from "vitest";
import { filmId, readNewAccount, safeNext } from "./account-rules";

describe("readNewAccount", () => {
  it("accepts a good account and lowercases the username", () => {
    expect(readNewAccount({ username: " Ana_B ", password: "longenough" })).toEqual({ account: { username: "ana_b", password: "longenough" } });
  });

  it.each(["ab", "a".repeat(21), "has space", "<b>", "é-è-ê", 12, undefined])("refuses the username %s", (username) => {
    expect(readNewAccount({ username, password: "longenough" }).errors.username).toBeTruthy();
  });

  it("refuses passwords that are too short, or longer than bcrypt reads", () => {
    expect(readNewAccount({ username: "ana", password: "short" }).errors.password).toMatch(/At least 8/);
    expect(readNewAccount({ username: "ana", password: "é".repeat(40) }).errors.password).toMatch(/too long/);
  });

  it("copes with no form at all", () => {
    expect(Object.keys(readNewAccount(null).errors)).toEqual(["username", "password"]);
  });
});

describe("safeNext", () => {
  it("keeps a page of this site", () => {
    expect(safeNext("/movies?genre=drama&page=2")).toBe("/movies?genre=drama&page=2");
  });

  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "/.//evil.example", "javascript:alert(1)", "/signin?next=/signin", "/signup", "", undefined, ["/a"]])("sends %s to the homepage", (value) => {
    expect(safeNext(value)).toBe("/");
  });
});

describe("filmId", () => {
  it("only accepts something that looks like an id", () => {
    expect(filmId("cmabc123")).toBe("cmabc123");
    expect(filmId("../account")).toBeNull();
    expect(filmId(undefined)).toBeNull();
  });
});
