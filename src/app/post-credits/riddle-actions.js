"use server";

import { canTryFinal, openDoor, readProgress } from "@/lib/qpub-egg";
import { findRiddle, isRightAnswer, pickWrongLine } from "@/lib/qpub-riddles";
import { loadRiddles } from "@/lib/qpub-riddle-store";

const MAX_GUESS_LENGTH = 120;

// Checks a riddle answer on the server. A right answer opens the door (cookie);
// a wrong one gets a snarky line and nothing else. No hints, ever.
export async function checkRiddle(door, riddleId, guess, previousLine) {
  try {
    const riddle = findRiddle(door, String(riddleId ?? ""), await loadRiddles(door));
    const text = String(guess ?? "").slice(0, MAX_GUESS_LENGTH);
    if (!riddle || !text.trim()) return { isCorrect: false, line: pickWrongLine(previousLine) };
    if (door === "final" && !canTryFinal(await readProgress())) {
      return { isCorrect: false, line: "This door is still locked." };
    }
    if (!isRightAnswer(riddle, text)) return { isCorrect: false, line: pickWrongLine(previousLine) };
    await openDoor(door);
    return { isCorrect: true, line: null };
  } catch {
    return { isCorrect: false, line: "Something broke. Not your fault, for once. Try again." };
  }
}
