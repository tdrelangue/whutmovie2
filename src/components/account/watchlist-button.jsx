"use client";

import { useRouter } from "next/navigation";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { useAccount } from "@/components/account/account-provider";
import { cn } from "@/lib/utils";

/**
 * Puts a film on the watchlist or takes it off. Signed out, it goes to the
 * sign-in page, which adds the film and comes back here.
 * @param {{ movieId: string, title: string, isIconOnly?: boolean, isIconOnlyOnPhone?: boolean, className?: string }} props
 */
export function WatchlistButton({ movieId, title, isIconOnly = false, isIconOnlyOnPhone = false, className }) {
  const router = useRouter();
  const { status, viewer, savedIds, setSaved, retry } = useAccount();
  const isSaved = savedIds.has(movieId);
  const Icon = isSaved ? BookmarkCheck : Bookmark;

  async function handleClick() {
    if (viewer) return setSaved(movieId, !isSaved);
    if (status === "unknown") {
      const account = await retry();
      if (account.status === "unknown") return undefined;
      if (account.viewer) return account.savedIds.has(movieId) ? undefined : setSaved(movieId, true);
    }
    const next = window.location.pathname + window.location.search;
    return router.push(`/signin?${new URLSearchParams({ next, add: movieId })}`);
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={status === "loading"}
      aria-pressed={isSaved}
      aria-label={`${isSaved ? "On your watchlist" : "Watchlist"}: ${title}`}
      title={isSaved ? "On your watchlist" : "Add to watchlist"}
      className={cn(
        "relative inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border text-sm font-medium outline-none transition after:absolute after:-inset-1 after:content-[''] active:scale-90 motion-reduce:active:scale-100 focus-visible:ring-2 focus-visible:ring-ring",
        isIconOnly ? "size-9" : "h-9 px-3.5",
        isIconOnlyOnPhone && "max-sm:size-9 max-sm:px-0",
        isSaved
          ? "border-primary bg-primary text-primary-foreground hover:brightness-125"
          : "border-border bg-card/90 text-foreground/85 hover:border-accent-text hover:text-foreground",
        className
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
      {!isIconOnly && <span className={cn(isIconOnlyOnPhone && "max-sm:hidden")}>{isSaved ? "On your watchlist" : "Watchlist"}</span>}
    </button>
  );
}
