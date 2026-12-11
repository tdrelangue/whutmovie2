import { beforeEach, describe, expect, test, vi } from "vitest";

const progress = { doors: [] };
vi.mock("@/lib/qpub-egg", () => ({
  readProgress: vi.fn(async () => progress.doors),
  canTryFinal: (doors) => doors.includes("beer") && doors.includes("popcorn"),
  openDoor: vi.fn(async (door) => { progress.doors = [...progress.doors, door]; }),
}));

// The database: the built-in riddles unless a test edits them.
const db = vi.hoisted(() => ({ riddles: null }));
vi.mock("@/lib/qpub-riddle-store", async () => {
  const { POOLS } = await import("@/lib/qpub-riddles");
  return { loadRiddles: vi.fn(async (door) => db.riddles ?? POOLS[door] ?? []) };
});

const { checkRiddle } = await import("./riddle-actions");
const { openDoor } = await import("@/lib/qpub-egg");

beforeEach(() => {
  db.riddles = null;
  progress.doors = [];
  vi.mocked(openDoor).mockClear();
});

describe("checking a riddle on the server", () => {
  test("a right answer opens the door", async () => {
    expect(await checkRiddle("beer", "up", "Là-haut", null)).toEqual({ isCorrect: true, line: null });
    expect(openDoor).toHaveBeenCalledWith("beer");
  });

  test("a wrong answer gives a line and opens nothing", async () => {
    const result = await checkRiddle("beer", "up", "Shrek", null);
    expect(result.isCorrect).toBe(false);
    expect(result.line).toBeTruthy();
    expect(openDoor).not.toHaveBeenCalled();
  });

  test("the answer of another riddle doesn't count", async () => {
    expect((await checkRiddle("beer", "up", "Le Monde de Nemo", null)).isCorrect).toBe(false);
  });

  test("the last door stays shut until both others are open", async () => {
    expect((await checkRiddle("final", "avatar", "Avatar", null)).isCorrect).toBe(false);
    progress.doors = ["beer", "popcorn"];
    expect((await checkRiddle("final", "avatar", "Avatar", null)).isCorrect).toBe(true);
  });

  test("odd input never opens a door", async () => {
    for (const [door, id, guess] of [["cellar", "up", "Up"], ["beer", "nope", "Up"], ["beer", "up", ""], ["constructor", "up", "Up"], [null, null, null]]) {
      expect((await checkRiddle(door, id, guess, null)).isCorrect).toBe(false);
    }
    expect(openDoor).not.toHaveBeenCalled();
  });

  test("very long guesses are cut before checking", async () => {
    expect((await checkRiddle("beer", "up", "Up" + " ".repeat(200) + "x", null)).isCorrect).toBe(true);
  });

  test("uses the riddles edited in the admin, not the built-in ones", async () => {
    db.riddles = [{ id: "cnew0000000001", door: "beer", text: "A new one.", answers: ["Paddington"] }];
    expect((await checkRiddle("beer", "cnew0000000001", "paddington", null)).isCorrect).toBe(true);
    expect((await checkRiddle("beer", "up", "Là-haut", null)).isCorrect).toBe(false);
  });
});
