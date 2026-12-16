"use client";

import { useRef } from "react";
import { SubmitButton } from "./submit-button";

/**
 * A page address stays fixed when the title changes, so shared links keep
 * working. Changing it is a separate, explained step.
 */
export function ChangeAddress({ action, id, basePath, slug, suggestion }) {
  const dialogRef = useRef(null);
  return (
    <>
      <div className="locked"><span aria-hidden="true">🔒</span><code>{basePath}/{slug}</code></div>
      <p className="small muted">Stays the same when you edit the title, so shared links keep working.</p>
      <button type="button" className="btn btn-sm btn-ghost" onClick={() => dialogRef.current?.showModal()}>Change address…</button>
      <dialog ref={dialogRef} aria-labelledby={`addr-${id}`}>
        <form action={action}>
          <input type="hidden" name="id" value={id} />
          <h2 id={`addr-${id}`}>Change this page's address?</h2>
          <p>Links people have shared to {basePath}/{slug} will stop working.</p>
          <label className="field">
            <span className="label">New address</span>
            <input type="text" name="slug" defaultValue={suggestion} required />
            <span className="hint">Lowercase letters, numbers and dashes. Accents become plain letters.</span>
          </label>
          <div className="actions">
            <button type="button" className="btn" onClick={() => dialogRef.current?.close()} autoFocus>Cancel</button>
            <SubmitButton className="btn btn-danger-solid" busyLabel="Changing…">Change address</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}
