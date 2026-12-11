import { NextResponse } from "next/server";
import { createSave, listSaves } from "@/lib/qpub-saves";
import { savesError, withAdmin } from "@/lib/qpub-saves-route";
import { checkAccountSave } from "@/qpub/saves";

// Games saved on the signed-in admin's account. There is no sign-up:
// only admin users (signed in at /admin/login) have an account for now.
//   GET  → { saves: [{ id, name, createdAt, updatedAt }] }, 401 if not signed in
//   POST { name, data } → { save }

export function GET(request) {
  return withAdmin(request, async (user) => NextResponse.json({ saves: await listSaves(user.id) }));
}

export function POST(request) {
  return withAdmin(request, async (user) => {
    const body = await request.json().catch(() => null);
    const input = checkAccountSave(body);
    if (!input) return savesError("Sauvegarde invalide.", 400);
    const save = await createSave(user.id, input);
    if (!save) return savesError("Trop de sauvegardes sur le compte : supprimez-en une.", 409);
    return NextResponse.json({ save }, { status: 201 });
  }, { isChange: true });
}
