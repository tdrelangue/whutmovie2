import "server-only";
import { NextResponse } from "next/server";
import { getViewer } from "./members";

// Shared checks for the account and watchlist routes.

// Admin and visitor sign-ins share one allowance: 10 tries per 15 minutes.
export const SIGN_IN_LIMIT = { name: "admin-login", limit: 10, windowMs: 15 * 60_000 };

export function accountError(error, status) {
  return NextResponse.json({ error }, { status });
}

/** Runs a change asked for by a page of this site; 403 otherwise, 500 on failure. */
export async function changeFromSite(request, run) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) return accountError("Request refused.", 403);
  try {
    return await run();
  } catch (error) {
    console.error("[account]", error);
    return accountError("Something broke on our side. Try again in a moment.", 500);
  }
}

/** Same, for someone signed in; 401 otherwise. */
export function changeAsViewer(request, run) {
  return changeFromSite(request, async () => {
    const viewer = await getViewer();
    return viewer ? run(viewer) : accountError("Sign in first.", 401);
  });
}
