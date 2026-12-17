"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAccount } from "@/components/account/account-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sendJson } from "@/lib/send-json";

const MODES = {
  signin: { url: "/api/account/signin", submit: "Sign in", busy: "Signing in…", password: "current-password", other: { path: "/signup", ask: "No account yet?", label: "Create one" } },
  signup: { url: "/api/account/signup", submit: "Create my account", busy: "Creating…", password: "new-password", other: { path: "/signin", ask: "Already have one?", label: "Sign in" } },
};

function Field({ id, label, hint, error, ...input }) {
  const noteId = error || hint ? `${id}-note` : undefined;
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      <Input id={id} name={id} required aria-invalid={error ? "true" : undefined} aria-describedby={noteId} {...input} />
      {error && <p id={noteId} role="alert" className="text-sm text-accent-text">{error}</p>}
      {!error && hint && <p id={noteId} className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}

async function send(url, body) {
  const { isOk, isLost, data } = await sendJson(url, { body });
  if (isOk) return null;
  if (isLost) return { fields: {}, general: "Couldn't reach the site. Check your connection and try again." };
  return { fields: data.errors ?? {}, general: data.errors ? "" : data.error || "The site couldn't do that just now. Try again in a moment." };
}

/**
 * The sign-in and the create-account form.
 * @param {{ mode: "signin" | "signup", next: string, add: string | null }} props
 *   next: page to go back to; add: film to put on the watchlist once signed in
 */
export function AccountForm({ mode, next, add }) {
  const router = useRouter();
  const { refresh, setSaved } = useAccount();
  const [problem, setProblem] = useState({ fields: {}, general: "" });
  const [isBusy, setIsBusy] = useState(false);
  const formRef = useRef(null);
  const { url, submit, busy, password, other } = MODES[mode];
  const isSignUp = mode === "signup";
  const otherHref = `${other.path}?${new URLSearchParams({ next, ...(add && { add }) })}`;

  async function handleSubmit(event) {
    event.preventDefault();
    if (isBusy) return;
    const form = new FormData(event.currentTarget);
    setIsBusy(true);
    const failed = await send(url, { username: form.get("username"), password: form.get("password") });
    if (failed) {
      setProblem(failed);
      setIsBusy(false);
      formRef.current?.elements.namedItem(failed.fields.username ? "username" : "password")?.focus();
      return;
    }
    await refresh();
    if (add) await setSaved(add, true);
    router.push(next);
    router.refresh();
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-5" noValidate aria-busy={isBusy}>
      {problem.general && <p role="alert" className="rounded-md border border-destructive px-3 py-2 text-sm">{problem.general}</p>}
      <Field id="username" label="Username" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false} readOnly={isBusy}
        error={problem.fields.username} hint={isSignUp ? "3 to 20 characters: letters, numbers, - or _" : undefined} />
      <Field id="password" label="Password" type="password" autoComplete={password} readOnly={isBusy}
        error={problem.fields.password} hint={isSignUp ? "At least 8 characters. Write it down: without your email, I can't reset it." : undefined} />
      <Button type="submit" className="w-full" isBusy={isBusy}>{isBusy ? busy : submit}</Button>
      <p className="text-center text-sm text-muted-foreground">
        {other.ask}{" "}
        <Link href={otherHref} className="text-accent-text underline underline-offset-2 hover:text-foreground">{other.label}</Link>
      </p>
    </form>
  );
}
