"use client";

import { useActionState, useRef, useState } from "react";
import { addRiddle, removeRiddle, saveRiddle } from "./actions";

function Feedback({ state }) {
  if (!state) return null;
  if (state.error) return <p role="alert" className="small" style={{ color: "var(--a-danger)", margin: 0 }}>{state.error}</p>;
  return <p role="status" className="small muted" style={{ margin: 0 }}>{state.ok}</p>;
}

// values: what was typed, when the server refused it; otherwise the riddle.
function RiddleFields({ idPrefix, riddle, values, onEdit }) {
  const text = values?.text ?? riddle?.text;
  const answers = values?.answers ?? riddle?.answers.join("\n");
  return (
    <>
      <div className="field">
        <label htmlFor={`${idPrefix}-text`}>Riddle</label>
        <textarea id={`${idPrefix}-text`} name="text" required maxLength={1000} rows={3} defaultValue={text} onInput={onEdit} />
      </div>
      <div className="field">
        <label htmlFor={`${idPrefix}-answers`}>Accepted answers</label>
        <textarea id={`${idPrefix}-answers`} name="answers" required rows={3} defaultValue={answers} onInput={onEdit} aria-describedby={`${idPrefix}-answers-help`} />
        <div id={`${idPrefix}-answers-help`} className="hint">
          One title per line, e.g. the English and the French title. Case, accents, a leading &quot;the&quot; and small typos don&apos;t matter.
        </div>
      </div>
    </>
  );
}

function DeleteRiddle({ riddle, number }) {
  const [removed, remove, isRemoving] = useActionState(removeRiddle, null);
  const ref = useRef(null);
  return (
    <>
      <button type="button" className="btn btn-sm btn-ghost" onClick={() => ref.current?.showModal()}>Delete…</button>
      <Feedback state={removed} />
      <dialog ref={ref} aria-labelledby={`del-${riddle.id}`}>
        <form action={remove} onSubmit={() => ref.current?.close()}>
          <input type="hidden" name="id" value={riddle.id} />
          <h2 id={`del-${riddle.id}`}>Delete riddle {number}?</h2>
          <p>Players can no longer get it. There&apos;s no undo.</p>
          <div className="actions">
            <button type="button" className="btn" onClick={() => ref.current?.close()} autoFocus>Cancel</button>
            <button type="submit" className="btn btn-danger-solid" disabled={isRemoving}>Delete riddle</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

// One existing riddle: edit it in place, or delete it.
export function RiddleEditForm({ riddle, number }) {
  const [saved, save, isSaving] = useActionState(saveRiddle, null);
  const [isChanged, setIsChanged] = useState(false);
  return (
    <div className="panel">
      <form action={save} key={saved?.stamp ?? "edit"} onSubmit={() => setIsChanged(false)}>
        <input type="hidden" name="id" value={riddle.id} />
        <input type="hidden" name="door" value={riddle.door} />
        <div className="panel-head">
          <h3>Riddle {number}</h3>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <button type="submit" className="btn btn-sm btn-primary" disabled={isSaving || !isChanged}>{isSaving ? "Saving…" : "Save"}</button>
          </div>
        </div>
        <RiddleFields idPrefix={`r-${riddle.id}`} riddle={riddle} values={saved?.values} onEdit={() => setIsChanged(true)} />
        <Feedback state={saved} />
      </form>
      <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "flex-end" }}>
        <DeleteRiddle riddle={riddle} number={number} />
      </div>
    </div>
  );
}

// A new riddle for one door. Empty again after a successful add.
export function RiddleAddForm({ door }) {
  const [added, add, isAdding] = useActionState(addRiddle, null);
  return (
    <form action={add} key={added?.stamp ?? "add"} className="panel" style={{ borderStyle: "dashed" }}>
      <h3 style={{ marginBottom: 10 }}>Add a riddle to this door</h3>
      <input type="hidden" name="door" value={door} />
      <RiddleFields idPrefix={`new-${door}`} values={added?.values} />
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button type="submit" className="btn btn-primary btn-sm" disabled={isAdding}>{isAdding ? "Adding…" : "Add riddle"}</button>
        <Feedback state={added} />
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
          {door.riddles.map((r, i) => <RiddleEditForm key={`${r.id}-${r.updatedAt}`} riddle={r} number={i + 1} />)}
          <RiddleAddForm door={door.id} />
        </div>
      </div>
    </>
  );
}
