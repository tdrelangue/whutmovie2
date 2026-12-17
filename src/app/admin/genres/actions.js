"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteOrExplain } from "@/lib/admin-delete";
import { slugify } from "@/lib/slugify";
import { text } from "@/lib/admin-form";

function refreshGenres() {
  revalidatePath("/admin", "layout");
  revalidatePath("/movies");
}

const EMPTY = { error: "The name is empty." };
const TAKEN = { error: "Another genre already has that name." };
const BROKE = { error: "Not saved: the database refused it. Try again in a moment." };

// Two tabs can both see the name as free; the database then refuses the second.
function refusal(error) {
  return error?.code === "P2002" ? TAKEN : BROKE;
}

async function nameTaken(name, exceptId) {
  return prisma.genre.findFirst({ where: { name: { equals: name, mode: "insensitive" }, ...(exceptId && { NOT: { id: exceptId } }) }, select: { id: true } });
}

export async function createGenre(formData) {
  await requireAdmin();
  const name = text(formData, "name");
  if (!name) return EMPTY;
  if (await nameTaken(name)) return TAKEN;
  try {
    await prisma.genre.create({ data: { name, slug: slugify(name) || `genre-${Date.now()}` } });
  } catch (error) {
    return refusal(error);
  }
  refreshGenres();
  return { ok: `“${name}” is in the list, with no film yet.` };
}

export async function renameGenre(formData) {
  await requireAdmin();
  const id = text(formData, "id");
  const name = text(formData, "name");
  if (!id || !name) return EMPTY;
  if (await nameTaken(name, id)) return TAKEN;
  try {
    await prisma.genre.update({ where: { id }, data: { name } });
  } catch (error) {
    return refusal(error);
  }
  refreshGenres();
  return { ok: "Renamed." };
}

/** Moves every film from one genre to another, then removes the first. Nothing is lost. */
export async function mergeGenre(formData) {
  await requireAdmin();
  const fromId = text(formData, "id");
  const intoId = text(formData, "into");
  if (!fromId || !intoId || fromId === intoId) return { error: "Pick a different genre to merge into." };
  const movies = await prisma.movie.findMany({ where: { genres: { some: { id: fromId } } }, select: { id: true } });
  try {
    await prisma.$transaction([
      prisma.genre.update({ where: { id: intoId }, data: { movies: { connect: movies } } }),
      prisma.genre.delete({ where: { id: fromId } }),
    ]);
  } catch {
    return { error: "Not merged: one of them may be gone already. Reload the page to check." };
  }
  refreshGenres();
  redirect("/admin/genres?done=merged");
}

export async function deleteGenre(formData) {
  await requireAdmin();
  const { error } = await deleteOrExplain(prisma.genre.delete({ where: { id: text(formData, "id") } }));
  if (error) return { error };
  refreshGenres();
  redirect("/admin/genres?done=deleted");
}
