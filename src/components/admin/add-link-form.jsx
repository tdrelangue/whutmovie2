"use client";

import { startTransition, useActionState, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { SubmitButton } from "@/components/admin/kit/submit-button";
import { OTHER_SITE, SITE_NAME_MAX, siteNameFromUrl } from "@/lib/streaming-link";
import { STREAMING_PLATFORMS, STREAMING_REGIONS } from "@/lib/streaming-platforms";

// Other websites start as "International", since a free film on YouTube
// usually plays everywhere.
function LinkFields({ movieId }) {
  const [platform, setPlatform] = useState("");
  const [region, setRegion] = useState("FR");
  const [url, setUrl] = useState("");
  const isOther = platform === OTHER_SITE;

  function choosePlatform(e) {
    setPlatform(e.target.value);
    setRegion(e.target.value === OTHER_SITE ? "INTL" : "FR");
  }

  return (
    <>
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
    </>
  );
}

/**
 * Adds a watch link: a platform from the list, or any other website under its
 * own name. The answer shows right under the button; the fields empty only
 * once the link is saved.
 */
export function AddLinkForm({ action, movieId }) {
  const [result, send, isSaving] = useActionState(async (prev, formData) => {
    const lastId = prev?.linkId; // kept on a refusal, so the fields keep what was typed
    try {
      return { linkId: lastId, ...(await action(formData)) };
    } catch (error) {
      unstable_rethrow(error);
      return { linkId: lastId, error: "Couldn't reach the site, so the link may not be saved. Reload the page to check." };
    }
  }, null);

  // Not `action={send}`: React would empty the fields even when it's refused.
  function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) return;
    const formData = new FormData(event.currentTarget);
    startTransition(() => send(formData));
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={isSaving} style={{ marginTop: 10 }}>
      <fieldset key={result?.linkId ?? "new"} disabled={isSaving} className="plain-fieldset">
        <LinkFields movieId={movieId} />
      </fieldset>
      <SubmitButton className="btn btn-sm btn-primary" busyLabel="Adding…" isBusy={isSaving}>Add link</SubmitButton>
      <p role="status" className={`form-result${result?.error ? " error" : ""}`}>
        {!isSaving && (result?.error ?? (result?.added && `✓ ${result.added} link added.`))}
      </p>
    </form>
  );
}
