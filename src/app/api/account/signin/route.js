import { NextResponse } from "next/server";
import { accountError, changeFromSite, SIGN_IN_LIMIT } from "@/lib/account-route";
import { signIn } from "@/lib/members";
import { isRateLimited } from "@/lib/rate-limit";

export function POST(request) {
  if (isRateLimited(request, SIGN_IN_LIMIT)) return accountError("Too many tries. Wait 15 minutes, then try again.", 429);
  return changeFromSite(request, async () => {
    const body = await request.json().catch(() => null);
    const { username, password } = body ?? {};
    if (typeof username !== "string" || typeof password !== "string" || !username || !password) {
      return accountError("Type your username and password.", 400);
    }
    if (!(await signIn(username, password))) return accountError("Wrong username or password.", 401);
    return NextResponse.json({ ok: true });
  });
}
