"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bookmark, RotateCw } from "lucide-react";
import { useAccount } from "@/components/account/account-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Right side of the header: "Sign in", or the watchlist, plus an Admin tag for admins.
export function HeaderAccount() {
  const pathname = usePathname();
  const { status, viewer, savedIds, retry } = useAccount();

  if (status === "loading") return <div className="h-8 w-20" aria-hidden="true" />;

  if (status === "unknown") {
    return (
      <Button variant="outline" size="sm" onClick={retry} title="Couldn't check your account. Press to try again.">
        <RotateCw aria-hidden="true" /> Account<span className="sr-only">: couldn&apos;t be checked, try again</span>
      </Button>
    );
  }

  if (!viewer) {
    const isSignPage = pathname === "/signin" || pathname === "/signup";
    const href = isSignPage ? "/signin" : `/signin?next=${encodeURIComponent(pathname)}`;
    return (
      <Button asChild variant="outline" size="sm">
        <Link href={href}>Sign in</Link>
      </Button>
    );
  }

  const isHere = pathname === "/watchlist";
  return (
    <div className="flex items-center gap-2">
      {viewer.isAdmin && (
        <Link
          href="/admin"
          className="rounded-full border border-accent-text/50 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider text-accent-text outline-none transition-colors hover:border-accent-text hover:bg-primary hover:text-primary-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          Admin
        </Link>
      )}
      <Link
        href="/watchlist"
        aria-current={isHere ? "page" : undefined}
        aria-label={`Watchlist, ${savedIds.size} ${savedIds.size === 1 ? "film" : "films"}`}
        className={cn(
          "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
          isHere ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
        )}
      >
        <Bookmark className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">Watchlist</span>
        {savedIds.size > 0 && <span className="tabular-nums">{savedIds.size}</span>}
      </Link>
    </div>
  );
}
