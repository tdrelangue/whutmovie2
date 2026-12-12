"use client";

import { useActionState, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { applyImport, previewImport } from "@/app/admin/data/actions";

function Submit({ label, busy, className = "btn btn-primary" }) {
  const { pending } = useFormStatus();
  return <button type="submit" className={className} disabled={pending}>{pending ? busy : label}</button>;
}

function Row({ label, items, tone }) {
  const n = Array.isArray(items) ? items.length : items;
  const names = Array.isArray(items) ? items.slice(0, 8).join(" · ") + (items.length > 8 ? " …" : "") : "";
  return (
    <tr>
      <td><span className={`pill ${n ? tone : "plain"}`}>{label}</span></td>
      <td style={{ fontWeight: 700 }}>{n}</td>
      <td className="small muted">{names}</td>
    </tr>
  );
}

function Preview({ result }) {
  const p = result.preview;
  return (
    <>
      <div className="banner warn" role="status">
        <span aria-hidden="true">ℹ</span>
        <div><strong>Nothing has changed yet. This is what “{result.fileName}” would do.</strong>
          <span>{result.skipped ? `${result.skipped} broken entries in the file will be skipped.` : "Every entry in the file is readable."}</span></div>
      </div>
      <table className="list"><tbody>
        <Row label="New films" items={p.newMovies} tone="ok" />
        <Row label="Films updated" items={p.updatedMovies} tone="ok" />
        <Row label="New categories" items={p.newCategories} tone="ok" />
        <Row label="Categories whose picks change" items={p.changedPicks} tone="warn" />
        <Row label="Films on the site but not in the file (kept)" items={p.keptMovies} tone="plain" />
      </tbody></table>
    </>
  );
}

/** Choose a file, see what it changes, then apply it. */
export function ImportPanel() {
  const [preview, previewAction] = useActionState(previewImport, null);
  const [applied, applyAction] = useActionState(applyImport, null);
  const [fileChosen, setFileChosen] = useState(false);
  const fileRef = useRef(null);
  const hasPreview = Boolean(preview?.preview) && !applied?.applied;

  return (
    <>
      {applied?.applied && <div className="banner success" role="status"><span aria-hidden="true">✓</span><div><strong>Imported.</strong></div></div>}
      {(preview?.error || applied?.error) && <div className="banner error" role="alert"><span aria-hidden="true">⚠</span><div><strong>{applied?.error || preview?.error}</strong></div></div>}
      <form action={previewAction} style={{ display: "grid", gap: 10 }}>
        <input ref={fileRef} type="file" name="file" accept=".json,application/json" aria-label="Backup file" required onChange={() => setFileChosen(true)} />
        <div><Submit label="Check what it changes" busy="Reading…" className="btn" /></div>
      </form>
      {hasPreview && (
        <div style={{ marginTop: 14 }}>
          <Preview result={preview} />
          <p className="small muted">Want a way back? <a href="/api/admin/export">Download a backup of the site as it is now</a> before applying.</p>
          <form action={(fd) => { fd.set("file", fileRef.current?.files?.[0]); return applyAction(fd); }} style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <Submit label="Apply these changes" busy="Importing…" />
          </form>
        </div>
      )}
      {!fileChosen && !preview && <p className="small muted" style={{ marginTop: 8 }}>You'll see what the file changes before anything is saved.</p>}
    </>
  );
}
