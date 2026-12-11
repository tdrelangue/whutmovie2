import { NextResponse } from "next/server";
import { isConfigured } from "@/lib/sixdegrees-tmdb";

export function GET() {
  if (!isConfigured()) {
    return NextResponse.json({ ready: false, error: "TMDB_API_KEY non configurée." });
  }
  return NextResponse.json({ ready: true });
}
