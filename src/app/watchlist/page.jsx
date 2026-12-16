import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountPanel } from "@/components/account/account-panel";
import { HonorableMention } from "@/components/category-pick";
import { Button } from "@/components/ui/button";
import { getViewer } from "@/lib/members";
import { watchlistMovies } from "@/lib/watchlist";

export const metadata = { title: "Your watchlist - WhutMovie", robots: { index: false } };

function EmptyWatchlist() {
  return (
    <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
      <p className="text-lg font-semibold">Nothing here yet.</p>
      <p className="mx-auto mt-2 max-w-prose text-muted-foreground">
        Hit the bookmark on any film and it lands here.
      </p>
      <Button asChild className="mt-6"><Link href="/categories">Find something to watch</Link></Button>
    </div>
  );
}

export default async function WatchlistPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/signin?next=/watchlist");
  const movies = await watchlistMovies(viewer);

  return (
    <article className="mx-auto max-w-5xl">
      <header className="mb-8">
        <h1 className="text-4xl font-extrabold tracking-tight">Your watchlist</h1>
        <p className="mt-2 text-muted-foreground">Films you swore you&apos;d watch. Last added first.</p>
      </header>

      {movies.length === 0 ? (
        <EmptyWatchlist />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {movies.map((movie) => <HonorableMention key={movie.id} movie={movie} fromUrl="/watchlist" />)}
        </ul>
      )}

      <AccountPanel username={viewer.username} isAdmin={viewer.isAdmin} />
    </article>
  );
}
