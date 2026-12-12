import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slugify";
import { formatRuntime } from "@/lib/runtime";
import { STREAMING_PLATFORMS, STREAMING_REGIONS } from "@/lib/streaming-platforms";
import { MovieForm } from "@/components/admin/movie-form";
import { PlaceInCategory } from "@/components/admin/place-in-category";
import { ConfirmForm } from "@/components/admin/kit/confirm-form";
import { ChangeAddress } from "@/components/admin/kit/change-address";
import { Notice } from "@/components/admin/kit/notice";
import {
  addStreamingLink, changeMovieSlug, deleteMovie, deleteStreamingLink,
  placeInCategory, removeFromCategory, saveMovie,
} from "../actions";

export const metadata = { title: "Edit movie · WhutMovie admin" };

const MESSAGES = {
  "1": "Saved.",
  new: "Movie added. Now put it in a category →",
  slug: "Address changed.",
  placed: "Added to the category.",
  "placed-demoted": "Added. The film that held that rank is now an honorable mention.",
  removed: "Removed from the category. The film is still in your library.",
  link: "Streaming link added.",
  "link-removed": "Streaming link removed.",
  "error:slug-taken": "Another film already uses that address. Nothing changed.",
  "error:slug-empty": "The new address was empty. Nothing changed.",
  "error:link": "That link wasn't added: pick a platform and region, and use an https:// address.",
  "error:no-category": "Choose a category first.",
};

async function getData(id) {
  const [movie, genres, categories] = await Promise.all([
    prisma.movie.findUnique({
      where: { id },
      include: {
        genres: { select: { id: true } },
        categories: { include: { category: { select: { id: true, title: true, slug: true } } }, orderBy: { rank: "asc" } },
        streamingLinks: { orderBy: { createdAt: "asc" } },
      },
    }),
    prisma.genre.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.category.findMany({
      where: { categoryType: "MOVIES" },
      orderBy: { title: "asc" },
      select: { id: true, title: true, assignments: { where: { rank: { not: null } }, select: { rank: true, movie: { select: { title: true } } } } },
    }),
  ]);
  return { movie, genres, categories };
}

function label(list, id) {
  return list.find((x) => x.id === id)?.label ?? id;
}

function CategoryList({ movie }) {
  if (movie.categories.length === 0) return <p className="small muted">Not in any category yet, so it only shows in the Movies list.</p>;
  return (
    <ul className="todo">
      {movie.categories.map((a) => (
        <li key={a.categoryId}>
          <div>
            <span className={`tag${a.rank ? " rank" : ""}`}>{a.rank ? `#${a.rank}` : "HM"}</span> <Link href={`/admin/categories/${a.categoryId}`}>{a.category.title}</Link>
            {a.angleLabel && <div className="small muted">{a.angleLabel}</div>}
          </div>
          <ConfirmForm action={removeFromCategory} fields={{ movieId: movie.id, categoryId: a.categoryId }} trigger="Remove" triggerClassName="btn btn-sm btn-ghost"
            title={`Remove from ${a.category.title}?`} body="The film stays in your library; only this pick goes." confirmLabel="Remove pick" />
        </li>
      ))}
    </ul>
  );
}

function StreamingPanel({ movie }) {
  const fromTmdb = movie.streamingLinks.filter((l) => l.source === "TMDB");
  const manual = movie.streamingLinks.filter((l) => l.source !== "TMDB");
  return (
    <section className="panel" aria-labelledby="watch-h">
      <h2 id="watch-h">Where to watch</h2>
      <div className="small muted">From TMDB (replaced by every sync):</div>
      <div style={{ margin: "6px 0 12px" }}>
        {fromTmdb.length ? fromTmdb.map((l) => <span key={l.id} className="tag">{label(STREAMING_PLATFORMS, l.platform)} · {l.region}</span>) : <span className="small muted">None. The public page points to JustWatch.</span>}
      </div>
      <div className="small muted">Added by you (kept by the sync):</div>
      <ul className="todo">
        {manual.map((l) => (
          <li key={l.id}>
            <a className="small" href={l.url} target="_blank" rel="noopener noreferrer">{label(STREAMING_PLATFORMS, l.platform)} · {l.region}</a>
            <ConfirmForm action={deleteStreamingLink} fields={{ id: l.id, movieId: movie.id }} trigger="Remove" triggerClassName="btn btn-sm btn-ghost"
              title="Remove this link?" body={l.url} confirmLabel="Remove link" />
          </li>
        ))}
        {manual.length === 0 && <li className="small muted">None</li>}
      </ul>
      <details style={{ marginTop: 8 }}>
        <summary className="btn btn-sm">+ Add a link</summary>
        <form action={addStreamingLink} style={{ display: "grid", gap: 8, marginTop: 10 }}>
          <input type="hidden" name="movieId" value={movie.id} />
          <select name="platform" aria-label="Platform" required>{STREAMING_PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
          <select name="region" aria-label="Region" required>{STREAMING_REGIONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
          <input type="url" name="url" aria-label="Link (https://)" placeholder="https://…" required pattern="https://.*" />
          <button type="submit" className="btn btn-sm btn-primary">Add link</button>
        </form>
      </details>
    </section>
  );
}

function deleteList(movie) {
  if (movie.categories.length === 0) return ["No category uses it."];
  return movie.categories.map((a) => `${a.rank ? `#${a.rank}` : "Honorable mention"} in ${a.category.title}`);
}

export default async function EditMoviePage({ params, searchParams }) {
  await requireAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { movie, genres, categories } = await getData(id);
  if (!movie) notFound();

  const facts = [movie.year, movie.runtime ? formatRuntime(movie.runtime) : null].filter(Boolean).join(" · ");
  const placeable = categories
    .filter((c) => !movie.categories.some((a) => a.categoryId === c.id))
    .map((c) => ({ id: c.id, title: c.title, holders: Object.fromEntries(c.assignments.map((a) => [a.rank, a.movie.title])) }));

  return (
    <>
      <Link className="crumb" href="/admin/movies">← Movies</Link>
      <div className="page-head">
        <div><h1>{movie.title}</h1><p className="sub">{facts}</p></div>
        <Link className="btn btn-ghost" href={`/movies/${movie.slug}`} target="_blank">View on site ↗</Link>
      </div>
      <Notice searchParams={query} messages={MESSAGES} />
      <div className="grid-2">
        <MovieForm action={saveMovie} movie={{ ...movie, genreIds: movie.genres.map((g) => g.id) }} genres={genres} />
        <div className="stack">
          <section className="panel" aria-labelledby="addr-h">
            <h2 id="addr-h">Page address</h2>
            <ChangeAddress action={changeMovieSlug} id={movie.id} basePath="/movies" slug={movie.slug} suggestion={slugify(movie.title)} />
          </section>
          <section className="panel" aria-labelledby="cats-h">
            <h2 id="cats-h">In categories</h2>
            <CategoryList movie={movie} />
            <div className="label" style={{ marginTop: 12 }}>Add to a category</div>
            <PlaceInCategory action={placeInCategory} movieId={movie.id} categories={placeable} />
          </section>
          <StreamingPanel movie={movie} />
          <section className="panel danger-zone" aria-labelledby="del-h">
            <h2 id="del-h">Delete this film</h2>
            <p className="small muted">Removes it from the site and from every category. There's no undo.</p>
            <ConfirmForm action={deleteMovie} fields={{ id: movie.id }} trigger="Delete film…"
              title={`Delete “${movie.title}”?`} body="This can't be undone. It also disappears from:" list={deleteList(movie)}
              typeToConfirm="DELETE" confirmLabel="Delete for good" />
          </section>
        </div>
      </div>
    </>
  );
}
