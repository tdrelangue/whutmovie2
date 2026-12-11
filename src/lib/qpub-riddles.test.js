import { describe, expect, test } from "vitest";
import { POOLS, WRONG_LINES, checkRiddleInput, findRiddle, isRightAnswer, normalizeTitle, pickRiddle, pickWrongLine } from "./qpub-riddles";

const riddle = (answers) => ({ id: "x", text: "", answers });

describe("normalizing a title", () => {
  test("ignores case, accents, punctuation and a leading article", () => {
    expect(normalizeTitle("Le Magicien d'Oz!")).toBe("magicien d oz");
    expect(normalizeTitle("  THE Truman Show ")).toBe("truman show");
    expect(normalizeTitle("Là-haut")).toBe("haut");
  });
});

describe("checking an answer", () => {
  test("accepts any listed title, in any language", () => {
    const up = findRiddle("beer", "up");
    expect(isRightAnswer(up, "Up")).toBe(true);
    expect(isRightAnswer(up, "là-haut !")).toBe(true);
  });

  test("short titles must be exact", () => {
    expect(isRightAnswer(riddle(["Up"]), "Uo")).toBe(false);
    expect(isRightAnswer(riddle(["Oz"]), "Os")).toBe(false);
  });

  test("forgives one typo up to 8 letters, two beyond", () => {
    expect(isRightAnswer(riddle(["Avatar"]), "Avatr")).toBe(true);
    expect(isRightAnswer(riddle(["Avatar"]), "Avtr")).toBe(false);
    expect(isRightAnswer(riddle(["Toy Story"]), "Toy Stroy")).toBe(true);
    expect(isRightAnswer(riddle(["Inception"]), "Incepshon")).toBe(true);
  });

  test("an empty or punctuation-only guess is wrong", () => {
    expect(isRightAnswer(riddle(["Avatar"]), "")).toBe(false);
    expect(isRightAnswer(riddle(["Avatar"]), "?!")).toBe(false);
  });
});

describe("riddle pools", () => {
  test("every door has five riddles, each with an answer", () => {
    for (const door of ["beer", "popcorn", "final"]) {
      expect(POOLS[door]).toHaveLength(5);
      for (const item of POOLS[door]) expect(item.answers.length).toBeGreaterThan(0);
    }
  });

  test("the riddle sent to the browser has no answers", () => {
    const picked = pickRiddle("popcorn");
    expect(Object.keys(picked).sort()).toEqual(["id", "text"]);
  });

  test("unknown doors and ids find nothing, including object built-ins", () => {
    expect(findRiddle("beer", "nope")).toBeNull();
    expect(findRiddle("cellar", "up")).toBeNull();
    expect(findRiddle("constructor", "up")).toBeNull();
    expect(findRiddle("__proto__", "up")).toBeNull();
  });
});

describe("wrong-answer lines", () => {
  test("never repeat the previous line", () => {
    for (const previous of WRONG_LINES) {
      for (let i = 0; i < 20; i += 1) expect(pickWrongLine(previous)).not.toBe(previous);
    }
  });
});

describe("riddles typed in the admin", () => {
  test("keeps the text and one answer per line, without blanks or repeats", () => {
    expect(checkRiddleInput({ door: "beer", text: "  A bear eats marmalade.  ", answers: "Paddington\r\n\n  paddington 2 \nPaddington" }))
      .toEqual({ riddle: { door: "beer", text: "A bear eats marmalade.", answers: ["Paddington", "paddington 2"] } });
  });

  test("refuses an unknown door, an empty text or no answer", () => {
    expect(checkRiddleInput({ door: "cellar", text: "x", answers: "y" }).error).toBeTruthy();
    expect(checkRiddleInput({ door: "beer", text: "   ", answers: "y" }).error).toBeTruthy();
    expect(checkRiddleInput({ door: "beer", text: "x", answers: " \n " }).error).toBeTruthy();
  });

  test("refuses an answer nobody could type (only punctuation)", () => {
    expect(checkRiddleInput({ door: "beer", text: "x", answers: "?!" }).error).toBeTruthy();
  });

  test("picks from the database riddles when there are some", () => {
    const riddles = [{ id: "c1", text: "From the database.", answers: ["x"] }];
    expect(pickRiddle("beer", riddles)).toEqual({ id: "c1", text: "From the database." });
    expect(findRiddle("beer", "c1", riddles)).toBe(riddles[0]);
  });
});
