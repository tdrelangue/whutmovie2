import { beforeEach, describe, expect, test, vi } from "vitest";

const db = vi.hoisted(() => ({ findMany: vi.fn() }));
vi.mock("./prisma", () => ({ prisma: { qpubRiddle: { findMany: db.findMany } } }));

const { loadRiddles } = await import("./qpub-riddle-store");
const { POOLS } = await import("./qpub-riddles");

beforeEach(() => {
  db.findMany.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("loading a door's riddles", () => {
  test("uses the database", async () => {
    db.findMany.mockResolvedValue([{ id: "c1", door: "beer", text: "x", answers: ["y"] }]);
    expect(await loadRiddles("beer")).toEqual([{ id: "c1", door: "beer", text: "x", answers: ["y"] }]);
  });

  test("falls back to the built-in riddles when the database fails or the door is empty", async () => {
    db.findMany.mockRejectedValue(new Error("table missing"));
    expect(await loadRiddles("popcorn")).toBe(POOLS.popcorn);
    db.findMany.mockResolvedValue([]);
    expect(await loadRiddles("final")).toBe(POOLS.final);
  });

  test("never asks the database about a door that doesn't exist", async () => {
    expect(await loadRiddles("constructor")).toEqual([]);
    expect(db.findMany).not.toHaveBeenCalled();
  });
});
