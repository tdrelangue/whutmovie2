import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { messagesExport } from "@/lib/contact-message";

export async function GET() {
  if (!(await getCurrentUser())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const messages = await prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" } });
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(messagesExport(messages), null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="whutmovie-messages-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
