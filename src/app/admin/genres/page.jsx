import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { GenreAdd, GenreRow } from "@/components/admin/genre-row";
import { createGenre, deleteGenre, mergeGenre, renameGenre } from "./actions";

export const metadata = { title: "Genres · WhutMovie admin" };

const DONE = { merged: "Genres merged. The films kept a genre.", deleted: "Genre deleted." };
const actions = { rename: renameGenre, merge: mergeGenre, remove: deleteGenre };

export default async function GenresPage({ searchParams }) {
  await requireAdmin();
  const [raw, params] = await Promise.all([
    prisma.genre.findMany({ select: { id: true, name: true, slug: true, _count: { select: { movies: true } } } }),
    searchParams,
  ]);
  const genres = raw.map((g) => ({ id: g.id, name: g.name, slug: g.slug, count: g._count.movies })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const done = DONE[params?.done];

  return (
    <>
      <div className="page-head"><div><h1>Genres</h1><p className="sub">Tags on films. Sorted by how many films use them.</p></div></div>
      {done && <div className="banner success" role="status"><span aria-hidden="true">✓</span><div><strong>{done}</strong></div></div>}
      <GenreAdd action={createGenre} />
      <div className="table-wrap">
        <table className="list">
          <thead><tr><th scope="col">Name</th><th scope="col">Used by</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{genres.map((g) => <GenreRow key={g.id} genre={g} others={genres.filter((o) => o.id !== g.id)} actions={actions} />)}</tbody>
        </table>
        {genres.length === 0 && <p className="empty-note">No genres yet. Add the first one above.</p>}
      </div>
    </>
  );
}
