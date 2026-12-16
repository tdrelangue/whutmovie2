"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "@/components/account/account-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function DeleteAccount({ onDone }) {
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  async function handleDelete(event) {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    setIsBusy(true);
    setError("");
    try {
      const res = await fetch("/api/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      if (res.ok) return await onDone();
      setError((await res.json().catch(() => ({}))).error || "That didn't work. Try again.");
    } catch {
      setError("Couldn't reach the site. Your account is still there.");
    }
    setIsBusy(false);
  }

  if (!isOpen) return <Button variant="ghost" size="sm" onClick={() => setIsOpen(true)}>Delete my account…</Button>;

  return (
    <form onSubmit={handleDelete} className="w-full max-w-md space-y-3 rounded-lg border border-destructive p-4">
      <p className="text-sm">This deletes your account and your watchlist for good. Type your password to confirm.</p>
      <label htmlFor="delete-password" className="sr-only">Password</label>
      <Input id="delete-password" name="password" type="password" autoComplete="current-password" required disabled={isBusy} />
      {error && <p role="alert" className="text-sm text-accent-text">{error}</p>}
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => setIsOpen(false)} disabled={isBusy}>Keep my account</Button>
        <Button type="submit" variant="destructive" size="sm" disabled={isBusy}>{isBusy ? "Deleting…" : "Delete it"}</Button>
      </div>
    </form>
  );
}

// Foot of the watchlist page: who's signed in, sign out, delete the account.
export function AccountPanel({ username, isAdmin }) {
  const router = useRouter();
  const { refresh } = useAccount();
  const [error, setError] = useState("");

  async function leave() {
    await refresh();
    router.push("/");
    router.refresh();
  }

  async function handleSignOut() {
    setError("");
    try {
      const res = await fetch("/api/account/signout", { method: "POST" });
      if (res.ok) return await leave();
    } catch {
      // Same message as a refusal, below.
    }
    setError("You're still signed in: the site didn't answer. Try again.");
  }

  return (
    <footer className="mt-12 flex flex-wrap items-center gap-3 border-t border-border pt-6 text-sm text-muted-foreground">
      <span>Signed in as <strong className="text-foreground">{username}</strong></span>
      <Button variant="outline" size="sm" onClick={handleSignOut}>Sign out</Button>
      {!isAdmin && <DeleteAccount onDone={leave} />}
      {error && <p role="alert" className="w-full text-accent-text">{error}</p>}
    </footer>
  );
}
