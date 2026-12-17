import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CategoriesTable } from "@/components/admin/categories-table";

export const metadata = { title: "Categories · WhutMovie admin" };

async function getCategories() {
  const categories = await prisma.category.findMany({
    orderBy: { updatedAt: "desc" },
    select: {
      id: true, title: true, categoryType: true, updatedAt: true,
      assignments: { orderBy: { rank: "asc" }, select: { rank: true, movie: { select: { title: true, posterUrl: true } } } },
      groupAssignments: { orderBy: { rank: "asc" }, select: { rank: true, group: { select: { title: true, members: { take: 1, orderBy: { order: "asc" }, select: { movie: { select: { posterUrl: true } } } } } } } },
    },
  });
  return categories.map((c) => {
    const isGroups = c.categoryType === "GROUPS";
    const picks = isGroups
      ? c.groupAssignments.map((a) => ({ rank: a.rank, title: a.group.title, posterUrl: a.group.members[0]?.movie.posterUrl ?? null }))
      : c.assignments.map((a) => ({ rank: a.rank, title: a.movie.title, posterUrl: a.movie.posterUrl }));
    return {
      id: c.id, title: c.title, isGroups,
      ranked: picks.filter((p) => p.rank),
      mentions: picks.filter((p) => !p.rank).length,
      updated: c.updatedAt.toLocaleDateString("en-GB"),
    };
  });
}

export default async function CategoriesPage({ searchParams }) {
  await requireAdmin();
  const [categories, params] = await Promise.all([getCategories(), searchParams]);
  return (
    <>
      <div className="page-head">
        <div><h1>Categories</h1><p className="sub">Each mood and its three picks. Newest edits first.</p></div>
        <Link className="btn btn-primary" href="/admin/categories/new">+ New category</Link>
      </div>
      {params?.deleted != null && <div className="banner success" role="status"><span aria-hidden="true">✓</span><div><strong>{params.deleted ? `“${params.deleted}” was deleted. Its films are still in your library.` : "It was already deleted."}</strong></div></div>}
      <CategoriesTable categories={categories} />
    </>
  );
}
