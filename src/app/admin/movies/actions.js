"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { deleteOrExplain } from "@/lib/admin-delete";
import { slugify } from "@/lib/slugify";
import { parseRuntime } from "@/lib/runtime";
import { optionalInt, optionalText, pickRank, text } from "@/lib/admin-form";
import { planPlacement } from "@/lib/picks";
import { readStreamingLink } from "@/lib/streaming-link";
import { getPlatformById } from "@/lib/streaming-platforms";

function refreshMovie(movie) {
  revalidatePath("/admin", "layout");
  revalidatePath("/");
  revalidatePath("/categories/[slug]", "page");
  if (movie?.slug) revalidatePath(`/movies/${movie.slug}`);
}

function readMovie(formData) {
  return {
    title: text(formData, "title"),
    whutSummary: text(formData, "whutSummary"),
    description: optionalText(formData, "description"),
    year: optionalInt(formData, "year", { min: 1888, max: 2100 }),
    tmdbId: optionalInt(formData, "tmdbId", { min: 1 }),
    runtime: parseRuntime(formData.get("runtime")),
    posterUrl: optionalText(formData, "posterUrl"),
    genreIds: formData.getAll("genres").map((g) => g.toString()),
  };
}

async function titleTakenBy(title, exceptId) {
  return prisma.movie.findFirst({
    where: { title: { equals: title, mode: "insensitive" }, ...(exceptId && { NOT: { id: exceptId } }) },
    select: { title: true, year: true },
  });
}

async function freeSlug(title, year) {
  const base = slugify(title) || "movie";
  for (const candidate of [base, year ? `${base}-${year}` : null, `${base}-2`, `${base}-3`]) {
    if (candidate && !(await prisma.movie.findUnique({ where: { slug: candidate }, select: { id: true } }))) return candidate;
  }
  return `${base}-${Date.now()}`;
}

function checkMovie(m) {
  if (!m.title) return "The title is empty.";
  if (!m.whutSummary) return "“My take” is empty. It's what visitors read.";
  if (m.posterUrl && !m.posterUrl.startsWith("https://")) return "The poster address must start with https://.";
  return null;
}

/** Adds a film (no id) or saves an existing one. The page address never changes here. */
export async function saveMovie(_prev, formData) {
  await requireAdmin();
  const id = text(formData, "id") || null;
  const m = readMovie(formData);
  const problem = checkMovie(m);
  if (problem) return { error: problem };

  const clash = await titleTakenBy(m.title, id);
  if (clash) return { error: `Another film is already called “${clash.title}”${clash.year ? ` (${clash.year})` : ""}. Add the year to the title, for example.` };

  const { genreIds, ...fields } = m;
  let saved;
  try {
    saved = id
      ? await prisma.movie.update({ where: { id }, data: { ...fields, genres: { set: genreIds.map((g) => ({ id: g })) } } })
      : await prisma.movie.create({ data: { ...fields, slug: await freeSlug(m.title, m.year), genres: { connect: genreIds.map((g) => ({ id: g })) } } });
  } catch {
    return { error: "The database refused the change. Nothing was saved; try again in a moment." };
  }
  refreshMovie(saved);
  redirect(`/admin/movies/${saved.id}?saved=${id ? "1" : "new"}`);
}

export async function deleteMovie(formData) {
  await requireAdmin();
  const id = text(formData, "id");
  const { row, error } = await deleteOrExplain(prisma.movie.delete({ where: { id } }));
  if (error) return { error };
  refreshMovie(row);
  redirect(`/admin/movies?deleted=${encodeURIComponent(row?.title ?? "")}`);
}

/** Deliberate address change, behind its own warning dialog. */
export async function changeMovieSlug(formData) {
  await requireAdmin();
  const id = text(formData, "id");
  const slug = slugify(text(formData, "slug"));
  if (!id || !slug) return { error: "The address needs at least one letter or number." };
  const taken = await prisma.movie.findUnique({ where: { slug }, select: { id: true } });
  if (taken && taken.id !== id) return { error: "Another film already uses that address." };
  const before = await prisma.movie.findUnique({ where: { id }, select: { slug: true } });
  const movie = await prisma.movie.update({ where: { id }, data: { slug } });
  refreshMovie(before);
  refreshMovie(movie);
  redirect(`/admin/movies/${id}?saved=slug`);
}

/** Puts the film in a category as #1-#3 or a mention; the film already at that rank becomes a mention. */
export async function placeInCategory(formData) {
  await requireAdmin();
  const movieId = text(formData, "movieId");
  const categoryId = text(formData, "categoryId");
  const rank = pickRank(formData);
  if (!movieId || !categoryId) return { error: "Choose a category first." };

  const current = await prisma.categoryAssignment.findMany({ where: { categoryId }, select: { movieId: true, rank: true } });
  const { demotedId } = planPlacement(current.map((a) => ({ itemId: a.movieId, rank: a.rank })), movieId, rank);
  await prisma.$transaction([
    ...(demotedId ? [prisma.categoryAssignment.update({ where: { movieId_categoryId: { movieId: demotedId, categoryId } }, data: { rank: null, isHonorableMention: true } })] : []),
    prisma.categoryAssignment.upsert({
      where: { movieId_categoryId: { movieId, categoryId } },
      update: { rank, isHonorableMention: !rank },
      create: { movieId, categoryId, rank, isHonorableMention: !rank },
    }),
  ]);
  refreshMovie(null);
  return { ok: demotedId ? "Added. The film that held that rank is now an honorable mention." : "Added to the category." };
}

export async function removeFromCategory(formData) {
  await requireAdmin();
  const movieId = text(formData, "movieId");
  const categoryId = text(formData, "categoryId");
  const { error } = await deleteOrExplain(prisma.categoryAssignment.delete({ where: { movieId_categoryId: { movieId, categoryId } } }));
  if (error) return { error };
  refreshMovie(null);
  return { ok: "Removed from the category." };
}

// Looks and adds in one step, so pressing twice can't save the link twice.
// Returns null when the film already has this address for this region.
function createLinkOnce(movieId, link) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.streamingLink.findFirst({
      where: { movieId, url: link.url, region: link.region, source: "MANUAL" }, select: { id: true },
    });
    return existing ? null : tx.streamingLink.create({ data: { movieId, ...link } });
  }, { isolationLevel: "Serializable" });
}

/** Answers `{ added, linkId }` or `{ error }`, shown next to the button. */
export async function addStreamingLink(formData) {
  await requireAdmin();
  const movieId = text(formData, "movieId");
  const link = readStreamingLink({
    platform: text(formData, "platform"), siteName: text(formData, "siteName"),
    region: text(formData, "region"), url: text(formData, "url"),
  });
  if (!movieId || !link) return { error: "Not added: choose where it is, and use a full https:// address." };
  let saved;
  try {
    saved = await createLinkOnce(movieId, link);
  } catch {
    return { error: "Not added: the database refused it. Try again in a moment." };
  }
  if (!saved) return { isDuplicate: true, error: "Not added: this film already has that link." };
  refreshMovie(null);
  return { added: getPlatformById(saved.platform)?.label ?? saved.platform, linkId: saved.id };
}

/** Answers instead of redirecting, so the page stays where the admin is. */
export async function deleteStreamingLink(formData) {
  await requireAdmin();
  try {
    await prisma.streamingLink.deleteMany({ where: { id: text(formData, "id") } });
  } catch {
    return { error: "Not removed: the database refused it. Try again in a moment." };
  }
  refreshMovie(null);
  return { removed: true };
}
