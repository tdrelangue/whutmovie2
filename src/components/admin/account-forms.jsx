"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { changeOwnPassword, inviteAdmin } from "@/app/admin/users/actions";

function Submit({ label, busy, className = "btn btn-primary" }) {
  const { pending } = useFormStatus();
  return <button type="submit" className={className} disabled={pending}>{pending ? busy : label}</button>;
}

function Result({ state }) {
  if (!state) return null;
  return state.error
    ? <p role="alert" className="small" style={{ color: "var(--a-danger)" }}>{state.error}</p>
    : <p role="status" className="small" style={{ color: "var(--a-ok)" }}>{state.ok}</p>;
}

function PasswordField({ id, name, label, autoComplete, hint }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={name} type="password" autoComplete={autoComplete} required />
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

export function ChangePasswordForm({ username }) {
  const [state, action] = useActionState(changeOwnPassword, null);
  return (
    <form action={action} key={state?.ok ? "done" : "form"}>
      <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
      <PasswordField id="p-cur" name="current" label="Current password" autoComplete="current-password" />
      <PasswordField id="p-new" name="next" label="New password" autoComplete="new-password" hint="At least 12 characters." />
      <PasswordField id="p-again" name="again" label="New password again" autoComplete="new-password" />
      <Result state={state} />
      <Submit label="Change password" busy="Changing…" />
    </form>
  );
}

export function InviteAdminForm() {
  const [state, action] = useActionState(inviteAdmin, null);
  return (
    <details>
      <summary className="btn btn-sm">+ Invite an admin</summary>
      <form action={action} style={{ marginTop: 10 }} key={state?.ok ? "done" : "form"}>
        <div className="field"><label htmlFor="inv-user">Username</label><input id="inv-user" name="username" type="text" autoComplete="off" required /></div>
        <PasswordField id="inv-pass" name="password" label="Temporary password" autoComplete="new-password" hint="At least 12 characters. They change it on their Account page." />
        <Result state={state} />
        <Submit label="Create admin" busy="Creating…" className="btn btn-sm btn-primary" />
      </form>
    </details>
  );
}
