"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export function TmdbFetchPanel({
  movieTitle,
  movieYear,
  initialTmdbId,
  initialDescription,
  initialPosterUrl,
  initialRuntime,
}) {
  const [description, setDescription] = useState(initialDescription || "");
  const [posterUrl, setPosterUrl] = useState(initialPosterUrl || "");
  const [tmdbId, setTmdbId] = useState(initialTmdbId || "");
  const [runtime, setRuntime] = useState(initialRuntime || "");
  const [preview, setPreview] = useState(null); // { tmdbId, posterUrl, description, tmdbTitle }
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function fetchFromTmdb() {
    setLoading(true);
    setError(null);
    setPreview(null);

    const params = new URLSearchParams();
    if (tmdbId) {
      params.set("tmdbId", tmdbId);
    } else {
      params.set("title", movieTitle);
      if (movieYear) params.set("year", movieYear);
    }

    try {
      const res = await fetch(`/api/admin/tmdb-fetch?${params}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Fetch failed");
        return;
      }
      setPreview(data);
    } catch {
      setError("Network error — check your connection");
    } finally {
      setLoading(false);
    }
  }

  function applyPreview() {
    if (!preview) return;
    if (preview.description) setDescription(preview.description);
    if (preview.posterUrl) setPosterUrl(preview.posterUrl);
    if (preview.tmdbId) setTmdbId(String(preview.tmdbId));
    if (preview.runtime) setRuntime(String(preview.runtime));
    setPreview(null);
  }

  function discardPreview() {
    setPreview(null);
    setError(null);
  }

  return (
    <>
      {/* Hidden input so the form picks up posterUrl */}
      <input type="hidden" name="posterUrl" value={posterUrl} />

      {/* TMDB ID — visible so it can be set manually */}
      <div className="space-y-2">
        <label htmlFor="tmdbId" className="block text-sm font-medium">
          TMDB ID{" "}
          <span className="text-muted-foreground font-normal">(for streaming sync)</span>
        </label>
        <input
          id="tmdbId"
          name="tmdbId"
          type="number"
          value={tmdbId}
          onChange={(e) => setTmdbId(e.target.value)}
          placeholder="e.g. 496243"
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </div>

      {/* Runtime — filled by "Fetch from TMDB", can be typed by hand */}
      <div className="space-y-2">
        <label htmlFor="runtime" className="block text-sm font-medium">
          Runtime{" "}
          <span className="text-muted-foreground font-normal">(minutes)</span>
        </label>
        <input
          id="runtime"
          name="runtime"
          type="number"
          min="1"
          max="1000"
          value={runtime}
          onChange={(e) => setRuntime(e.target.value)}
          placeholder="e.g. 108"
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
      </div>

      {/* Official Synopsis field */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label htmlFor="description" className="block text-sm font-medium">
            Official Synopsis (optional)
          </label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={fetchFromTmdb}
            disabled={loading}
          >
            {loading ? "Fetching…" : "Fetch from TMDB"}
          </Button>
        </div>

        <Textarea
          id="description"
          name="description"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="The boring IMDb-style description (optional)"
        />

        {error && (
          <p className="text-sm text-destructive">{error}</p>
        )}
      </div>

      {/* Preview panel */}
      {preview && (
        <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-3">
          <p className="text-sm font-medium">
            TMDB found: <span className="text-foreground">{preview.tmdbTitle}</span>
            <span className="text-muted-foreground ml-2">#{preview.tmdbId}</span>
            {preview.runtime && (
              <span className="text-muted-foreground ml-2">· {preview.runtime} min</span>
            )}
          </p>

          <div className="flex gap-4 flex-wrap">
            {preview.posterUrl && (
              <div className="relative w-20 shrink-0 aspect-[2/3] rounded overflow-hidden bg-muted">
                <Image
                  src={preview.posterUrl}
                  alt="TMDB poster preview"
                  fill
                  className="object-cover"
                  sizes="80px"
                />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-sm text-muted-foreground leading-relaxed">
                {preview.description || <em>No synopsis available</em>}
              </p>
            </div>
          </div>

          <div className="flex gap-2 pt-1">
            <Button type="button" size="sm" onClick={applyPreview}>
              Apply to form
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={discardPreview}>
              Discard
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Nothing is saved until you click Save Changes below.
          </p>
        </div>
      )}

      {/* Poster preview (if one is set in the form) */}
      {posterUrl && (
        <div className="flex items-center gap-3">
          <div className="relative w-12 shrink-0 aspect-[2/3] rounded overflow-hidden bg-muted">
            <Image
              src={posterUrl}
              alt="Current poster"
              fill
              className="object-cover"
              sizes="48px"
            />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-muted-foreground truncate">{posterUrl}</p>
            <button
              type="button"
              onClick={() => setPosterUrl("")}
              className="text-xs text-destructive hover:underline mt-0.5"
            >
              Clear poster
            </button>
          </div>
        </div>
      )}
    </>
  );
}
