import { getPlatformById } from "@/lib/streaming-platforms";
import { justWatchSearchUrl, pickWatchLinks } from "@/lib/movie-links";
import { cn } from "@/lib/utils";

/**
 * Compact "where to watch" row for category cards. Never disappears: a film
 * without links says so and points to JustWatch.
 * @param {{ title: string, streamingLinks?: Array<{ id: string, platform: string, region: string, url: string }>, compact?: boolean, className?: string }} props
 */
export function WatchLinks({ title, streamingLinks, compact = false, className }) {
  const { links, isPrimaryRegion } = pickWatchLinks(streamingLinks);

  if (links.length === 0) {
    return (
      <p className={cn("text-muted-foreground", compact ? "text-xs" : "text-sm", className)}>
        Not on streaming in France right now ·{" "}
        <a
          href={justWatchSearchUrl(title)}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent-text underline underline-offset-2 hover:text-foreground"
        >
          check JustWatch<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </p>
    );
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-2", compact ? "text-xs" : "text-sm", className)}>
      <span className="text-muted-foreground">Watch on</span>
      {links.map((link) => {
        const label = getPlatformById(link.platform)?.label ?? link.platform;
        const region = isPrimaryRegion ? "" : ` (${link.region})`;
        return (
          <a
            key={link.id}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              "rounded-full border border-border bg-muted font-medium transition-colors hover:border-accent-text",
              compact ? "px-2 py-0.5" : "px-3 py-1"
            )}
          >
            {label}
            {region}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        );
      })}
    </div>
  );
}
