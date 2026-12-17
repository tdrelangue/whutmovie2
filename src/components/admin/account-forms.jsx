"use client";

import { useState } from "react";
import { changeOwnPassword, inviteAdmin } from "@/app/admin/users/actions";
import { Result } from "@/components/admin/kit/result";
import { SubmitButton } from "@/components/admin/kit/submit-button";
import { useAnswer } from "@/components/admin/kit/use-answer";

function PasswordField({ id, name, label, autoComplete, hint }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={name} type="password" autoComplete={autoComplete} required aria-describedby={hint && `${id}-hint`} />
      {hint && <div id={`${id}-hint`} className="hint">{hint}</div>}
    </div>
  );
}

// Fields keep what was typed after a refusal and empty once it's done.
function useEmptyingForm(action) {
  const [doneCount, setDoneCount] = useState(0);
  const saved = useAnswer((formData) => action(null, formData), { onAnswer: (a) => !a.error && setDoneCount((n) => n + 1) });
  return { ...saved, fieldsKey: doneCount };
}

export function ChangePasswordForm({ username }) {
  const { answer, form, fieldsKey } = useEmptyingForm(changeOwnPassword);
  return (
    <form {...form}>
      <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
      <div key={fieldsKey}>
        <PasswordField id="p-cur" name="current" label="Current password" autoComplete="current-password" />
        <PasswordField id="p-new" name="next" label="New password" autoComplete="new-password" hint="At least 12 characters." />
        <PasswordField id="p-again" name="again" label="New password again" autoComplete="new-password" />
      </div>
      <SubmitButton className="btn btn-primary" busyLabel="Changing…" doneLabel="Changed" isDone={Boolean(answer?.ok)}>Change password</SubmitButton>
      <Result answer={answer} className="below" />
    </form>
  );
}

export function InviteAdminForm() {
  const { answer, form, fieldsKey } = useEmptyingForm(inviteAdmin);
  return (
    <details className="grow-form">
      <summary className="btn btn-sm">+ Invite an admin</summary>
      <form {...form}>
        <div key={fieldsKey}>
          <div className="field"><label htmlFor="inv-user">Username</label><input id="inv-user" name="username" type="text" autoComplete="off" autoCapitalize="none" maxLength={40} required /></div>
          <PasswordField id="inv-pass" name="password" label="Temporary password" autoComplete="new-password" hint="At least 12 characters. They change it on their Account page." />
        </div>
        <SubmitButton className="btn btn-sm btn-primary" busyLabel="Creating…" doneLabel="Created" isDone={Boolean(answer?.ok)}>Create admin</SubmitButton>
        <Result answer={answer} className="below" />
      </form>
    </details>
  );
}
