"use server";

import { revalidatePath } from "next/cache";
import { getSession, hashPassword, verifyPassword } from "@/lib/auth";
import { deleteOrExplain } from "@/lib/admin-delete";
import { prisma } from "@/lib/prisma";
import { text } from "@/lib/admin-form";

const MIN_PASSWORD = 12;

async function signedIn() {
  const session = await getSession();
  return session ? { session, user: session.user } : null;
}

const notSignedIn = { error: "You're not signed in anymore. Sign in again." };

/** Changes your own password, then signs out every other device. */
export async function changeOwnPassword(_prev, formData) {
  const me = await signedIn();
  if (!me) return notSignedIn;
  const current = formData.get("current")?.toString() ?? "";
  const next = formData.get("next")?.toString() ?? "";
  if (next.length < MIN_PASSWORD) return { error: `The new password needs at least ${MIN_PASSWORD} characters.` };
  if (next !== (formData.get("again")?.toString() ?? "")) return { error: "The two new passwords don't match." };
  if (!(await verifyPassword(current, me.user.passwordHash))) return { error: "Your current password isn't right." };

  await prisma.$transaction([
    prisma.adminUser.update({ where: { id: me.user.id }, data: { passwordHash: await hashPassword(next) } }),
    prisma.session.deleteMany({ where: { userId: me.user.id, NOT: { id: me.session.id } } }),
  ]);
  return { ok: "Password changed. Your other devices are signed out." };
}

export async function signOutOtherDevices() {
  const me = await signedIn();
  if (!me) return notSignedIn;
  await prisma.session.deleteMany({ where: { userId: me.user.id, NOT: { id: me.session.id } } });
  revalidatePath("/admin/users");
}

export async function inviteAdmin(_prev, formData) {
  const me = await signedIn();
  if (!me) return notSignedIn;
  const username = text(formData, "username").toLowerCase();
  const password = formData.get("password")?.toString() ?? "";
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) return { error: "Usernames are 3 to 40 letters, numbers, dots, dashes or underscores." };
  if (password.length < MIN_PASSWORD) return { error: `The temporary password needs at least ${MIN_PASSWORD} characters.` };
  if (await prisma.adminUser.findUnique({ where: { username }, select: { id: true } })) return { error: "That username is taken." };
  await prisma.adminUser.create({ data: { username, passwordHash: await hashPassword(password) } });
  revalidatePath("/admin/users");
  return { ok: `@${username} can now sign in. Give them the temporary password privately and ask them to change it.` };
}

export async function removeAdmin(formData) {
  const me = await signedIn();
  if (!me) return notSignedIn;
  const id = text(formData, "id");
  if (!id || id === me.user.id) return;
  const { error } = await deleteOrExplain(prisma.adminUser.delete({ where: { id } }));
  if (error) return { error };
  revalidatePath("/admin/users");
}
