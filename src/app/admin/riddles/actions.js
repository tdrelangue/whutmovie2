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

// A refused form gets back what was typed (React empties forms after a
// submit), and a stamp so the form redraws with it.
function refused(error, form) {
  return { error, values: { text: String(form.text ?? ""), answers: String(form.answers ?? "") }, stamp: Date.now() };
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
    const form = readForm(formData);
    const { riddle, error } = checkRiddleInput(form);
    if (error) return refused(error, form);
    await createRiddle(riddle);
    return { ok: "Added.", stamp: Date.now() };
  });
}

export async function saveRiddle(_previous, formData) {
  return asAdmin(async () => {
    const id = readId(formData);
    if (!id) return { error: "Unknown riddle." };
    const form = readForm(formData);
    const { riddle, error } = checkRiddleInput(form);
    if (error) return refused(error, form);
    await updateRiddle(id, riddle);
    return { ok: "Saved.", stamp: Date.now() };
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
