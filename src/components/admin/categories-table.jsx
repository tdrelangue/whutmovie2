"use client";

import { useState } from "react";
import Link from "next/link";
import { posterAt } from "@/lib/poster";

function PosterStrip({ ranked }) {
  return (
    <div className="poster-strip">
      {[1, 2, 3].map((n) => {
        const p = ranked.find((x) => x.rank === n);
        return p?.posterUrl ? <img key={n} className="thumb" src={posterAt(p.posterUrl, "w92")} alt="" width="34" height="51" loading="lazy" /> : <span key={n} className="thumb" aria-hidden="true" />;
      })}
    </div>
  );
}

function CategoryRow({ c }) {
  const href = `/admin/categories/${c.id}`;
  const subtitle = c.isGroups ? `Picks are movie groups · ${c.ranked.map((p) => p.title).join(" · ")}` : c.ranked.map((p) => p.title).join(" · ");
  return (
    <tr>
      <td className="picks"><PosterStrip ranked={c.ranked} /></td>
      <td><Link className="title" href={href}>{c.title}</Link><div className="small muted">{subtitle || "No picks yet"}</div></td>
      <td>{c.ranked.length >= 3 ? <span className="pill ok">3 picks</span> : <span className="pill bad">{c.ranked.length} of 3</span>}</td>
      <td className="small">{c.mentions ? `${c.mentions} mention${c.mentions > 1 ? "s" : ""}` : "No mentions"}</td>
      <td className="small muted nowrap">{c.updated}</td>
      <td><Link className="btn btn-sm" href={href}>Edit</Link></td>
    </tr>
  );
}

export function CategoriesTable({ categories }) {
  const [query, setQuery] = useState("");
  const [onlyIncomplete, setOnlyIncomplete] = useState(false);
  const q = query.trim().toLowerCase();
  const incomplete = categories.filter((c) => c.ranked.length < 3).length;
  const rows = categories.filter((c) => (!onlyIncomplete || c.ranked.length < 3) && (!q || c.title.toLowerCase().includes(q)));
  return (
    <>
      <div className="toolbar">
        <div className="search"><input type="search" placeholder="Search categories…" aria-label="Search categories" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
        <button type="button" className="filter" aria-pressed={onlyIncomplete} onClick={() => setOnlyIncomplete((v) => !v)}>Missing picks<span className="n">{incomplete}</span></button>
      </div>
      <div className="table-wrap">
        <table className="list">
          <thead><tr><th scope="col">Picks</th><th scope="col">Category</th><th scope="col">Status</th><th scope="col">Honorable</th><th scope="col">Edited</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{rows.map((c) => <CategoryRow key={c.id} c={c} />)}</tbody>
        </table>
        {rows.length === 0 && <p className="empty-note">No category matches.</p>}
      </div>
      <p className="count-line" aria-live="polite">{rows.length} of {categories.length} categories</p>
    </>
  );
}
