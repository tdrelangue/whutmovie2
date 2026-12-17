"use client";

import { useState } from "react";
import { EditForm, useMarkDirty } from "@/components/admin/kit/edit-form";
import { formatRuntime } from "@/lib/runtime";
import { posterAt } from "@/lib/poster";

function Field({ id, label, isRequired, hint, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {isRequired && <span className="req"> *</span>}
      </label>
      {children}
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

const TMDB_WAIT_MS = 15_000;

async function fetchTmdb({ tmdbId, title, year }) {
  const params = new URLSearchParams();
  if (tmdbId) params.set("tmdbId", tmdbId);
  else {
    params.set("title", title);
    if (year) params.set("year", year);
  }
  let res;
  try {
    res = await fetch(`/api/admin/tmdb-fetch?${params}`, { signal: AbortSignal.timeout(TMDB_WAIT_MS) });
  } catch {
    throw new Error("Couldn't reach the site. Check your connection and try again.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || "TMDB didn't answer. Try again in a moment.");
  return data;
}

function TmdbPreview({ preview, onApply, onDiscard }) {
  return (
    <div className="banner success" role="status">
      {preview.posterUrl && <img className="thumb" src={posterAt(preview.posterUrl, "w92")} alt="" width="34" height="51" />}
      <div style={{ flex: 1 }}>
        <strong>
          TMDB found {preview.tmdbTitle} · #{preview.tmdbId}
          {preview.runtime ? ` · ${formatRuntime(preview.runtime)}` : ""}
        </strong>
        <span className="small">{preview.description || "No synopsis."}</span>
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <button type="button" className="btn btn-sm btn-primary" onClick={onApply}>Use this</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onDiscard}>Not this one</button>
        </div>
      </div>
    </div>
  );
}

// The film's own fields. Lives inside EditForm so it can mark the form dirty
// when "Fetch from TMDB" fills values in.
function FilmFields({ movie, genres }) {
  const markDirty = useMarkDirty();
  const [title, setTitle] = useState(movie.title ?? "");
  const [year, setYear] = useState(movie.year ? String(movie.year) : "");
  const [tmdbId, setTmdbId] = useState(movie.tmdbId ? String(movie.tmdbId) : "");
  const [runtime, setRuntime] = useState(movie.runtime ? String(movie.runtime) : "");
  const [description, setDescription] = useState(movie.description ?? "");
  const [posterUrl, setPosterUrl] = useState(movie.posterUrl ?? "");
  const [take, setTake] = useState(movie.whutSummary ?? "");
  const [preview, setPreview] = useState(null);
  const [tmdbError, setTmdbError] = useState(null);
  const [isFetching, setIsFetching] = useState(false);
  const checked = new Set(movie.genreIds ?? []);

  async function handleFetch() {
    if (isFetching) return;
    if (!tmdbId && !title.trim()) {
      setTmdbError("Type the title first.");
      return;
    }
    setIsFetching(true);
    setTmdbError(null);
    try {
      setPreview(await fetchTmdb({ tmdbId, title, year }));
    } catch (e) {
      setTmdbError(e instanceof Error ? e.message : "TMDB didn't answer.");
    } finally {
      setIsFetching(false);
    }
  }

  function applyPreview() {
    if (preview.description) setDescription(preview.description);
    if (preview.posterUrl) setPosterUrl(preview.posterUrl);
    if (preview.tmdbId) setTmdbId(String(preview.tmdbId));
    if (preview.runtime) setRuntime(String(preview.runtime));
    if (!year && preview.year) setYear(String(preview.year));
    setPreview(null);
    markDirty();
  }

  return (
    <div className="stack">
      <input type="hidden" name="posterUrl" value={posterUrl} />
      <section className="panel" aria-labelledby="film-h">
        <div className="panel-head">
          <h2 id="film-h">The film</h2>
          <button type="button" className="btn btn-sm" style={{ minWidth: 132, justifyContent: "center" }} onClick={handleFetch} aria-disabled={isFetching || undefined}>
            {isFetching ? "Fetching…" : "Fetch from TMDB"}
          </button>
        </div>
        {tmdbError && <p className="small" role="alert" style={{ color: "var(--a-danger)", marginTop: 0 }}>{tmdbError}</p>}
        {preview && <TmdbPreview preview={preview} onApply={applyPreview} onDiscard={() => setPreview(null)} />}
        <div style={{ display: "grid", gridTemplateColumns: posterUrl ? "minmax(0,1fr) 96px" : "1fr", gap: 16 }}>
          <div>
            <Field id="title" label="Title" isRequired>
              <input id="title" name="title" type="text" required value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <div className="row">
              <Field id="year" label="Year">
                <input id="year" name="year" type="number" min="1888" max="2100" value={year} onChange={(e) => setYear(e.target.value)} />
              </Field>
              <Field id="runtime" label="Runtime (minutes)" hint={runtime ? `Shows as ${formatRuntime(Number(runtime))}` : "Filled by Fetch from TMDB"}>
                <input id="runtime" name="runtime" type="number" min="1" max="1000" value={runtime} onChange={(e) => setRuntime(e.target.value)} />
              </Field>
              <Field id="tmdbId" label="TMDB ID" hint="Used by the nightly sync">
                <input id="tmdbId" name="tmdbId" type="number" min="1" value={tmdbId} onChange={(e) => setTmdbId(e.target.value)} />
              </Field>
            </div>
          </div>
          {posterUrl && (
            <div>
              <img className="poster-lg" src={posterAt(posterUrl, "w185")} alt={`Poster of ${title}`} width="96" height="144" />
              <button type="button" className="btn btn-sm btn-ghost" style={{ marginTop: 6 }} onClick={() => { setPosterUrl(""); markDirty(); }}>
                Remove poster
              </button>
            </div>
          )}
        </div>
      </section>

      <section className="panel" aria-labelledby="words-h">
        <h2 id="words-h">Your words</h2>
        <Field id="whutSummary" label="My take" isRequired hint={`${take.length} characters · shown on category pages and the film page`}>
          <textarea id="whutSummary" name="whutSummary" rows={5} required value={take} onChange={(e) => setTake(e.target.value)} />
        </Field>
        <Field id="description" label="Official synopsis" hint="The boring one. Optional; Fetch from TMDB fills it.">
          <textarea id="description" name="description" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
      </section>

      <section className="panel" aria-labelledby="genres-h">
        <h2 id="genres-h">Genres</h2>
        <div className="chips" role="group" aria-labelledby="genres-h">
          {genres.map((g) => (
            <label key={g.id} className="chip">
              <input type="checkbox" name="genres" value={g.id} defaultChecked={checked.has(g.id)} />
              <span>{g.name}</span>
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}

/** Add or edit a film. `movie` is `{}` for a new one. */
export function MovieForm({ action, movie, genres, isNew }) {
  return (
    <EditForm action={action} isNew={isNew} saveLabel={isNew ? "Add movie" : "Save changes"}>
      {!isNew && <input type="hidden" name="id" value={movie.id} />}
      <FilmFields movie={movie} genres={genres} />
    </EditForm>
  );
}
