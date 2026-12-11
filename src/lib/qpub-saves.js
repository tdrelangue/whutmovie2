import "server-only";
import { prisma } from "./prisma";

// Games saved on an admin account. Every call is scoped to one user: a
// save of someone else is never found, so it can't be read or deleted.

export const MAX_SAVES_PER_USER = 200;

const SUMMARY = { id: true, name: true, createdAt: true, updatedAt: true };

export function listSaves(userId) {
  return prisma.qpubSave.findMany({ where: { userId }, orderBy: { updatedAt: "desc" }, select: SUMMARY });
}

export function getSave(userId, id) {
  return prisma.qpubSave.findFirst({ where: { id, userId }, select: { ...SUMMARY, data: true } });
}

export async function createSave(userId, { name, data }) {
  const count = await prisma.qpubSave.count({ where: { userId } });
  if (count >= MAX_SAVES_PER_USER) return null;
  return prisma.qpubSave.create({ data: { userId, name, data }, select: SUMMARY });
}

export async function deleteSave(userId, id) {
  const { count } = await prisma.qpubSave.deleteMany({ where: { id, userId } });
  return count > 0;
}
