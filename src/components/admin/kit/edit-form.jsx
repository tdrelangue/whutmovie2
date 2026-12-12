"use client";

import { createContext, useActionState, useContext, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

const DirtyContext = createContext(() => {});

// For fields kept in React state (pickers, reorderable lists): call the
// returned function when they change so the save bar knows.
export function useMarkDirty() {
  return useContext(DirtyContext);
}

function SaveButton({ label, isDirty }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary" disabled={pending || !isDirty}>
      {pending ? "Saving…" : label}
    </button>
  );
}

function stateText(isDirty, isNew) {
  if (isNew) return "Fill in the required fields, then save.";
  return isDirty ? "Unsaved changes" : "All changes saved";
}

/**
 * The editing form used on every admin page: one save bar at the bottom,
 * an error banner that says why a save failed (the typed values stay), and
 * a warning before leaving the page with unsaved changes.
 * `action(prevState, formData)` returns `{ error }` or redirects on success.
 */
export function EditForm({ action, saveLabel = "Save changes", isNew = false, children, className }) {
  const [state, formAction] = useActionState(action, null);
  const [isDirty, setIsDirty] = useState(isNew);
  const formRef = useRef(null);
  const isLeavingRef = useRef(false);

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

  function markDirty() {
    setIsDirty(true);
  }

  return (
    <DirtyContext.Provider value={markDirty}>
    <form ref={formRef} action={formAction} className={className}
      onInput={markDirty} onChange={markDirty} onSubmit={() => { isLeavingRef.current = true; }}>
      {state?.error && (
        <div className="banner error" role="alert">
          <span aria-hidden="true">⚠</span>
          <div><strong>Not saved.</strong><span>{state.error}</span></div>
        </div>
      )}
      {children}
      <div className="savebar">
        <span className={`state${isDirty && !isNew ? " dirty" : ""}`} aria-live="polite">{stateText(isDirty, isNew)}</span>
        <div style={{ display: "flex", gap: 8 }}>
          {!isNew && isDirty && <button type="button" className="btn btn-ghost" onClick={handleDiscard}>Discard</button>}
          <SaveButton label={saveLabel} isDirty={isDirty} />
        </div>
      </div>
    </form>
    </DirtyContext.Provider>
  );
}
