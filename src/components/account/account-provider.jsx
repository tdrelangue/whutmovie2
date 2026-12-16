"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

// Who is signed in, and their watchlist. Read once after the page loads, so the
// pages themselves stay the same for everyone.
const AccountContext = createContext(null);

const SIGNED_OUT = { status: "ready", viewer: null, savedIds: new Set() };

function withFilm(savedIds, movieId, isSaved) {
  const next = new Set(savedIds);
  if (isSaved) next.add(movieId);
  else next.delete(movieId);
  return next;
}

async function loadAccount() {
  try {
    const res = await fetch("/api/account", { cache: "no-store" });
    if (!res.ok) return SIGNED_OUT;
    const { viewer, watchlist } = await res.json();
    return { status: "ready", viewer, savedIds: new Set(watchlist) };
  } catch {
    return SIGNED_OUT;
  }
}

export function AccountProvider({ children }) {
  const [account, setAccount] = useState({ ...SIGNED_OUT, status: "loading" });
  const [error, setError] = useState("");

  const refresh = useCallback(async () => setAccount(await loadAccount()), []);

  useEffect(() => {
    let isCurrent = true;
    loadAccount().then((loaded) => isCurrent && setAccount(loaded));
    return () => { isCurrent = false; };
  }, []);

  // Shows the change at once; puts it back and says so if the site refuses it.
  const setSaved = useCallback(async (movieId, isSaved) => {
    const show = (saved) => setAccount((a) => ({ ...a, savedIds: withFilm(a.savedIds, movieId, saved) }));
    setError("");
    show(isSaved);
    try {
      const res = await fetch(`/api/watchlist/${movieId}`, { method: isSaved ? "PUT" : "DELETE" });
      if (res.ok) return;
      if (res.status === 401) await refresh();
      const { error: reason } = await res.json().catch(() => ({}));
      setError(reason || "Couldn't change your watchlist. Try again.");
    } catch {
      setError("Couldn't reach the site. Your watchlist hasn't changed.");
    }
    show(!isSaved);
  }, [refresh]);

  const value = useMemo(() => ({ ...account, refresh, setSaved }), [account, refresh, setSaved]);

  return (
    <AccountContext.Provider value={value}>
      {children}
      {error && (
        <div role="alert" className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center justify-between gap-4 rounded-lg border border-destructive bg-card px-4 py-3 text-sm shadow-lg">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} className="rounded-sm font-medium underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring">
            Close
          </button>
        </div>
      )}
    </AccountContext.Provider>
  );
}

export function useAccount() {
  return useContext(AccountContext);
}
