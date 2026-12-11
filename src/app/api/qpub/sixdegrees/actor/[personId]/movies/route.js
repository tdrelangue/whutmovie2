import { NextResponse } from "next/server";
import { personMovies } from "@/lib/sixdegrees-tmdb";
import { parseTmdbId, sixDegreesRoute } from "@/lib/sixdegrees-route";

// A person's filmography: step 1 of a turn, pick the movie to travel through.
export async function GET(request, { params }) {
  const personId = parseTmdbId((await params).personId);
  if (personId === null) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  return sixDegreesRoute(request, async () => ({ movies: await personMovies(personId) }));
}
