"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { describeImport, readBackup } from "@/lib/backup-format";
import { applyBackup, siteBackup } from "@/lib/backup-db";

const MAX_BYTES = 900_000;

async function readUpload(formData) {
  if (!(await getCurrentUser())) return { error: "You're not signed in anymore. Sign in again." };
  const file = formData.get("file");
  if (!file || typeof file === "string" || !file.size) return { error: "Choose a file first." };
  if (file.size > MAX_BYTES) return { error: "That file is too big to be a WhutMovie backup." };
  try {
    return readBackup(JSON.parse(await file.text()));
  } catch {
    return { error: "That file isn't valid JSON. Use a file made by “Download backup”." };
  }
}

/** Step 1: says what the file would change. Saves nothing. */
export async function previewImport(_prev, formData) {
  const read = await readUpload(formData);
  if (read.error) return { error: read.error };
  const current = readBackup(await siteBackup()).backup;
  return { preview: describeImport(current, read.backup), skipped: read.skipped, fileName: formData.get("file").name };
}

/** Step 2: applies the same file, all or nothing. */
export async function applyImport(_prev, formData) {
  const read = await readUpload(formData);
  if (read.error) return { error: read.error };
  try {
    await applyBackup(read.backup);
  } catch {
    return { error: "The import stopped and nothing was changed. Check the file and try again." };
  }
  revalidatePath("/", "layout");
  return { applied: true };
}
