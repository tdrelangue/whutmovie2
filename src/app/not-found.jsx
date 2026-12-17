import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Page not found - WhutMovie" };

export default function NotFound() {
  return (
    <section className="mx-auto max-w-xl py-16 sm:py-24">
      <p className="text-sm font-semibold uppercase tracking-wider text-accent-text">404</p>
      <h1 className="mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">There&apos;s no page here.</h1>
      <p className="mt-4 text-lg text-muted-foreground">
        The address may have a typo, or the page is gone. The films are still where you left them.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button asChild><Link href="/categories">Browse the categories</Link></Button>
        <Button asChild variant="outline"><Link href="/movies">Search a film</Link></Button>
      </div>
    </section>
  );
}
