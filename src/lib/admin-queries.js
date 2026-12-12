import { prisma } from "@/lib/prisma";

// Everything the pickers need: films and groups with a poster and a note
// saying where they're already used.
export async function getPickerItems() {
  const [movies, groups] = await Promise.all([
    prisma.movie.findMany({
      orderBy: { title: "asc" },
      select: { id: true, title: true, year: true, posterUrl: true, _count: { select: { categories: true } } },
    }),
    prisma.movieGroup.findMany({
      orderBy: { title: "asc" },
      select: { id: true, title: true, members: { orderBy: { order: "asc" }, select: { movie: { select: { posterUrl: true } } } } },
    }),
  ]);
  const usedIn = (n) => (n ? `in ${n} categor${n === 1 ? "y" : "ies"}` : "in no category");
  return {
    movies: movies.map((m) => ({ id: m.id, title: m.title, year: m.year, posterUrl: m.posterUrl, note: usedIn(m._count.categories) })),
    groups: groups.map((g) => ({ id: g.id, title: g.title, posterUrl: g.members[0]?.movie.posterUrl ?? null, note: `${g.members.length} films` })),
  };
}
