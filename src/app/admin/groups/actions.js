"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteOrExplain } from "@/lib/admin-delete";
import { slugify } from "@/lib/slugify";
import { optionalText, text } from "@/lib/admin-form";
import { parseMembers } from "@/lib/group-members";

function refreshGroups(slug) {
  revalidatePath("/admin", "layout");
  revalidatePath("/categories/[slug]", "page");
  if (slug) revalidatePath(`/groups/${slug}`);
}

function readMembers(formData) {
  try {
    return parseMembers(JSON.parse(text(formData, "members") || "[]"));
  } catch {
    return { error: "The film list didn't come through. Reload the page and try again." };
  }
}

async function freeSlug(title) {
  const base = slugify(title) || "group";
  for (const candidate of [base, `${base}-2`, `${base}-3`]) {
    if (!(await prisma.movieGroup.findUnique({ where: { slug: candidate }, select: { id: true } }))) return candidate;
  }
  return `${base}-${Date.now()}`;
}

async function writeGroup(tx, id, fields, members, slug) {
  const group = id ? await tx.movieGroup.update({ where: { id }, data: fields }) : await tx.movieGroup.create({ data: { ...fields, slug } });
  await tx.movieGroupMember.deleteMany({ where: { groupId: group.id } });
  await tx.movieGroupMember.createMany({ data: members.map((m) => ({ ...m, groupId: group.id })) });
  return group;
}

/** Creates (no id) or saves a group and its films in order. The address never changes here. */
export async function saveGroup(_prev, formData) {
  await requireAdmin();
  const id = text(formData, "id") || null;
  const title = text(formData, "title");
  if (!title) return { error: "The title is empty." };
  const parsed = readMembers(formData);
  if (parsed.error) return { error: parsed.error };

  const fields = { title, description: optionalText(formData, "description") };
  const slug = id ? null : await freeSlug(title);
  let group;
  try {
    group = await prisma.$transaction((tx) => writeGroup(tx, id, fields, parsed.members, slug));
  } catch {
    return { error: "The database refused the change. Try again in a moment." };
  }
  refreshGroups(group.slug);
  redirect(`/admin/groups/${group.id}?saved=${id ? "1" : "new"}`);
}

export async function deleteGroup(formData) {
  await requireAdmin();
  const { row, error } = await deleteOrExplain(prisma.movieGroup.delete({ where: { id: text(formData, "id") } }));
  if (error) return { error };
  refreshGroups(row?.slug);
  redirect(`/admin/groups?deleted=${encodeURIComponent(row?.title ?? "")}`);
}

export async function changeGroupSlug(formData) {
  await requireAdmin();
  const id = text(formData, "id");
  const slug = slugify(text(formData, "slug"));
  if (!slug) return { error: "The address needs at least one letter or number." };
  const taken = await prisma.movieGroup.findUnique({ where: { slug }, select: { id: true } });
  if (taken && taken.id !== id) return { error: "Another group already uses that address." };
  const before = await prisma.movieGroup.findUnique({ where: { id }, select: { slug: true } });
  await prisma.movieGroup.update({ where: { id }, data: { slug } });
  refreshGroups(before?.slug);
  refreshGroups(slug);
  redirect(`/admin/groups/${id}?saved=slug`);
}
