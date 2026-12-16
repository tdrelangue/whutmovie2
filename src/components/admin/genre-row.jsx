"use client";

import { SubmitButton } from "@/components/admin/kit/submit-button";
import { useRef, useState } from "react";
import Link from "next/link";
import { ConfirmForm } from "@/components/admin/kit/confirm-form";

const BIG_GENRE = 10;

function MergeButton({ genre, others, action }) {
  const ref = useRef(null);
  return (
    <>
      <button type="button" className="btn btn-sm btn-ghost" onClick={() => ref.current?.showModal()}>Merge…</button>
      <dialog ref={ref} aria-labelledby={`merge-${genre.id}`}>
        <form action={action}>
          <input type="hidden" name="id" value={genre.id} />
          <h2 id={`merge-${genre.id}`}>Merge “{genre.name}” into…</h2>
          <p>Its {genre.count} films get the other genre instead, then “{genre.name}” is removed. Nothing is lost.</p>
          <select name="into" aria-label="Merge into" required>{others.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
          <div className="actions">
            <button type="button" className="btn" onClick={() => ref.current?.close()} autoFocus>Cancel</button>
            <SubmitButton className="btn btn-primary" busyLabel="Merging…">Merge</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function GenreRow({ genre, others, actions }) {
  const [name, setName] = useState(genre.name);
  const isChanged = name.trim() && name.trim() !== genre.name;
  const body = genre.count ? `${genre.count} films lose this genre. Merging keeps them tagged instead.` : "No film uses it.";
  return (
    <tr>
      <td>
        <form action={actions.rename} style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <input type="hidden" name="id" value={genre.id} />
          <input type="text" name="name" value={name} onChange={(e) => setName(e.target.value)} aria-label={`Rename ${genre.name}`} style={{ maxWidth: 240 }} />
          <SubmitButton busyLabel="Renaming…" disabled={!isChanged}>Rename</SubmitButton>
        </form>
      </td>
      <td className="small"><Link href={`/movies?genre=${genre.slug}`}>{genre.count} film{genre.count === 1 ? "" : "s"}</Link></td>
      <td className="nowrap">
        <MergeButton genre={genre} others={others} action={actions.merge} />
        <ConfirmForm action={actions.remove} fields={{ id: genre.id }} trigger="Delete…" triggerClassName="btn btn-sm btn-ghost"
          title={`Delete “${genre.name}”?`} body={body} typeToConfirm={genre.count > BIG_GENRE ? "DELETE" : null} confirmLabel="Delete genre" />
      </td>
    </tr>
  );
}
