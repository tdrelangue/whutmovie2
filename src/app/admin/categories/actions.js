"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteOrExplain } from "@/lib/admin-delete";
import { slugify } from "@/lib/slugify";
import { text } from "@/lib/admin-form";
import { parsePicks } from "@/lib/picks";

function refreshCategories(slug) {
  revalidatePath("/admin", "layout");
  revalidatePath("/");
  revalidatePath("/categories");
  if (slug) revalidatePath(`/categories/${slug}`);
}

function readPicks(formData, name) {
  try {
    return parsePicks(JSON.parse(text(formData, name) || "[]"));
  } catch {
    return { error: "The picks didn't come through. Reload the page and try again." };
  }
}

async function freeSlug(title) {
  const base = slugify(title) || "category";
  for (const candidate of [base, `${base}-2`, `${base}-3`]) {
    if (!(await prisma.category.findUnique({ where: { slug: candidate }, select: { id: true } }))) return candidate;
  }
  return `${base}-${Date.now()}`;
}

function readCategory(formData) {
  const movies = readPicks(formData, "moviePicks");
  const groups = readPicks(formData, "groupPicks");
  return {
    id: text(formData, "id") || null,
    title: text(formData, "title"),
    description: text(formData, "description"),
    categoryType: text(formData, "categoryType") === "GROUPS" ? "GROUPS" : "MOVIES",
    movies,
    groups,
  };
}

function checkCategory(c) {
  if (!c.title) return "The title is empty.";
  if (!c.description) return "The intro is empty. It's the first thing visitors read.";
  return c.movies.error || c.groups.error || null;
}

// Details and picks save in one transaction: picks are replaced as a whole,
// so ranks never clash halfway and a failed save changes nothing.
async function writeCategory(tx, c, fields, slug) {
  const category = c.id
    ? await tx.category.update({ where: { id: c.id }, data: fields })
    : await tx.category.create({ data: { ...fields, slug } });
  const categoryId = category.id;
  await tx.categoryAssignment.deleteMany({ where: { categoryId } });
  await tx.categoryAssignment.createMany({
    data: c.movies.picks.map((p) => ({ categoryId, movieId: p.itemId, rank: p.rank, isHonorableMention: !p.rank, angleLabel: p.angleLabel })),
  });
  await tx.categoryGroupAssignment.deleteMany({ where: { categoryId } });
  await tx.categoryGroupAssignment.createMany({
    data: c.groups.picks.map((p) => ({ categoryId, groupId: p.itemId, rank: p.rank, isHonorableMention: !p.rank, angleLabel: p.angleLabel })),
  });
  return category;
}

/** Creates (no id) or saves a category with all its picks. The address never changes here. */
export async function saveCategory(_prev, formData) {
  await requireAdmin();
  const c = readCategory(formData);
  const problem = checkCategory(c);
  if (problem) return { error: problem };

  const clash = await prisma.category.findFirst({
    where: { title: { equals: c.title, mode: "insensitive" }, ...(c.id && { NOT: { id: c.id } }) },
    select: { title: true },
  });
  if (clash) return { error: `Another category is already called “${clash.title}”.` };

  const fields = { title: c.title, description: c.description, categoryType: c.categoryType };
  const slug = c.id ? null : await freeSlug(c.title);
  let category;
  try {
    category = await prisma.$transaction((tx) => writeCategory(tx, c, fields, slug));
  } catch {
    return { error: "The database refused the change. Try again in a moment." };
  }
  refreshCategories(category.slug);
  redirect(`/admin/categories/${category.id}?saved=${c.id ? "1" : "new"}`);
}

export async function deleteCategory(formData) {
  await requireAdmin();
  const { row, error } = await deleteOrExplain(prisma.category.delete({ where: { id: text(formData, "id") } }));
  if (error) return { error };
  refreshCategories(row?.slug);
  redirect(`/admin/categories?deleted=${encodeURIComponent(row?.title ?? "")}`);
}

export async function changeCategorySlug(formData) {
  await requireAdmin();
  const id = text(formData, "id");
  const slug = slugify(text(formData, "slug"));
  if (!slug) return { error: "The address needs at least one letter or number." };
  const taken = await prisma.category.findUnique({ where: { slug }, select: { id: true } });
  if (taken && taken.id !== id) return { error: "Another category already uses that address." };
  const before = await prisma.category.findUnique({ where: { id }, select: { slug: true } });
  await prisma.category.update({ where: { id }, data: { slug } });
  refreshCategories(before?.slug);
  refreshCategories(slug);
  redirect(`/admin/categories/${id}?saved=slug`);
}
