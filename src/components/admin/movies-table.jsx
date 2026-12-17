"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { formatRuntime } from "@/lib/runtime";
import { posterAt } from "@/lib/poster";

const FILTERS = [
  { id: "all", label: "All", test: () => true },
  { id: "orphans", label: "In no category or group", test: (m) => m.categories.length === 0 && m.groups.length === 0 },
  { id: "nofr", label: "Not streaming in France", test: (m) => m.frPlatforms === 0 },
  { id: "notmdb", label: "No TMDB ID", test: (m) => !m.tmdbId },
];

function CategoryTags({ categories, groups }) {
  if (categories.length === 0 && groups.length === 0) return <span className="muted small">—</span>;
  return (
    <>
      {categories.map((c) => (
        <span key={c.id} className={`tag${c.rank ? " rank" : ""}`}>{c.rank ? `#${c.rank} ` : "HM · "}{c.title}</span>
      ))}
      {groups.map((g) => <span key={g.id} className="tag">Group · {g.title}</span>)}
    </>
  );
}

function MovieRow({ movie }) {
  const facts = [movie.year, movie.runtime ? formatRuntime(movie.runtime) : null].filter(Boolean).join(" · ");
  const href = `/admin/movies/${movie.id}`;
  return (
    <tr>
      <td>{movie.posterUrl ? <img className="thumb" src={posterAt(movie.posterUrl, "w92")} alt="" width="34" height="51" loading="lazy" /> : <span className="thumb" />}</td>
      <td><Link className="title" href={href}>{movie.title}</Link><div className="small muted">{facts}</div></td>
      <td className="small"><CategoryTags categories={movie.categories} groups={movie.groups} /></td>
      <td>{movie.frPlatforms ? <span className="pill ok">{movie.frPlatforms} in FR</span> : <span className="pill warn">None in FR</span>}</td>
      <td className="nowrap"><Link className="btn btn-sm" href={href}>Edit</Link></td>
    </tr>
  );
}

/** Searchable, filterable film list. Filters live in the URL so links like "?filter=orphans" work. */
export function MoviesTable({ movies }) {
  const router = useRouter();
  const params = useSearchParams();
  const [query, setQuery] = useState("");
  const filterId = FILTERS.some((f) => f.id === params.get("filter")) ? params.get("filter") : "all";
  const filter = FILTERS.find((f) => f.id === filterId);
  const q = query.trim().toLowerCase();
  const rows = movies.filter(filter.test).filter((m) => !q || m.title.toLowerCase().includes(q) || String(m.year ?? "").includes(q));

  function selectFilter(id) {
    router.replace(id === "all" ? "/admin/movies" : `/admin/movies?filter=${id}`, { scroll: false });
  }

  return (
    <>
      <div className="toolbar">
        <div className="search"><input type="search" placeholder="Search title or year…" aria-label="Search movies" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <div role="group" aria-label="Filter movies" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {FILTERS.map((f) => (
            <button key={f.id} type="button" className="filter" aria-pressed={f.id === filterId} onClick={() => selectFilter(f.id)}>
              {f.label}<span className="n">{movies.filter(f.test).length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="table-wrap">
        <table className="list">
          <thead><tr><th scope="col"><span className="sr-only">Poster</span></th><th scope="col">Film</th><th scope="col">Used in</th><th scope="col">Streaming</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {rows.map((m) => <MovieRow key={m.id} movie={m} />)}
          </tbody>
        </table>
        {rows.length === 0 && <p className="empty-note">{movies.length === 0 ? "No films yet. Add the first one with the button above." : `No film matches${q ? ` “${query}”` : " this filter"}.`}</p>}
      </div>
      <p className="count-line" aria-live="polite">{rows.length} of {movies.length} films</p>
    </>
  );
}
