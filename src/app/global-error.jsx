"use client";

import "./globals.css";

// Only when the whole site shell breaks, header included. No site components
// here: one of them may be what broke.
export default function GlobalError({ reset }) {
  return (
    <html lang="en">
      <body>
        <title>WhutMovie</title>
        <main className="mx-auto max-w-xl px-4 py-24" role="alert">
          <h1 className="text-4xl font-extrabold tracking-tight">WhutMovie didn&apos;t load.</h1>
          <p className="mt-4 text-lg text-muted-foreground">That&apos;s on my side, not yours. Try again in a moment.</p>
          <button type="button" onClick={reset} className="mt-8 rounded-md bg-primary px-5 py-3 font-medium text-primary-foreground hover:brightness-125">
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
