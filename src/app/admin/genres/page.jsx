import { SubmitButton } from "@/components/admin/kit/submit-button";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { GenreRow } from "@/components/admin/genre-row";
import { createGenre, deleteGenre, mergeGenre, renameGenre } from "./actions";

export const metadata = { title: "Genres · WhutMovie admin" };

const DONE = { added: "Genre added.", renamed: "Genre renamed.", merged: "Genres merged. The films kept a genre.", deleted: "Genre deleted." };
const ERRORS = { empty: "The name was empty.", taken: "Another genre already has that name.", merge: "Pick a different genre to merge into." };
const actions = { rename: renameGenre, merge: mergeGenre, remove: deleteGenre };

export default async function GenresPage({ searchParams }) {
  await requireAdmin();
  const [raw, params] = await Promise.all([
    prisma.genre.findMany({ select: { id: true, name: true, slug: true, _count: { select: { movies: true } } } }),
    searchParams,
  ]);
  const genres = raw.map((g) => ({ id: g.id, name: g.name, slug: g.slug, count: g._count.movies })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const done = DONE[params?.done];
  const error = ERRORS[params?.error];

  return (
    <>
      <div className="page-head"><div><h1>Genres</h1><p className="sub">Tags on films. Sorted by how many films use them.</p></div></div>
      {done && <div className="banner success" role="status"><span aria-hidden="true">✓</span><div><strong>{done}</strong></div></div>}
      {error && <div className="banner error" role="alert"><span aria-hidden="true">⚠</span><div><strong>Not saved. {error}</strong></div></div>}
      <form action={createGenre} className="toolbar">
        <input type="text" name="name" placeholder="New genre name" aria-label="New genre name" required style={{ maxWidth: 260 }} />
        <SubmitButton className="btn btn-primary btn-sm" busyLabel="Adding…">Add genre</SubmitButton>
      </form>
      <div className="table-wrap">
        <table className="list">
          <thead><tr><th scope="col">Name</th><th scope="col">Used by</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{genres.map((g) => <GenreRow key={g.id} genre={g} others={genres.filter((o) => o.id !== g.id)} actions={actions} />)}</tbody>
        </table>
      </div>
    </>
  );
}
