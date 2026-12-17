"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Result } from "./result";
import { SubmitButton } from "./submit-button";
import { useAnswer } from "./use-answer";

const DirtyContext = createContext(() => {});

// For fields kept in React state (pickers, reorderable lists): call the
// returned function when they change so the save bar knows.
export function useMarkDirty() {
  return useContext(DirtyContext);
}

function stateText(isDirty, isNew) {
  if (isNew) return "Fill in the required fields, then save.";
  return isDirty ? "Unsaved changes" : "All changes saved";
}

/**
 * The editing form used on every admin page: one save bar at the bottom,
 * why a save failed next to the button (the typed values stay), and a
 * warning before leaving the page with unsaved changes.
 * `action(prevState, formData)` returns `{ error }` or redirects on success.
 */
export function EditForm({ action, saveLabel = "Save changes", isNew = false, children, className }) {
  const [isDirty, setIsDirty] = useState(isNew);
  const isLeavingRef = useRef(false);

  const { answer, form } = useAnswer((formData) => action(null, formData), {
    onAnswer: () => { isLeavingRef.current = false; }, // still here: the save was refused
  });

  useEffect(() => {
    if (!isDirty) return undefined;
    const warn = (e) => {
      if (!isLeavingRef.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  // Reload rather than form.reset(): some fields live in React state.
  function handleDiscard() {
    isLeavingRef.current = true;
    window.location.reload();
  }

  function handleSubmit(event) {
    isLeavingRef.current = true;
    form.onSubmit(event);
  }

  function markDirty() {
    setIsDirty(true);
  }

  return (
    <DirtyContext.Provider value={markDirty}>
    <form action={form.action} onSubmit={handleSubmit} className={className} onInput={markDirty} onChange={markDirty}>
      {children}
      <div className="savebar">
        <Result answer={answer?.error ? { error: `Not saved. ${answer.error}` } : null} />
        <span className={`state${isDirty && !isNew ? " dirty" : ""}`} aria-live="polite">{stateText(isDirty, isNew)}</span>
        <div style={{ display: "flex", gap: 8 }}>
          {!isNew && isDirty && <button type="button" className="btn btn-ghost" onClick={handleDiscard}>Discard</button>}
          <SubmitButton className="btn btn-primary" disabled={!isDirty}>{saveLabel}</SubmitButton>
        </div>
      </div>
    </form>
    </DirtyContext.Provider>
  );
}
