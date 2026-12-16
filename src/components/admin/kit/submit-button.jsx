"use client";

import { useFormStatus } from "react-dom";

/**
 * The submit button for admin forms. From the click until the server answers
 * it spins, says what it's doing and can't be pressed again.
 * `isBusy` is only needed by forms that don't submit through `action`.
 */
export function SubmitButton({ children, busyLabel = "Saving…", isBusy = false, disabled = false, className = "btn btn-sm" }) {
  const { pending } = useFormStatus();
  const isWorking = pending || isBusy;
  return (
    <button type="submit" className={className} disabled={disabled || isWorking} data-busy={isWorking || undefined}>
      {isWorking && <span className="spinner" aria-hidden="true" />}
      {isWorking ? busyLabel : children}
    </button>
  );
}
