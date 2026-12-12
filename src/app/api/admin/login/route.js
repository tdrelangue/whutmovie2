import { NextResponse } from "next/server";
import { authenticateUser, createSession, setSessionCookie } from "@/lib/auth";
import { isRateLimited } from "@/lib/rate-limit";

// Slows password guessing: 10 sign-in attempts per 15 minutes per address.
const LOGIN_LIMIT = { name: "admin-login", limit: 10, windowMs: 15 * 60_000 };

export async function POST(request) {
  if (isRateLimited(request, LOGIN_LIMIT)) {
    return NextResponse.json({ error: "Too many tries. Wait 15 minutes, then try again." }, { status: 429 });
  }
  try {
    const { username, password } = await request.json();
    if (typeof username !== "string" || typeof password !== "string" || !username || !password) {
      return NextResponse.json({ error: "Type your username and password." }, { status: 400 });
    }

    const user = await authenticateUser(username.trim(), password);
    if (!user) {
      return NextResponse.json({ error: "Wrong username or password." }, { status: 401 });
    }

    const { token, expiresAt } = await createSession(user.id);
    await setSessionCookie(token, expiresAt);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Sign-in failed. Try again in a moment." }, { status: 500 });
  }
}
