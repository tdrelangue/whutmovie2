"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slugify";
import { text } from "@/lib/admin-form";

function done(code) {
  revalidatePath("/admin", "layout");
  revalidatePath("/movies");
  redirect(`/admin/genres?done=${code}`);
}

async function nameTaken(name, exceptId) {
  return prisma.genre.findFirst({ where: { name: { equals: name, mode: "insensitive" }, ...(exceptId && { NOT: { id: exceptId } }) }, select: { id: true } });
}

export async function createGenre(formData) {
  await requireAdmin();
  const name = text(formData, "name");
  if (!name) redirect("/admin/genres?error=empty");
  if (await nameTaken(name)) redirect("/admin/genres?error=taken");
  await prisma.genre.create({ data: { name, slug: slugify(name) || `genre-${Date.now()}` } });
  done("added");
}

export async function renameGenre(formData) {
  await requireAdmin();
  const id = text(formData, "id");
  const name = text(formData, "name");
  if (!id || !name) redirect("/admin/genres?error=empty");
  if (await nameTaken(name, id)) redirect("/admin/genres?error=taken");
  await prisma.genre.update({ where: { id }, data: { name } });
  done("renamed");
}

/** Moves every film from one genre to another, then removes the first. Nothing is lost. */
export async function mergeGenre(formData) {
  await requireAdmin();
  const fromId = text(formData, "id");
  const intoId = text(formData, "into");
  if (!fromId || !intoId || fromId === intoId) redirect("/admin/genres?error=merge");
  const movies = await prisma.movie.findMany({ where: { genres: { some: { id: fromId } } }, select: { id: true } });
  await prisma.$transaction([
    prisma.genre.update({ where: { id: intoId }, data: { movies: { connect: movies } } }),
    prisma.genre.delete({ where: { id: fromId } }),
  ]);
  done("merged");
}

export async function deleteGenre(formData) {
  await requireAdmin();
  await prisma.genre.delete({ where: { id: text(formData, "id") } }).catch(() => null);
  done("deleted");
}
