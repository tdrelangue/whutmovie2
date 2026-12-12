import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { siteBackup } from "@/lib/backup-db";

export async function GET() {
  if (!(await getCurrentUser())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const backup = await siteBackup();
  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="whutmovie-backup-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
