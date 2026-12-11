import "server-only";
import { cookies } from "next/headers";

// Easter-egg progress lives in one cookie: the doors already opened.
// Readable by the browser on purpose (the homepage shortcut reads it). Faking
// it only reveals a link to a page anyone can already open: the riddles are
// the fun, not a lock.
export const EGG_COOKIE = "qpub_egg";
export const DOORS = ["beer", "popcorn", "final"];
const ONE_YEAR_S = 60 * 60 * 24 * 365;

export async function readProgress() {
  const store = await cookies();
  const raw = store.get(EGG_COOKIE)?.value ?? "";
  const opened = new Set(raw.split(".").filter((door) => DOORS.includes(door)));
  return {
    beer: opened.has("beer"),
    popcorn: opened.has("popcorn"),
    final: opened.has("final"),
  };
}

export function canTryFinal(progress) {
  return progress.beer && progress.popcorn;
}

export async function openDoor(door) {
  const progress = await readProgress();
  const next = DOORS.filter((name) => progress[name] || name === door);
  const store = await cookies();
  store.set(EGG_COOKIE, next.join("."), {
    maxAge: ONE_YEAR_S,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
}
