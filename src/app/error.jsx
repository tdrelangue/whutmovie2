"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function PageError({ reset }) {
  return (
    <section className="mx-auto max-w-xl py-16 sm:py-24" role="alert">
      <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">This page didn&apos;t load.</h1>
      <p className="mt-4 text-lg text-muted-foreground">
        That&apos;s on my side, not yours. Try again; if it keeps failing, come back in a few minutes.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="outline"><Link href="/">Back to the homepage</Link></Button>
      </div>
    </section>
  );
}
