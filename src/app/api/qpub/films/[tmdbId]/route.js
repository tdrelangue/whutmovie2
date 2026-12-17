import { NextResponse } from "next/server";
import { getFilm, parseLang } from "@/lib/qpub-films";
import { parseTmdbId, sixDegreesRoute } from "@/lib/sixdegrees-route";

// GET ?lang=fr → { film }, with its images and trailers.
export async function GET(request, { params }) {
  const tmdbId = parseTmdbId((await params).tmdbId);
  if (!tmdbId) return NextResponse.json({ error: "Film inconnu." }, { status: 400 });
  const lang = parseLang(request.nextUrl.searchParams.get("lang"));
  return sixDegreesRoute(request, async () => ({ film: await getFilm(tmdbId, lang) }));
}
