"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ConfirmForm } from "@/components/admin/kit/confirm-form";
import { Result } from "@/components/admin/kit/result";
import { SubmitButton } from "@/components/admin/kit/submit-button";
import { useAnswer } from "@/components/admin/kit/use-answer";

const BIG_GENRE = 10;

/** Adds a genre. The field empties only once it's saved. */
export function GenreAdd({ action }) {
  const formRef = useRef(null);
  const { answer, form } = useAnswer(action, { onAnswer: (a) => !a.error && formRef.current?.reset() });
  return (
    <form ref={formRef} {...form} className="toolbar">
      <input type="text" name="name" placeholder="New genre name" aria-label="New genre name" required maxLength={60} style={{ maxWidth: 260 }} />
      <SubmitButton className="btn btn-primary btn-sm" busyLabel="Adding…" doneLabel="Added" isDone={Boolean(answer?.ok)}>Add genre</SubmitButton>
      <Result answer={answer} />
    </form>
  );
}

function MergeButton({ genre, others, action }) {
  const ref = useRef(null);
  const { answer, dismiss, form } = useAnswer(action);

  function open() {
    dismiss();
    ref.current?.showModal();
  }

  return (
    <>
      <button type="button" className="btn btn-sm btn-ghost" onClick={open}>Merge…<span className="sr-only"> {genre.name}</span></button>
      <dialog ref={ref} aria-labelledby={`merge-${genre.id}`}>
        <form {...form}>
          <input type="hidden" name="id" value={genre.id} />
          <h2 id={`merge-${genre.id}`}>Merge “{genre.name}” into…</h2>
          <p>Its {genre.count} films get the other genre instead, then “{genre.name}” is removed. Nothing is lost.</p>
          <select name="into" aria-label="Merge into" required>{others.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
          <Result answer={answer} />
          <div className="actions">
            <button type="button" className="btn" onClick={() => ref.current?.close()} autoFocus>Cancel</button>
            <SubmitButton className="btn btn-primary" busyLabel="Merging…">Merge</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}

function RenameForm({ genre, action }) {
  const [name, setName] = useState(genre.name);
  const { answer, dismiss, form } = useAnswer(action);
  const isChanged = name.trim() && name.trim() !== genre.name;

  function handleChange(event) {
    setName(event.target.value);
    dismiss();
  }

  return (
    <form {...form} style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
      <input type="hidden" name="id" value={genre.id} />
      <input type="text" name="name" value={name} onChange={handleChange} aria-label={`Rename ${genre.name}`} maxLength={60} style={{ flex: "1 1 120px", maxWidth: 240 }} />
      <SubmitButton busyLabel="Renaming…" doneLabel="Renamed" isDone={Boolean(answer?.ok)} disabled={!isChanged}>Rename</SubmitButton>
      <Result answer={answer?.error ? answer : null} />
    </form>
  );
}

export function GenreRow({ genre, others, actions }) {
  const body = genre.count ? `${genre.count} films lose this genre. Merging keeps them tagged instead.` : "No film uses it.";
  return (
    <tr>
      <td><RenameForm genre={genre} action={actions.rename} /></td>
      <td className="small"><Link href={`/movies?genre=${genre.slug}`}>{genre.count} film{genre.count === 1 ? "" : "s"}</Link></td>
      <td className="nowrap">
        <MergeButton genre={genre} others={others} action={actions.merge} />
        <ConfirmForm action={actions.remove} fields={{ id: genre.id }} trigger={<>Delete…<span className="sr-only"> {genre.name}</span></>} triggerClassName="btn btn-sm btn-ghost"
          title={`Delete “${genre.name}”?`} body={body} typeToConfirm={genre.count > BIG_GENRE ? "DELETE" : null} confirmLabel="Delete genre" />
      </td>
    </tr>
  );
}
