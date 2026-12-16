import { NextResponse } from "next/server";
import { deleteMember, getViewer } from "@/lib/members";
import { watchlistIds } from "@/lib/watchlist";
import { accountError, changeAsViewer, SIGN_IN_LIMIT } from "@/lib/account-route";
import { isRateLimited } from "@/lib/rate-limit";

const NO_STORE = { headers: { "Cache-Control": "private, no-store" } };

// GET → who is signed in and what's on their watchlist. The public pages stay
// the same for everyone; the header and the buttons read this after loading.
export async function GET() {
  try {
    const viewer = await getViewer();
    if (!viewer) return NextResponse.json({ viewer: null, watchlist: [] }, NO_STORE);
    const { username, isAdmin } = viewer;
    return NextResponse.json({ viewer: { username, isAdmin }, watchlist: await watchlistIds(viewer) }, NO_STORE);
  } catch (error) {
    console.error("[account]", error);
    return accountError("Accounts are unavailable right now.", 500);
  }
}

// DELETE { password } → deletes a visitor's own account. Admins are managed in /admin/users.
export function DELETE(request) {
  if (isRateLimited(request, SIGN_IN_LIMIT)) return accountError("Too many tries. Wait 15 minutes, then try again.", 429);
  return changeAsViewer(request, async (viewer) => {
    if (viewer.isAdmin) return accountError("Admin accounts are managed in the admin.", 403);
    const body = await request.json().catch(() => null);
    const isDeleted = typeof body?.password === "string" && (await deleteMember(viewer.id, body.password));
    return isDeleted ? NextResponse.json({ ok: true }) : accountError("Wrong password.", 400);
  });
}
