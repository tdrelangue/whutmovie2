"use client";

import { useState } from "react";
import { OTHER_SITE, SITE_NAME_MAX, siteNameFromUrl } from "@/lib/streaming-link";
import { STREAMING_PLATFORMS, STREAMING_REGIONS } from "@/lib/streaming-platforms";

/**
 * Adds a watch link: a platform from the list, or any other website under
 * its own name. Other websites start as "International", since a free film
 * on YouTube usually plays everywhere.
 */
export function AddLinkForm({ action, movieId }) {
  const [platform, setPlatform] = useState("");
  const [region, setRegion] = useState("FR");
  const [url, setUrl] = useState("");
  const isOther = platform === OTHER_SITE;

  function choosePlatform(e) {
    setPlatform(e.target.value);
    setRegion(e.target.value === OTHER_SITE ? "INTL" : "FR");
  }

  return (
    <form action={action} style={{ display: "grid", gap: 8, marginTop: 10 }}>
      <input type="hidden" name="movieId" value={movieId} />
      <select name="platform" aria-label="Platform" required value={platform} onChange={choosePlatform}>
        <option value="">Choose where…</option>
        <option value={OTHER_SITE}>Another website (YouTube…)</option>
        {STREAMING_PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
      </select>
      <input type="url" name="url" aria-label="Link (https://)" placeholder="https://…" required pattern="https://.*" value={url} onChange={(e) => setUrl(e.target.value)} />
      {isOther && (
        <input type="text" name="siteName" aria-label="Website name shown to visitors" maxLength={SITE_NAME_MAX} placeholder={siteNameFromUrl(url) || "Website name"} />
      )}
      <select name="region" aria-label="Region" required value={region} onChange={(e) => setRegion(e.target.value)}>
        {STREAMING_REGIONS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
      </select>
      {isOther && <p className="small muted" style={{ margin: 0 }}>Leave the name empty to use the one from the address. Only link to copies that are there legally.</p>}
      <button type="submit" className="btn btn-sm btn-primary">Add link</button>
    </form>
  );
}
