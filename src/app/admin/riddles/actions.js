"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { checkRiddleInput } from "@/lib/qpub-riddles";
import { createRiddle, deleteRiddle, updateRiddle } from "@/lib/qpub-riddle-store";

const RIDDLE_ID = /^[a-z0-9]{2,40}$/;
const NOT_SIGNED_IN = { error: "You're not signed in anymore. Sign in again." };
const BROKE = { error: "Couldn't save. Try again." };

function readForm(formData) {
  return {
    door: String(formData.get("door") ?? ""),
    text: formData.get("text"),
    answers: formData.get("answers"),
  };
}

function readId(formData) {
  const id = String(formData.get("id") ?? "");
  return RIDDLE_ID.test(id) ? id : null;
}

// Server actions are public endpoints: each one checks the admin session itself.
async function asAdmin(work) {
  if (!(await getCurrentUser())) return NOT_SIGNED_IN;
  try {
    const result = await work();
    revalidatePath("/admin/riddles");
    return result;
  } catch (error) {
    console.error("[admin-riddles]", error.code ?? error.message);
    return BROKE;
  }
}

export async function addRiddle(_previous, formData) {
  return asAdmin(async () => {
    const { riddle, error } = checkRiddleInput(readForm(formData));
    if (error) return { error };
    await createRiddle(riddle);
    return { ok: "Added." };
  });
}

export async function saveRiddle(_previous, formData) {
  return asAdmin(async () => {
    const id = readId(formData);
    if (!id) return { error: "Unknown riddle." };
    const { riddle, error } = checkRiddleInput(readForm(formData));
    if (error) return { error };
    await updateRiddle(id, riddle);
    return { ok: "Saved." };
  });
}

export async function removeRiddle(_previous, formData) {
  return asAdmin(async () => {
    const id = readId(formData);
    if (!id) return { error: "Unknown riddle." };
    const isDeleted = await deleteRiddle(id);
    return isDeleted ? { ok: "Deleted." } : { error: "A door needs at least one riddle. Add another before deleting this one." };
  });
}
