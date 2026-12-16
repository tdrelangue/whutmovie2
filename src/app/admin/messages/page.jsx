import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ConfirmForm } from "@/components/admin/kit/confirm-form";
import { MessagesList } from "@/components/admin/messages-list";
import { markAllRead } from "./actions";

export const metadata = { title: "Messages · WhutMovie admin" };

export default async function MessagesPage() {
  await requireAdmin();
  const rows = await prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" } });
  const messages = rows.map((m) => ({ ...m, createdAt: m.createdAt.toISOString(), readAt: m.readAt?.toISOString() ?? null }));
  const unread = messages.filter((m) => !m.readAt).length;

  return (
    <>
      <div className="page-head">
        <div><h1>Messages</h1><p className="sub">What visitors sent through the contact form.</p></div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {unread > 1 && (
            <ConfirmForm action={markAllRead} trigger={`Mark all ${unread} read`} triggerClassName="btn"
              title="Mark every message read?" body="They stay in the inbox under All." confirmLabel="Mark all read" />
          )}
          {messages.length > 0 && <a className="btn" href="/api/admin/messages/export">Export all to JSON</a>}
        </div>
      </div>
      <MessagesList messages={messages} />
    </>
  );
}
