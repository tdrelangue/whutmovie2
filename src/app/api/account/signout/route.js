import { NextResponse } from "next/server";
import { changeFromSite } from "@/lib/account-route";
import { signOut } from "@/lib/members";

export function POST(request) {
  return changeFromSite(request, async () => {
    await signOut();
    return NextResponse.json({ ok: true });
  });
}
