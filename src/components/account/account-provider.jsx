"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { sendJson } from "@/lib/send-json";

// Who is signed in, and their watchlist. Read once after the page loads, so the
// pages themselves stay the same for everyone.
const AccountContext = createContext(null);

// "unknown": the site didn't say whether someone is signed in.
const UNKNOWN = { status: "unknown", viewer: null, savedIds: new Set() };
const LOADING = { status: "loading", viewer: null, savedIds: new Set() };

function withFilm(savedIds, movieId, isSaved) {
  const next = new Set(savedIds);
  if (isSaved) next.add(movieId);
  else next.delete(movieId);
  return next;
}

async function loadAccount() {
  const { isOk, data } = await sendJson("/api/account", { method: "GET" });
  if (!isOk || !Array.isArray(data.watchlist)) return UNKNOWN;
  return { status: "ready", viewer: data.viewer, savedIds: new Set(data.watchlist) };
}

export function AccountProvider({ children }) {
  const [account, setAccount] = useState(LOADING);
  const [error, setError] = useState("");

  const changing = useRef(new Set()); // films whose last change has no answer yet

  const refresh = useCallback(async () => {
    const loaded = await loadAccount();
    setAccount(loaded);
    return loaded;
  }, []);

  // For a press made while the account couldn't be read: asks again first.
  const retry = useCallback(async () => {
    setError("");
    const loaded = await refresh();
    if (loaded.status === "unknown") setError("Couldn't check your account: the site didn't answer. Try again in a moment.");
    return loaded;
  }, [refresh]);

  useEffect(() => {
    let isCurrent = true;
    loadAccount().then((loaded) => isCurrent && setAccount(loaded));
    return () => { isCurrent = false; };
  }, []);

  // Shows the change at once; puts it back and says so if the site refuses it.
  const setSaved = useCallback(async (movieId, isSaved) => {
    if (changing.current.has(movieId)) return;
    changing.current.add(movieId);
    const show = (saved) => setAccount((a) => ({ ...a, savedIds: withFilm(a.savedIds, movieId, saved) }));
    setError("");
    show(isSaved);
    const { isOk, isLost, status, data } = await sendJson(`/api/watchlist/${movieId}`, { method: isSaved ? "PUT" : "DELETE" });
    changing.current.delete(movieId);
    if (isOk) return;
    if (status === 401) await refresh();
    setError(isLost ? "Couldn't reach the site, so your watchlist may not have changed. Try again." : data.error || "Couldn't change your watchlist. Try again.");
    show(!isSaved);
  }, [refresh]);

  const value = useMemo(() => ({ ...account, refresh, retry, setSaved }), [account, refresh, retry, setSaved]);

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
