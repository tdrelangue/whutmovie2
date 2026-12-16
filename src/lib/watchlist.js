import "server-only";
import { prisma } from "./prisma";

// A watchlist belongs to a visitor or to an admin (see WatchlistItem).
const ownerOf = (viewer) => (viewer.isAdmin ? { adminId: viewer.id } : { memberId: viewer.id });

/** Ids of the films on someone's watchlist. */
export async function watchlistIds(viewer) {
  const items = await prisma.watchlistItem.findMany({ where: ownerOf(viewer), select: { movieId: true } });
  return items.map((item) => item.movieId);
}

/** The films on someone's watchlist, last added first. */
export async function watchlistMovies(viewer) {
  const items = await prisma.watchlistItem.findMany({
    where: ownerOf(viewer),
    orderBy: { createdAt: "desc" },
    include: { movie: { include: { streamingLinks: true } } },
  });
  return items.map((item) => item.movie);
}

/**
 * Adds a film; adding it twice changes nothing.
 * @returns {Promise<boolean>} false when the film doesn't exist
 */
export async function addToWatchlist(viewer, movieId) {
  const movie = await prisma.movie.findUnique({ where: { id: movieId }, select: { id: true } });
  if (!movie) return false;
  await prisma.watchlistItem.createMany({ data: [{ ...ownerOf(viewer), movieId }], skipDuplicates: true });
  return true;
}

/** Removes a film; removing one that isn't there changes nothing. */
export async function removeFromWatchlist(viewer, movieId) {
  await prisma.watchlistItem.deleteMany({ where: { ...ownerOf(viewer), movieId } });
}
