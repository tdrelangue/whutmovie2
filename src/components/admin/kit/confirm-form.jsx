"use client";

import { useId, useRef, useState } from "react";
import { HoldButton } from "./hold-button";
import { Result } from "./result";
import { SubmitButton } from "./submit-button";
import { useAnswer } from "./use-answer";

/**
 * A button that asks before running a destructive server action.
 * The dialog says what will happen and, for big changes, asks the admin to
 * type a word first. `fields` become hidden inputs sent with the action.
 * It closes once the change is made; a refusal is explained inside it.
 * With `holdLabel`, holding the button down does it at once, without the
 * dialog; a short press or the keyboard still opens it.
 */
export function ConfirmForm({
  action, fields = {}, trigger, triggerClassName = "btn btn-danger btn-sm",
  title, body, list = [], confirmLabel = "Delete", typeToConfirm = null, holdLabel = null,
}) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const formRef = useRef(null);
  const [isByHold, setIsByHold] = useState(false);
  const [typed, setTyped] = useState("");
  const { answer, isBusy, dismiss, form } = useAnswer(action, { onAnswer: (a) => !a.error && dialogRef.current?.close() });
  const isBlocked = Boolean(typeToConfirm) && typed.trim().toUpperCase() !== typeToConfirm;

  function handleHold() {
    dismiss();
    setIsByHold(true);
    formRef.current?.requestSubmit();
  }

  function open() {
    setIsByHold(false);
    setTyped("");
    dismiss();
    dialogRef.current?.showModal();
  }

  return (
    <>
      {holdLabel ? (
        <>
          <HoldButton className={triggerClassName} busyLabel="Deleting…" isBusy={isBusy && isByHold} onHold={handleHold} onPress={open}>{holdLabel}</HoldButton>
          <Result answer={isByHold && answer?.error ? answer : null} className="below" />
        </>
      ) : <button type="button" className={triggerClassName} onClick={open}>{trigger}</button>}
      <dialog ref={dialogRef} aria-labelledby={titleId}>
        <form ref={formRef} {...form}>
          {Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <h2 id={titleId}>{title}</h2>
          {body && <p>{body}</p>}
          {list.length > 0 && <ul>{list.map((item) => <li key={item}>{item}</li>)}</ul>}
          {typeToConfirm && (
            <label className="field">
              <span className="label">Type {typeToConfirm} to confirm</span>
              <input type="text" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
            </label>
          )}
          <Result answer={answer?.error && !isByHold ? answer : null} />
          <div className="actions">
            <button type="button" className="btn" onClick={() => dialogRef.current?.close()} autoFocus>Cancel</button>
            <SubmitButton className="btn btn-danger-solid" busyLabel="Working…" disabled={isBlocked}>{confirmLabel}</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}
