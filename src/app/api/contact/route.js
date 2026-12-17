import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isRateLimited } from "@/lib/rate-limit";
import { readContactMessage } from "@/lib/contact-message";

// 5 messages per 10 minutes per address: plenty for a person, slow for a script.
const LIMIT = { name: "contact", limit: 5, windowMs: 10 * 60_000 };

const MESSAGE_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const ALREADY_SAVED = "P2002";

export async function POST(request) {
  if (isRateLimited(request, LIMIT)) {
    return NextResponse.json({ error: "Too many messages in a row. Try again in a few minutes." }, { status: 429 });
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "That message didn't come through. Reload the page and try again." }, { status: 400 });
  }

  const read = readContactMessage(body);
  // Bots get the same answer as people, so they don't learn to skip the trap.
  if (read.spam) return NextResponse.json({ ok: true });
  if (read.errors) return NextResponse.json({ errors: read.errors }, { status: 400 });

  // The form picks the id, so a message sent again after a lost reply is saved once.
  const id = MESSAGE_ID.test(body.id) ? { id: body.id } : {};
  try {
    await prisma.contactMessage.create({ data: { ...id, ...read.message } });
  } catch (error) {
    if (error?.code === ALREADY_SAVED) return NextResponse.json({ ok: true });
    return NextResponse.json({ error: "Your message couldn't be saved. Please try again later." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
