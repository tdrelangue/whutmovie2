"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";

function ConfirmSubmit({ label, isBlocked }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-danger-solid" disabled={isBlocked || pending}>
      {pending ? "Working…" : label}
    </button>
  );
}

/**
 * A button that asks before running a destructive server action.
 * The dialog says what will happen and, for big changes, asks the admin to
 * type a word first. `fields` become hidden inputs sent with the action.
 */
export function ConfirmForm({
  action, fields = {}, trigger, triggerClassName = "btn btn-danger btn-sm",
  title, body, list = [], confirmLabel = "Delete", typeToConfirm = null,
}) {
  const dialogRef = useRef(null);
  const [typed, setTyped] = useState("");
  const isBlocked = Boolean(typeToConfirm) && typed !== typeToConfirm;

  function open() {
    setTyped("");
    dialogRef.current?.showModal();
  }

  return (
    <>
      <button type="button" className={triggerClassName} onClick={open}>{trigger}</button>
      <dialog ref={dialogRef} aria-labelledby={`${title}-h`}>
        <form action={action}>
          {Object.entries(fields).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <h2 id={`${title}-h`}>{title}</h2>
          {body && <p>{body}</p>}
          {list.length > 0 && <ul>{list.map((item) => <li key={item}>{item}</li>)}</ul>}
          {typeToConfirm && (
            <label className="field">
              <span className="label">Type {typeToConfirm} to confirm</span>
              <input type="text" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
            </label>
          )}
          <div className="actions">
            <button type="button" className="btn" onClick={() => dialogRef.current?.close()} autoFocus>Cancel</button>
            <ConfirmSubmit label={confirmLabel} isBlocked={isBlocked} />
          </div>
        </form>
      </dialog>
    </>
  );
}
