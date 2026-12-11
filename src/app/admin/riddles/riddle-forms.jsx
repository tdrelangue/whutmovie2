"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { addRiddle, removeRiddle, saveRiddle } from "./actions";

function Feedback({ state }) {
  if (!state) return null;
  if (state.error) return <p role="alert" className="text-sm text-destructive">{state.error}</p>;
  return <p role="status" className="text-sm text-muted-foreground">{state.ok}</p>;
}

// values: what was typed, when the server refused it; otherwise the riddle.
function RiddleFields({ idPrefix, riddle, values }) {
  const text = values?.text ?? riddle?.text;
  const answers = values?.answers ?? riddle?.answers.join("\n");
  return (
    <>
      <div className="space-y-1">
        <label htmlFor={`${idPrefix}-text`} className="text-sm font-medium">Riddle</label>
        <Textarea id={`${idPrefix}-text`} name="text" required maxLength={1000} rows={3} defaultValue={text} />
      </div>
      <div className="space-y-1">
        <label htmlFor={`${idPrefix}-answers`} className="text-sm font-medium">Accepted answers</label>
        <Textarea
          id={`${idPrefix}-answers`}
          name="answers"
          required
          rows={3}
          defaultValue={answers}
          aria-describedby={`${idPrefix}-answers-help`}
        />
        <p id={`${idPrefix}-answers-help`} className="text-xs text-muted-foreground">
          One title per line, e.g. the English and the French title. Case, accents, a leading &quot;the&quot; and small typos don&apos;t matter.
        </p>
      </div>
    </>
  );
}

// One existing riddle: edit it in place, or delete it.
export function RiddleEditForm({ riddle }) {
  const [saved, save, isSaving] = useActionState(saveRiddle, null);
  const [removed, remove, isRemoving] = useActionState(removeRiddle, null);

  function confirmDelete(event) {
    if (!window.confirm("Delete this riddle? This can't be undone.")) event.preventDefault();
  }

  return (
    <div className="space-y-3 rounded-lg border border-border p-4">
      <form action={save} key={saved?.stamp ?? "edit"} className="space-y-3">
        <input type="hidden" name="id" value={riddle.id} />
        <input type="hidden" name="door" value={riddle.door} />
        <RiddleFields idPrefix={`r-${riddle.id}`} riddle={riddle} values={saved?.values} />
        <div className="flex items-center gap-3">
          <Button type="submit" size="sm" disabled={isSaving}>{isSaving ? "Saving…" : "Save"}</Button>
          <Feedback state={saved} />
        </div>
      </form>
      <form action={remove} onSubmit={confirmDelete} className="flex items-center gap-3">
        <input type="hidden" name="id" value={riddle.id} />
        <Button type="submit" variant="outline" size="sm" disabled={isRemoving}>
          {isRemoving ? "Deleting…" : "Delete"}
        </Button>
        <Feedback state={removed} />
      </form>
    </div>
  );
}

// A new riddle for one door. Empty again after a successful add.
export function RiddleAddForm({ door }) {
  const [added, add, isAdding] = useActionState(addRiddle, null);
  return (
    <form action={add} key={added?.stamp ?? "add"} className="space-y-3 rounded-lg border border-dashed border-border p-4">
      <input type="hidden" name="door" value={door} />
      <RiddleFields idPrefix={`new-${door}`} values={added?.values} />
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" variant="secondary" disabled={isAdding}>{isAdding ? "Adding…" : "Add riddle"}</Button>
        <Feedback state={added} />
      </div>
    </form>
  );
}
