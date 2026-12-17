"use client";

import { useRef } from "react";
import { Lock } from "lucide-react";
import { Result } from "./result";
import { SubmitButton } from "./submit-button";
import { useAnswer } from "./use-answer";

/**
 * A page address stays fixed when the title changes, so shared links keep
 * working. Changing it is a separate, explained step.
 */
export function ChangeAddress({ action, id, basePath, slug, suggestion }) {
  const dialogRef = useRef(null);
  const { answer, dismiss, form } = useAnswer(action);

  function open() {
    dismiss();
    dialogRef.current?.showModal();
  }

  return (
    <>
      <div className="locked"><Lock size={14} aria-hidden="true" /><code>{basePath}/{slug}</code></div>
      <p className="small muted">Stays the same when you edit the title, so shared links keep working.</p>
      <button type="button" className="btn btn-sm btn-ghost" onClick={open}>Change address…</button>
      <dialog ref={dialogRef} aria-labelledby={`addr-${id}`}>
        <form {...form}>
          <input type="hidden" name="id" value={id} />
          <h2 id={`addr-${id}`}>Change this page's address?</h2>
          <p>Links people have shared to {basePath}/{slug} will stop working.</p>
          <label className="field">
            <span className="label">New address</span>
            <input type="text" name="slug" defaultValue={suggestion} required />
            <span className="hint">Lowercase letters, numbers and dashes. Accents become plain letters.</span>
          </label>
          <Result answer={answer} />
          <div className="actions">
            <button type="button" className="btn" onClick={() => dialogRef.current?.close()} autoFocus>Cancel</button>
            <SubmitButton className="btn btn-danger-solid" busyLabel="Changing…">Change address</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}
