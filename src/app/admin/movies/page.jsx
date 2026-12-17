import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { WATCHABLE_IN_FRANCE } from "@/lib/streaming-link";
import { MoviesTable } from "@/components/admin/movies-table";

export const metadata = { title: "Movies · WhutMovie admin" };

async function getMovies() {
  const movies = await prisma.movie.findMany({
    orderBy: { title: "asc" },
    select: {
      id: true, title: true, year: true, runtime: true, tmdbId: true, posterUrl: true,
      categories: { select: { rank: true, category: { select: { id: true, title: true } } }, orderBy: { rank: "asc" } },
      streamingLinks: { where: WATCHABLE_IN_FRANCE, select: { platform: true } },
      groupMemberships: { select: { group: { select: { id: true, title: true } } } },
    },
  });
  return movies.map(({ categories, streamingLinks, groupMemberships, ...m }) => ({
    ...m,
    groups: groupMemberships.map((g) => g.group),
    categories: categories.map((c) => ({ id: c.category.id, title: c.category.title, rank: c.rank })),
    frPlatforms: new Set(streamingLinks.map((l) => l.platform)).size,
  }));
}

export default async function MoviesPage({ searchParams }) {
  await requireAdmin();
  const [movies, params] = await Promise.all([getMovies(), searchParams]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Movies</h1>
          <p className="sub">Every film, searchable. Click one to edit it.</p>
        </div>
        <Link className="btn btn-primary" href="/admin/movies/new">+ Add a movie</Link>
      </div>
      {params?.deleted != null && (
        <div className="banner success" role="status"><span aria-hidden="true">✓</span><div><strong>{params.deleted ? `“${params.deleted}” was deleted.` : "It was already deleted."}</strong></div></div>
      )}
      <Suspense>
        <MoviesTable movies={movies} />
      </Suspense>
    </>
  );
}
