import { NextResponse } from "next/server";
import { isConfigured } from "./sixdegrees-tmdb";
import { isRateLimited } from "./rate-limit";

// Each route call costs TMDB requests: one machine may not loop on them.
const LIMIT = { name: "sixdegrees", limit: 120, windowMs: 60_000 };

// Shared wrapper for the Six Degrees routes: 429 past the rate limit, 503
// when TMDB isn't set up, 502 when TMDB fails (details stay in the server
// log, not the response).
export async function sixDegreesRoute(request, run) {
  if (isRateLimited(request, LIMIT)) {
    return NextResponse.json({ error: "Trop de requêtes, réessayez dans une minute." }, { status: 429 });
  }
  if (!isConfigured()) {
    return NextResponse.json({ error: "TMDB_API_KEY non configurée." }, { status: 503 });
  }
  try {
    return NextResponse.json(await run());
  } catch (error) {
    console.error("[sixdegrees]", error);
    return NextResponse.json({ error: "TMDB est indisponible, réessayez." }, { status: 502 });
  }
}

// TMDB ids are positive integers; anything else is rejected before any call.
export function parseTmdbId(value) {
  return /^\d{1,10}$/.test(String(value)) ? Number(value) : null;
}
