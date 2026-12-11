import "server-only";
import { NextResponse } from "next/server";
import { getCurrentUser } from "./auth";

// Shared checks for /api/qpub/saves: signed in to the admin, and, for
// changes, sent by this site (the session cookie alone isn't proof).
export function savesError(message, status) {
  return NextResponse.json({ error: message }, { status });
}

export function isSameOrigin(request) {
  const origin = request.headers.get("origin");
  return origin !== null && origin === new URL(request.url).origin;
}

// Runs `run(user)` for a signed-in admin; 401 otherwise, 500 on failure.
export async function withAdmin(request, run, { isChange = false } = {}) {
  if (isChange && !isSameOrigin(request)) return savesError("Requête refusée.", 403);
  try {
    const user = await getCurrentUser();
    if (!user) return savesError("Non connecté.", 401);
    return await run(user);
  } catch (error) {
    console.error("[qpub-saves]", error);
    return savesError("Sauvegarde en ligne indisponible, réessayez.", 500);
  }
}
