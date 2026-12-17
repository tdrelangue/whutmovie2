"use client";

import { useRef, useState } from "react";
import { Result } from "@/components/admin/kit/result";
import { SubmitButton } from "@/components/admin/kit/submit-button";
import { useAnswer } from "@/components/admin/kit/use-answer";
import { addRiddle, removeRiddle, saveRiddle } from "./actions";

function RiddleFields({ idPrefix, riddle, onEdit }) {
  return (
    <>
      <div className="field">
        <label htmlFor={`${idPrefix}-text`}>Riddle</label>
        <textarea id={`${idPrefix}-text`} name="text" required maxLength={1000} rows={3} defaultValue={riddle?.text} onInput={onEdit} />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-answers`}>Accepted answers</label>
        <textarea id={`${idPrefix}-answers`} name="answers" required rows={3} defaultValue={riddle?.answers.join("\n")} onInput={onEdit} aria-describedby={`${idPrefix}-answers-help`} />
        <div id={`${idPrefix}-answers-help`} className="hint">
          One title per line, e.g. the English and the French title. Case, accents, a leading &quot;the&quot; and small typos don&apos;t matter.
        </div>
      </div>
    </>
  );
}

function DeleteRiddle({ riddle, number }) {
  const ref = useRef(null);
  const { answer, dismiss, form } = useAnswer((formData) => removeRiddle(null, formData));

  function open() {
    dismiss();
    ref.current?.showModal();
  }

  return (
    <>
      <button type="button" className="btn btn-sm btn-ghost" onClick={open}>Delete…<span className="sr-only"> riddle {number}</span></button>
      <dialog ref={ref} aria-labelledby={`del-${riddle.id}`}>
        <form {...form}>
          <input type="hidden" name="id" value={riddle.id} />
          <h2 id={`del-${riddle.id}`}>Delete riddle {number}?</h2>
          <p>Players can no longer get it. There&apos;s no undo.</p>
          <Result answer={answer} />
          <div className="actions">
            <button type="button" className="btn" onClick={() => ref.current?.close()} autoFocus>Cancel</button>
            <SubmitButton className="btn btn-danger-solid" busyLabel="Deleting…">Delete riddle</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}

// One existing riddle: edit it in place, or delete it.
export function RiddleEditForm({ riddle, number }) {
  const [isChanged, setIsChanged] = useState(false);
  const { answer, form } = useAnswer((formData) => saveRiddle(null, formData), { onAnswer: (a) => !a.error && setIsChanged(false) });
  return (
    <div className="panel">
      <form {...form}>
        <input type="hidden" name="id" value={riddle.id} />
        <input type="hidden" name="door" value={riddle.door} />
        <div className="panel-head">
          <h3>Riddle {number}</h3>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <SubmitButton className="btn btn-sm btn-primary" doneLabel="Saved" isDone={Boolean(answer?.ok)} disabled={!isChanged}>Save</SubmitButton>
          </div>
        </div>
        <RiddleFields idPrefix={`r-${riddle.id}`} riddle={riddle} onEdit={() => setIsChanged(true)} />
        <Result answer={answer} />
      </form>
      <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "flex-end" }}>
        <DeleteRiddle riddle={riddle} number={number} />
      </div>
    </div>
  );
}

// A new riddle for one door. Empty again after a successful add.
export function RiddleAddForm({ door }) {
  const formRef = useRef(null);
  const { answer, form } = useAnswer((formData) => addRiddle(null, formData), { onAnswer: (a) => !a.error && formRef.current?.reset() });
  return (
    <form ref={formRef} {...form} className="panel" style={{ borderStyle: "dashed" }}>
      <h3 style={{ marginBottom: 10 }}>Add a riddle to this door</h3>
      <input type="hidden" name="door" value={door} />
      <RiddleFields idPrefix={`new-${door}`} />
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <SubmitButton className="btn btn-primary btn-sm" busyLabel="Adding…" doneLabel="Added" isDone={Boolean(answer?.ok)}>Add riddle</SubmitButton>
        <Result answer={answer} />
      </div>
    </form>
  );
}

/** One tab per door, so the page isn't 15 riddles long. */
export function RiddleTabs({ doors }) {
  const [current, setCurrent] = useState(doors[0].id);
  const door = doors.find((d) => d.id === current);
  return (
    <>
      <div className="tabs" role="tablist" aria-label="Doors">
        {doors.map((d) => (
          <button key={d.id} type="button" role="tab" id={`tab-${d.id}`} aria-selected={d.id === current} aria-controls="door-panel" onClick={() => setCurrent(d.id)}>
            {d.title} <span className="muted">({d.riddles.length})</span>
          </button>
        ))}
      </div>
      <div role="tabpanel" id="door-panel" aria-labelledby={`tab-${current}`}>
        <p className="small muted" style={{ margin: "0 0 12px" }}>{door.hint}</p>
        <div className="stack">
          {door.riddles.map((r, i) => <RiddleEditForm key={r.id} riddle={r} number={i + 1} />)}
          <RiddleAddForm key={door.id} door={door.id} />
        </div>
      </div>
    </>
  );
}
