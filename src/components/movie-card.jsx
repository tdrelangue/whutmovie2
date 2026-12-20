"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { PosterTint } from "@/components/poster-tint";
import { Film } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { WatchlistButton } from "@/components/account/watchlist-button";
import { SpoilerSummary } from "@/components/spoiler-summary";
import { Badge } from "@/components/ui/badge";

/**
 * MovieCard component - displays a movie in card format
 * @param {Object} props
 * @param {Object} props.movie - Movie object
 * @param {number} [props.rank] - Optional rank badge (1, 2, or 3)
 * @param {string} [props.angleLabel] - Optional angle label per category assignment
 * @param {boolean} [props.showOfficialSynopsis] - Whether to show official synopsis under details
 * @param {boolean} [props.showGenres] - Whether to show genre badges (default: true)
 * @param {string} [props.fromUrl] - Optional URL for context-aware back navigation
 * @param {string} [props.variant] - "default" | "secondary" (for honorable mentions)
 */
export function MovieCard({
  movie,
  rank,
  angleLabel,
  showOfficialSynopsis = false,
  showGenres = true,
  spoilerHidden = false,
  fromUrl,
  variant = "default",
}) {
  const [revealed, setRevealed] = useState(!spoilerHidden);

  const movieUrl = fromUrl
    ? `/movies/${movie.slug}?from=${encodeURIComponent(fromUrl)}`
    : `/movies/${movie.slug}`;

  const isSecondary = variant === "secondary";

  return (
    <div className="poster-card h-full">
    <Card
      className={`relative isolate overflow-hidden flex flex-col h-full pt-0 ${
        isSecondary
          ? "opacity-90"
          : ""
      }`}
    >
      <PosterTint urls={[movie.posterUrl]} />
      {/* Rank Badge */}
      {rank && (
        <div className="absolute top-2 right-2 z-10">
          <div className="bg-primary text-primary-foreground w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm shadow-lg">
            #{rank}
          </div>
        </div>
      )}

      <WatchlistButton movieId={movie.id} title={movie.title} isIconOnly className="absolute top-2 left-2 z-10 shadow-lg" />

      {/* Poster */}
      <Link href={movieUrl} className="block relative aspect-[2/3] bg-muted shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
        {movie.posterUrl ? (
          <Image
            src={movie.posterUrl}
            alt={`${movie.title} poster`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
            className="object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
            <Film className="size-12" aria-hidden="true" />
          </div>
        )}
      </Link>

      <CardHeader className="pb-2">
        <CardTitle as="h3" className="line-clamp-1 text-base leading-tight">
          <Link
            href={movieUrl}
            className="hover:underline hover:decoration-primary hover:decoration-2 hover:underline-offset-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
          >
            {movie.title}
          </Link>
        </CardTitle>
        <CardDescription className="flex items-center gap-2 flex-wrap">
          {movie.year && <span>{movie.year}</span>}
          {angleLabel && (
            <Badge variant="secondary" className="text-xs">
              {angleLabel}
            </Badge>
          )}
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-0 flex-1 flex flex-col justify-between">
        <SpoilerSummary text={movie.whutSummary} hidden={spoilerHidden} onReveal={() => setRevealed(true)} />

        {/* Official synopsis — hidden until revealed when spoilerHidden */}
        {revealed && showOfficialSynopsis && movie.description && (
          <details className="mb-3">
            <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground transition-colors">
              Official synopsis
            </summary>
            <p className="text-xs text-muted-foreground mt-2 pl-2 border-l border-border">
              {movie.description}
            </p>
          </details>
        )}

        {/* Genre badges always visible */}
        {showGenres && movie.genres && movie.genres.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-auto">
            {movie.genres.map((genre) => (
              <Badge key={genre.id} variant="outline" className="text-xs">
                {genre.name}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
    </div>
  );
}
