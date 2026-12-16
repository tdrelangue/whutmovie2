"use client";

import { useFormStatus } from "react-dom";

/**
 * The submit button for admin forms. While the server works, the button thins
 * into a moving bar under the words, and can't be pressed again; then it turns
 * back into a button that draws a check by `doneLabel` for a moment when `isDone`.
 * All labels share one grid cell, so the button never changes size.
 * `isBusy` is only needed by forms that don't submit through `action`.
 */
export function SubmitButton({
  children, busyLabel = "Saving…", doneLabel, isBusy = false, isDone = false, disabled = false, className = "btn btn-sm",
}) {
  const { pending } = useFormStatus();
  const isWorking = pending || isBusy;
  const isCelebrating = isDone && !isWorking;
  return (
    <button type="submit" className={`${className} btn-submit`} disabled={disabled || isWorking}
      data-busy={isWorking || undefined} data-done={isCelebrating || undefined}>
      <span className="label-idle">{children}</span>
      <span className="label-busy">{busyLabel}</span>
      {doneLabel && (
        <span className="label-done">
          <svg className="check" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5 6.5 12 13 4.5" pathLength="1" /></svg>
          {doneLabel}
        </span>
      )}
      <span className="bar" aria-hidden="true" />
    </button>
  );
}
