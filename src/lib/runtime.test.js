import { describe, expect, test } from "vitest";
import { formatRuntime, parseRuntime } from "./runtime";

describe("parseRuntime", () => {
  test("returns whole minutes for a valid entry", () => {
    expect(parseRuntime("108")).toBe(108);
    expect(parseRuntime(" 95 ")).toBe(95);
  });

  test("returns null for empty, missing or nonsense values", () => {
    expect(parseRuntime("")).toBeNull();
    expect(parseRuntime(null)).toBeNull();
    expect(parseRuntime(undefined)).toBeNull();
    expect(parseRuntime("abc")).toBeNull();
    expect(parseRuntime("0")).toBeNull();
    expect(parseRuntime("-5")).toBeNull();
    expect(parseRuntime("90.5")).toBeNull();
    expect(parseRuntime("5000")).toBeNull();
  });
});

describe("formatRuntime", () => {
  test("shows minutes only under an hour", () => {
    expect(formatRuntime(48)).toBe("48 min");
  });

  test("shows hours and zero-padded minutes", () => {
    expect(formatRuntime(95)).toBe("1h 35");
    expect(formatRuntime(65)).toBe("1h 05");
  });

  test("shows whole hours without minutes", () => {
    expect(formatRuntime(120)).toBe("2h");
  });

  test("returns null when the runtime is unknown", () => {
    expect(formatRuntime(null)).toBeNull();
    expect(formatRuntime(undefined)).toBeNull();
    expect(formatRuntime(0)).toBeNull();
  });
});
