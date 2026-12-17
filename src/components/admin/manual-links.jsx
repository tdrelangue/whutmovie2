"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { SubmitButton } from "@/components/admin/kit/submit-button";
import { ask } from "@/components/admin/kit/use-answer";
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

function toFormData(fields) {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => data.set(name, value));
  return data;
}

function ignoreHeldKey(event) {
  if (event.repeat) event.preventDefault();
}

function LinkRow({ link, onRemove, isNew, isRestored }) {
  return (
    <li className={isNew ? "arrived" : undefined}>
      <a className="small" href={link.url} target="_blank" rel="noopener noreferrer">{link.label} · {link.region}</a>
      <button type="button" className="btn btn-sm btn-ghost" autoFocus={isRestored} onKeyDown={ignoreHeldKey} onClick={() => onRemove(link)}>Remove<span className="sr-only"> {link.label} · {link.region}</span></button>
    </li>
  );
}

// Takes a removed link's place. Undo is on the left, not where Remove was, so
// a double click can't bring the link straight back.
function RemovedRow({ link, onUndo }) {
  return (
    <li className="removed">
      <span className="small" role="status"><s>{link.label} · {link.region}</s><span className="sr-only"> removed</span></span>
      <button type="button" className="btn btn-sm" autoFocus onKeyDown={ignoreHeldKey} onClick={() => onUndo(link)}>Undo<span className="sr-only"> removing {link.label}</span></button>
    </li>
  );
}

// Holds the new link's place while it saves; the real row then uncovers here.
function GhostRow() {
  return <li className="ghost" aria-hidden="true"><span className="bone" /><span className="bone short" /></li>;
}

// Removing is one click: the row goes at once and can be undone until the page
// is left. A refusal brings it back.
function useRemovals({ addAction, removeAction, movieId }) {
  const [removed, setRemoved] = useState([]); // { link, index }
  const [problem, setProblem] = useState("");
  const [restoredUrl, setRestoredUrl] = useState(null); // takes the focus back from Undo

  function forget(link) {
    setRemoved((all) => all.filter((r) => r.link.id !== link.id));
  }

  async function remove(link, index) {
    setProblem("");
    setRemoved((all) => [...all, { link, index }]);
    const answer = await ask(removeAction, toFormData({ id: link.id }), "Couldn't reach the site, so the link may still be there. Reload the page to check.");
    if (!answer.error) return;
    forget(link);
    setProblem(answer.error);
  }

  async function undo(link) {
    setProblem("");
    setRestoredUrl(link.url);
    const again = toFormData({ movieId, platform: OTHER_SITE, siteName: link.label, region: link.region, url: link.url });
    const answer = await ask(addAction, again, "Couldn't reach the site, so the link isn't back yet. Try again.");
    if (answer.error && !answer.isDuplicate) setProblem(answer.error);
    else forget(link);
  }

  return { removed, problem, restoredUrl, remove, undo };
}

/**
 * The links added by hand, newest first, under the form that adds them: a
 * platform from the list, or any other website under its own name. The fields
 * empty only once the link is saved. Success shows in the button and the list;
 * only refusals are spelled out (screen readers hear both).
 * `links`: `{ id, label, region, url }`, newest first.
 */
export function ManualLinks({ addAction, removeAction, movieId, links }) {
  const { removed, problem, restoredUrl, remove, undo } = useRemovals({ addAction, removeAction, movieId });
  const isLocked = useRef(false); // `isSaving` comes a moment too late for a double press
  const [result, send, isSaving] = useActionState(async (prev, formData) => {
    const answer = await ask(addAction, formData, "Couldn't reach the site, so the link may not be saved. Reload the page to check.");
    isLocked.current = false;
    return { linkId: prev?.linkId, ...answer }; // the last id stays on a refusal, so the fields keep what was typed
  }, null);

  // A refusal such as "already has that link" may be wrong once a link is removed.
  const [outdated, setOutdated] = useState(null);
  const refusal = result !== outdated ? result?.error : undefined;

  function handleRemove(link, index) {
    setOutdated(result);
    remove(link, index);
  }

  // Not `action={send}`: React would empty the fields even when it's refused.
  function handleSubmit(event) {
    event.preventDefault();
    if (isLocked.current) return;
    isLocked.current = true;
    const formData = new FormData(event.currentTarget);
    startTransition(() => send(formData));
  }

  const rows = links.filter((l) => !removed.some((r) => r.link.id === l.id)).map((link) => ({ link }));
  removed.toSorted((a, b) => a.index - b.index).forEach((r) => rows.splice(r.index, 0, { link: r.link, isRemoved: true }));

  return (
    <>
      <details className="grow-form">
        <summary className="btn btn-sm">+ Add a link</summary>
        <form onSubmit={handleSubmit} aria-busy={isSaving}>
          <fieldset key={result?.linkId ?? "new"} className="plain-fieldset">
            <LinkFields movieId={movieId} />
          </fieldset>
          <div className="submit-row">
            <SubmitButton className="btn btn-sm btn-primary" busyLabel="Adding…" doneLabel="Added" isBusy={isSaving} isDone={Boolean(result?.added)}>Add link</SubmitButton>
            <p role="status" className={refusal ? "form-result error" : "sr-only"}>
              {!isSaving && (refusal ?? (result?.added && `${result.added} link added.`))}
            </p>
          </div>
        </form>
      </details>
      <ul className="todo">
        {isSaving && <GhostRow />}
        {rows.map(({ link, isRemoved }, index) => isRemoved
          ? <RemovedRow key={`removed-${link.id}`} link={link} onUndo={undo} />
          : <LinkRow key={link.id} link={link} onRemove={(l) => handleRemove(l, index)} isRestored={link.url === restoredUrl} isNew={!isSaving && Boolean(result?.added) && link.id === result.linkId} />)}
        {rows.length === 0 && !isSaving && <li className="small muted">None</li>}
      </ul>
      {problem && <p role="alert" className="form-result error">{problem}</p>}
    </>
  );
}
