import { NextResponse } from "next/server";
import { searchPerson } from "@/lib/sixdegrees-tmdb";
import { sixDegreesRoute } from "@/lib/sixdegrees-route";

export async function GET(request) {
  const query = (request.nextUrl.searchParams.get("q") ?? "").slice(0, 100);
  if (!query.trim()) return NextResponse.json({ results: [] });
  return sixDegreesRoute(request, async () => ({ results: await searchPerson(query) }));
}
