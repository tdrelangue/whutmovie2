import { NextResponse } from "next/server";
import { movieCast } from "@/lib/sixdegrees-tmdb";
import { parseTmdbId, sixDegreesRoute } from "@/lib/sixdegrees-route";

// A validated movie's cast: step 2 of a turn, pick the next actor.
export async function GET(request, { params }) {
  const titleId = parseTmdbId((await params).titleId);
  if (titleId === null) return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  return sixDegreesRoute(request, async () => ({ cast: await movieCast(titleId) }));
}
