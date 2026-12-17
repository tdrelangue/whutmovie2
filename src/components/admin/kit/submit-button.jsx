"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

const MORPH_MS = 650; // long enough to see the button become a bar when the reply is instant

// Stays true at least `ms` once it turns on.
function useAtLeast(isOn, ms) {
  const [isHeld, setIsHeld] = useState(false);
  const startedAt = useRef(0);
  if (isOn && !isHeld) setIsHeld(true);

  useEffect(() => {
    if (isOn) startedAt.current = Date.now();
    if (isOn || !isHeld) return undefined;
    const timer = setTimeout(() => setIsHeld(false), Math.max(0, ms - (Date.now() - startedAt.current)));
    return () => clearTimeout(timer);
  }, [isOn, isHeld, ms]);

  return isOn || isHeld;
}

/**
 * The submit button for admin forms. While the server works, the button itself
 * squeezes into a loading bar, and can't be pressed again; then the bar grows
 * back into the button, with a check by `doneLabel` for a moment when `isDone`.
 * It keeps its box throughout, so nothing around it moves. `busyLabel` is for
 * screen readers. `isBusy` is only needed outside the form being sent.
 */
export function SubmitButton({
  children, busyLabel = "Saving…", doneLabel, isBusy = false, isDone = false, disabled = false, className = "btn btn-sm", ...props
}) {
  const { pending } = useFormStatus();
  const isWorking = useAtLeast(pending || isBusy, MORPH_MS);
  const isCelebrating = isDone && !isWorking;

  // Not `disabled` while busy: the button would lose keyboard focus.
  function handleClick(event) {
    if (isWorking) event.preventDefault();
    else props.onClick?.(event);
  }

  return (
    <button type="submit" {...props} className={`${className} btn-submit`} disabled={disabled && !isWorking}
      aria-disabled={isWorking || undefined} onClick={handleClick}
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
