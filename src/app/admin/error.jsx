"use client";

import Link from "next/link";

// Shown in place of an admin page that broke; the menu stays.
export default function AdminError({ reset }) {
  return (
    <section className="panel" role="alert">
      <h1>This page broke.</h1>
      <p className="sub">If you were saving something, it may not be saved. Try again, then check it.</p>
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
        <button type="button" className="btn btn-primary" onClick={reset}>Try again</button>
        <Link className="btn" href="/admin">Back to the dashboard</Link>
      </div>
    </section>
  );
}
