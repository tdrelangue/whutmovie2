import "server-only";
import { prisma } from "./prisma";
import { POOLS, RIDDLE_DOORS } from "./qpub-riddles";

// The riddles, kept in the database and edited at /admin/riddles.

const FIELDS = { id: true, door: true, text: true, answers: true };

// The riddles of one door. A door must always be playable: if the database
// can't be read, or the door has none, the built-in riddles are used.
export async function loadRiddles(door) {
  if (!RIDDLE_DOORS.includes(door)) return [];
  try {
    const riddles = await prisma.qpubRiddle.findMany({ where: { door }, select: FIELDS });
    return riddles.length ? riddles : POOLS[door];
  } catch (error) {
    console.error("[qpub-riddles] using the built-in riddles:", error.code ?? error.message);
    return POOLS[door];
  }
}

export function listAllRiddles() {
  return prisma.qpubRiddle.findMany({ orderBy: [{ door: "asc" }, { createdAt: "asc" }], select: { ...FIELDS, updatedAt: true } });
}

export function createRiddle(riddle) {
  return prisma.qpubRiddle.create({ data: riddle });
}

export function updateRiddle(id, riddle) {
  return prisma.qpubRiddle.update({ where: { id }, data: riddle });
}

// Refused (false) when it's the door's last riddle: a door can't be emptied.
export async function deleteRiddle(id) {
  const riddle = await prisma.qpubRiddle.findUnique({ where: { id }, select: { door: true } });
  if (!riddle) return true;
  const left = await prisma.qpubRiddle.count({ where: { door: riddle.door } });
  if (left <= 1) return false;
  await prisma.qpubRiddle.delete({ where: { id } });
  return true;
}
