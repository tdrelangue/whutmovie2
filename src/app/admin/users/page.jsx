import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ConfirmForm } from "@/components/admin/kit/confirm-form";
import { ChangePasswordForm, InviteAdminForm } from "@/components/admin/account-forms";
import { removeAdmin, signOutOtherDevices } from "./actions";

export const metadata = { title: "Account · WhutMovie admin" };

export default async function AccountPage() {
  const me = await requireAdmin();
  const [others, otherSessions] = await Promise.all([
    prisma.adminUser.findMany({ where: { NOT: { id: me.id } }, orderBy: { username: "asc" }, select: { id: true, username: true, createdAt: true } }),
    prisma.session.count({ where: { userId: me.id, expiresAt: { gt: new Date() } } }),
  ]);
  const elsewhere = Math.max(otherSessions - 1, 0);

  return (
    <>
      <div className="page-head"><div><h1>Account</h1><p className="sub">Signed in as @{me.username} · admin since {me.createdAt.toLocaleDateString("en-GB")}</p></div></div>
      <div className="grid-2">
        <section className="panel" aria-labelledby="pw-h">
          <h2 id="pw-h">Change password</h2>
          <ChangePasswordForm username={me.username} />
        </section>
        <div className="stack">
          <section className="panel" aria-labelledby="dev-h">
            <h2 id="dev-h">Where you&apos;re signed in</h2>
            <p className="small muted">This browser{elsewhere ? ` and ${elsewhere} other session${elsewhere > 1 ? "s" : ""}` : " only"}.</p>
            {elsewhere > 0 && (
              <ConfirmForm action={signOutOtherDevices} trigger="Sign out everywhere else" triggerClassName="btn btn-sm"
                title="Sign out other devices?" body="You stay signed in here." confirmLabel="Sign them out" />
            )}
          </section>
          <section className="panel" aria-labelledby="adm-h">
            <h2 id="adm-h">Other admins</h2>
            {others.length === 0
              ? <p className="small muted">You&apos;re the only admin. Add someone only if they should be able to change the whole site.</p>
              : <ul className="todo">{others.map((u) => (
                  <li key={u.id}>
                    <span>@{u.username}</span>
                    <ConfirmForm action={removeAdmin} fields={{ id: u.id }} trigger="Remove…" triggerClassName="btn btn-sm btn-ghost"
                      title={`Remove @${u.username}?`} body="They can't sign in any more." confirmLabel="Remove admin" />
                  </li>
                ))}</ul>}
            <InviteAdminForm />
          </section>
        </div>
      </div>
    </>
  );
}
