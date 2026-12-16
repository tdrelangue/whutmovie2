import { NextResponse } from "next/server";
import { parseLang, searchFilms } from "@/lib/qpub-films";
import { sixDegreesRoute } from "@/lib/sixdegrees-route";

// GET ?q=title&lang=fr → { results }
export async function GET(request) {
  const params = request.nextUrl.searchParams;
  const query = (params.get("q") ?? "").trim().slice(0, 100);
  if (!query) return NextResponse.json({ results: [] });
  return sixDegreesRoute(request, async () => ({ results: await searchFilms(query, parseLang(params.get("lang"))) }));
}
