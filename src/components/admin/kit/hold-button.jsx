"use client";

import { useEffect, useRef, useState } from "react";
import { SubmitButton } from "./submit-button";

const HOLD_MS = 1200;
const SHORT_PRESS_MS = 300;

/**
 * Fills up while it's held, and only a full hold calls `onHold`. Letting go
 * early drains it and does nothing. Not everyone can hold a button, so a short
 * press or the keyboard calls `onPress` instead: ask for confirmation there.
 */
export function HoldButton({ onHold, onPress, children, ...props }) {
  const [isHolding, setIsHolding] = useState(false);
  const timer = useRef(null);
  const pressedAt = useRef(null); // null when the press came from the keyboard

  useEffect(() => () => clearTimeout(timer.current), []);

  function cancel() {
    clearTimeout(timer.current);
    setIsHolding(false);
  }

  function handlePointerDown(event) {
    if (event.button !== 0 || props.isBusy) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); // so a finger can slide off
    pressedAt.current = Date.now();
    setIsHolding(true);
    timer.current = setTimeout(() => {
      setIsHolding(false);
      navigator.vibrate?.(10);
      onHold();
    }, HOLD_MS);
  }

  function handleClick(event) {
    const isShort = event.detail === 0 || pressedAt.current === null || Date.now() - pressedAt.current < SHORT_PRESS_MS;
    pressedAt.current = null;
    if (isShort) onPress();
  }

  return (
    <SubmitButton {...props} type="button" className={`${props.className} hold`} style={{ "--hold-ms": `${HOLD_MS}ms` }}
      data-holding={isHolding || undefined} onClick={handleClick} onPointerDown={handlePointerDown}
      onPointerUp={cancel} onPointerLeave={cancel} onPointerCancel={cancel} onBlur={cancel}
      onContextMenu={(event) => event.preventDefault()}>
      {children}
      <span className="fill" aria-hidden="true" />
    </SubmitButton>
  );
}
