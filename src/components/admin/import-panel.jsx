"use client";

import { useState } from "react";
import { applyImport, previewImport } from "@/app/admin/data/actions";
import { Result } from "@/components/admin/kit/result";
import { SubmitButton } from "@/components/admin/kit/submit-button";
import { useAnswer } from "@/components/admin/kit/use-answer";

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

/**
 * Choose a file, see what it changes, then apply it. What gets applied is the
 * file that was checked: choosing another one hides the old check.
 */
export function ImportPanel() {
  const [file, setFile] = useState(null);
  const checked = useAnswer((formData) => previewImport(null, formData));
  const applied = useAnswer((formData) => {
    formData.set("file", file);
    return applyImport(null, formData);
  });
  const isApplied = Boolean(applied.answer?.applied);

  function handleChoose(event) {
    setFile(event.target.files?.[0] ?? null);
    checked.dismiss();
    applied.dismiss();
  }

  return (
    <>
      <form {...checked.form} style={{ display: "grid", gap: 10 }}>
        <input type="file" name="file" accept=".json,application/json" aria-label="Backup file" required onChange={handleChoose} />
        <div className="submit-row">
          <SubmitButton className="btn" busyLabel="Reading…">Check what it changes</SubmitButton>
          <Result answer={checked.answer} />
        </div>
      </form>
      {checked.answer?.preview && !isApplied && (
        <div style={{ marginTop: 14 }}>
          <Preview result={checked.answer} />
          <p className="small muted">Want a way back? <a href="/api/admin/export">Download a backup of the site as it is now</a> before applying.</p>
          <form {...applied.form} className="submit-row" style={{ justifyContent: "flex-end" }}>
            <Result answer={applied.answer} />
            <SubmitButton className="btn btn-primary" busyLabel="Importing…">Apply these changes</SubmitButton>
          </form>
        </div>
      )}
      {isApplied && <div className="banner success" role="status" style={{ marginTop: 14 }}><span aria-hidden="true">✓</span><div><strong>“{file?.name}” is imported.</strong></div></div>}
      {!file && <p className="small muted" style={{ marginTop: 8 }}>You&apos;ll see what the file changes before anything is saved.</p>}
    </>
  );
}
