import { NextResponse } from "next/server";
import { accountError, changeAsViewer } from "@/lib/account-route";
import { addToWatchlist, removeFromWatchlist } from "@/lib/watchlist";

// PUT adds the film to the signed-in person's watchlist, DELETE removes it.
export async function PUT(request, { params }) {
  const { movieId } = await params;
  return changeAsViewer(request, async (viewer) =>
    (await addToWatchlist(viewer, movieId)) ? NextResponse.json({ ok: true }) : accountError("That film isn't on the site any more.", 404));
}

export async function DELETE(request, { params }) {
  const { movieId } = await params;
  return changeAsViewer(request, async (viewer) => {
    await removeFromWatchlist(viewer, movieId);
    return NextResponse.json({ ok: true });
  });
}
