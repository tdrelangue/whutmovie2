"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { text } from "@/lib/admin-form";

function refresh() {
  revalidatePath("/admin", "layout");
}

export async function setMessageRead(formData) {
  await requireAdmin();
  const id = text(formData, "id");
  if (!id) return;
  const isRead = formData.get("read") === "1";
  await prisma.contactMessage.updateMany({ where: { id }, data: { readAt: isRead ? new Date() : null } });
  refresh();
}

export async function markAllRead() {
  await requireAdmin();
  await prisma.contactMessage.updateMany({ where: { readAt: null }, data: { readAt: new Date() } });
  refresh();
}

export async function deleteMessage(formData) {
  await requireAdmin();
  const id = text(formData, "id");
  if (!id) return;
  await prisma.contactMessage.deleteMany({ where: { id } });
  refresh();
}
