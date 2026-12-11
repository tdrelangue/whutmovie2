import { NextResponse } from "next/server";
import { deleteSave, getSave } from "@/lib/qpub-saves";
import { savesError, withAdmin } from "@/lib/qpub-saves-route";

// One game saved on the signed-in admin's account.
//   GET    → { save: { id, name, createdAt, updatedAt, data } }
//   DELETE → { ok: true }

const isSaveId = (id) => typeof id === "string" && /^[a-z0-9]{10,40}$/.test(id);

export async function GET(request, { params }) {
  const { id } = await params;
  if (!isSaveId(id)) return savesError("Sauvegarde introuvable.", 404);
  return withAdmin(request, async (user) => {
    const save = await getSave(user.id, id);
    return save ? NextResponse.json({ save }) : savesError("Sauvegarde introuvable.", 404);
  });
}

export async function DELETE(request, { params }) {
  const { id } = await params;
  if (!isSaveId(id)) return savesError("Sauvegarde introuvable.", 404);
  return withAdmin(request, async (user) => {
    const isDeleted = await deleteSave(user.id, id);
    return isDeleted ? NextResponse.json({ ok: true }) : savesError("Sauvegarde introuvable.", 404);
  }, { isChange: true });
}
