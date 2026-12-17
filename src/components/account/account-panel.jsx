"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAccount } from "@/components/account/account-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { sendJson } from "@/lib/send-json";

function DeleteAccount({ onDone }) {
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [wasClosed, setWasClosed] = useState(false); // closing gives the focus back to the button
  const passwordRef = useRef(null);

  function handleClose() {
    setWasClosed(true);
    setIsOpen(false);
  }

  async function handleDelete(event) {
    event.preventDefault();
    if (isBusy) return undefined;
    const password = new FormData(event.currentTarget).get("password");
    setIsBusy(true);
    setError("");
    const { isOk, isLost, data } = await sendJson("/api/account", { method: "DELETE", body: { password } });
    if (isOk) return onDone();
    setError(isLost ? "Couldn't reach the site, so your account may still be there. Reload the page to check." : data.error || "The site couldn't delete it just now. Try again in a moment.");
    setIsBusy(false);
    return passwordRef.current?.focus();
  }

  if (!isOpen) return <Button variant="ghost" size="sm" autoFocus={wasClosed} onClick={() => setIsOpen(true)}>Delete my account…</Button>;

  return (
    <form onSubmit={handleDelete} className="w-full max-w-md space-y-3 rounded-lg border border-destructive p-4">
      <p className="text-sm">This deletes your account and your watchlist for good. Type your password to confirm.</p>
      <label htmlFor="delete-password" className="sr-only">Password</label>
      <Input id="delete-password" name="password" type="password" autoComplete="current-password" required autoFocus ref={passwordRef} readOnly={isBusy} />
      {error && <p role="alert" className="text-sm text-accent-text">{error}</p>}
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" onClick={handleClose} disabled={isBusy}>Keep my account</Button>
        <Button type="submit" variant="destructive" size="sm" isBusy={isBusy}>{isBusy ? "Deleting…" : "Delete it"}</Button>
      </div>
    </form>
  );
}

// Foot of the watchlist page: who's signed in, sign out, delete the account.
export function AccountPanel({ username, isAdmin }) {
  const router = useRouter();
  const { refresh } = useAccount();
  const [error, setError] = useState("");
  const [isLeaving, setIsLeaving] = useState(false);

  async function leave() {
    await refresh();
    router.push("/");
    router.refresh();
  }

  async function handleSignOut() {
    setError("");
    setIsLeaving(true);
    const { isOk } = await sendJson("/api/account/signout");
    if (isOk) return leave();
    setIsLeaving(false);
    return setError("You're still signed in: the site didn't answer. Try again.");
  }

  return (
    <footer className="mt-12 flex flex-wrap items-center gap-3 border-t border-border pt-6 text-sm text-muted-foreground">
      <span>Signed in as <strong className="text-foreground">{username}</strong></span>
      <Button variant="outline" size="sm" onClick={handleSignOut} isBusy={isLeaving}>{isLeaving ? "Signing out…" : "Sign out"}</Button>
      {!isAdmin && <DeleteAccount onDone={leave} />}
      {error && <p role="alert" className="w-full text-accent-text">{error}</p>}
    </footer>
  );
}
