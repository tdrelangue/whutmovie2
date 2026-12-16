import { NextResponse } from "next/server";
import { readNewAccount } from "@/lib/account-rules";
import { accountError, changeFromSite } from "@/lib/account-route";
import { signUp } from "@/lib/members";
import { isRateLimited } from "@/lib/rate-limit";

const SIGN_UP_LIMIT = { name: "signup", limit: 10, windowMs: 60 * 60_000 };

export function POST(request) {
  if (isRateLimited(request, SIGN_UP_LIMIT)) return accountError("Too many tries. Come back in an hour.", 429);
  return changeFromSite(request, async () => {
    const { errors, account } = readNewAccount(await request.json().catch(() => null));
    if (errors) return NextResponse.json({ errors }, { status: 400 });
    if (!(await signUp(account))) return NextResponse.json({ errors: { username: "That one's taken. Try another." } }, { status: 409 });
    return NextResponse.json({ ok: true }, { status: 201 });
  });
}
