import Image from "next/image";
import Link from "next/link";
import { Film } from "lucide-react";
import { WatchlistButton } from "@/components/account/watchlist-button";
import { WatchLinks } from "@/components/watch-links";
import { formatRuntime } from "@/lib/runtime";
import { movieHref } from "@/lib/movie-links";
import { cn } from "@/lib/utils";

/**
 * Poster thumbnail. Decorative: the title link next to it carries the name.
 * @param {{ movie: { title: string, posterUrl?: string | null }, href: string, sizes: string, className?: string }} props
 */
export function PosterThumb({ movie, href, sizes, className }) {
  return (
    <Link
      href={href}
      tabIndex={-1}
      aria-hidden="true"
      className={cn("relative block aspect-[2/3] overflow-hidden rounded-md bg-muted", className)}
    >
      {movie.posterUrl ? (
        <Image src={movie.posterUrl} alt="" fill sizes={sizes} className="object-cover" />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center text-muted-foreground"><Film className="size-8" aria-hidden="true" /></span>
      )}
    </Link>
  );
}

/**
 * Year and runtime, e.g. "2004 · 1h 48".
 * @param {{ year?: number | null, runtime?: number | null }} movie
 * @returns {string}
 */
export function movieFacts(movie) {
  return [movie.year, formatRuntime(movie.runtime)].filter(Boolean).join(" · ");
}

/**
 * One of the three ranked picks on a category page. Small poster beside the
 * text at every width; #1 gets a bigger poster and a Bordeaux edge.
 * @param {{ movie: object, rank: number, angleLabel?: string | null, fromUrl?: string }} props
 */
export function CategoryPick({ movie, rank, angleLabel, fromUrl }) {
  const href = movieHref(movie.slug, fromUrl);
  const isFirst = rank === 1;
  const facts = movieFacts(movie);

  return (
    <li
      className={cn(
        "rounded-xl border bg-card p-4 sm:grid sm:grid-rows-[auto_auto_auto_1fr] sm:gap-x-6 sm:p-5",
        isFirst
          ? "border-primary/70 shadow-[inset_4px_0_0_var(--primary)] sm:grid-cols-[190px_1fr]"
          : "border-border sm:grid-cols-[150px_1fr]"
      )}
    >
      <PosterThumb
        movie={movie}
        href={href}
        sizes={isFirst ? "(max-width: 640px) 112px, 190px" : "(max-width: 640px) 96px, 150px"}
        className={cn(
          "float-left mb-2 mr-4 sm:float-none sm:row-span-4 sm:m-0 sm:w-auto",
          isFirst ? "w-28" : "w-24"
        )}
      />

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span
          className={cn(
            "inline-grid place-items-center rounded-lg font-extrabold",
            isFirst
              ? "h-10 min-w-10 bg-primary px-2 text-lg text-primary-foreground sm:h-12 sm:min-w-12 sm:text-xl"
              : "h-9 min-w-9 bg-muted px-2 text-base"
          )}
        >
          <span className="sr-only">Rank </span>#{rank}
        </span>
        {angleLabel && (
          <span className="order-last w-full text-xs font-semibold uppercase tracking-wider text-accent-text sm:order-none sm:w-auto sm:text-sm">
            {angleLabel}
          </span>
        )}
        <WatchlistButton movieId={movie.id} title={movie.title} isIconOnlyOnPhone className="ml-auto sm:order-last" />
      </div>

      <h3 className={cn("mt-2 font-bold leading-tight tracking-tight", isFirst ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl")}>
        <Link href={href} className="hover:underline hover:decoration-accent-text hover:underline-offset-4">
          {movie.title}
        </Link>
        {facts && <span className="ml-2 text-sm font-normal text-muted-foreground sm:text-base">{facts}</span>}
      </h3>

      <p className="mt-2 max-w-prose text-foreground/85">
        <span className="mb-0.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">My take</span>
        {movie.whutSummary}
      </p>

      <WatchLinks title={movie.title} streamingLinks={movie.streamingLinks} className="clear-both pt-3 sm:self-end sm:pt-4" />
    </li>
  );
}

/**
 * An honorable mention: visible, smaller and lighter than the picks.
 * @param {{ movie: object, angleLabel?: string | null, fromUrl?: string }} props
 */
export function HonorableMention({ movie, angleLabel, fromUrl }) {
  const href = movieHref(movie.slug, fromUrl);
  const facts = movieFacts(movie);

  return (
    <li className="grid grid-cols-[64px_1fr] items-start gap-x-4 rounded-xl border border-border bg-card/60 p-3.5 sm:grid-cols-[72px_1fr]">
      <PosterThumb movie={movie} href={href} sizes="72px" className="row-span-4" />
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold leading-snug">
          <Link href={href} className="hover:underline hover:underline-offset-4">
            {movie.title}
          </Link>
          {facts && <span className="ml-2 text-xs font-normal text-muted-foreground">{facts}</span>}
        </h3>
        <WatchlistButton movieId={movie.id} title={movie.title} isIconOnly />
      </div>
      {angleLabel && (
        <p className="text-xs font-semibold uppercase tracking-wider text-accent-text">{angleLabel}</p>
      )}
      <p className="mt-1 text-sm text-foreground/85">{movie.whutSummary}</p>
      <WatchLinks title={movie.title} streamingLinks={movie.streamingLinks} compact className="mt-2" />
    </li>
  );
}
