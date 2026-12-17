"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SubmitButton } from "@/components/admin/kit/submit-button";
import { useAccount } from "@/components/account/account-provider";

export default function LoginForm({ redirectTo }) {
  const router = useRouter();
  const { refresh } = useAccount();
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (isLoading) return;
    setError("");
    setIsLoading(true);
    const formData = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: formData.get("username"), password: formData.get("password") }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign-in failed.");
        setIsLoading(false);
        return;
      }
      await refresh();
      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("Couldn't reach the site. Check your connection and try again.");
      setIsLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && (
        <div className="banner error" role="alert"><span aria-hidden="true">⚠</span><div><strong>{error}</strong></div></div>
      )}
      <div className="field">
        <label htmlFor="username">Username</label>
        <input id="username" name="username" type="text" autoComplete="username" autoCapitalize="none" required readOnly={isLoading} />
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required readOnly={isLoading} />
      </div>
      <SubmitButton className="btn btn-primary btn-wide" busyLabel="Signing in…" isBusy={isLoading}>Sign in</SubmitButton>
    </form>
  );
}
