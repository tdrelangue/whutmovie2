"use client";

import { useState } from "react";
import { Result } from "@/components/admin/kit/result";
import { SubmitButton } from "@/components/admin/kit/submit-button";
import { useAnswer } from "@/components/admin/kit/use-answer";

/**
 * Adds the film to a category. When the chosen rank is taken, it says who
 * is there and that they move to the honorable mentions.
 * `categories`: `{ id, title, holders: { 1: "Title", 2: …, 3: … } }`.
 */
export function PlaceInCategory({ action, movieId, categories }) {
  const [categoryId, setCategoryId] = useState("");
  const [rank, setRank] = useState("");
  const { answer, form } = useAnswer(action, { onAnswer: (a) => !a.error && clear() });
  const category = categories.find((c) => c.id === categoryId);
  const holder = category && rank ? category.holders[rank] : null;

  function clear() {
    setCategoryId("");
    setRank("");
  }

  return (
    <form {...form} style={{ display: "grid", gap: 8, marginTop: 6 }}>
      <input type="hidden" name="movieId" value={movieId} />
      <select name="categoryId" aria-label="Category" required value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
        <option value="">Choose a category…</option>
        {categories.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
      </select>
      <select name="rank" aria-label="Place" value={rank} onChange={(e) => setRank(e.target.value)}>
        <option value="">Honorable mention</option>
        <option value="1">#1</option>
        <option value="2">#2</option>
        <option value="3">#3</option>
      </select>
      {holder && <p className="small" style={{ color: "var(--a-warn)", margin: 0 }} aria-live="polite">#{rank} is {holder} today. {holder} moves to the honorable mentions.</p>}
      <SubmitButton busyLabel="Adding…" doneLabel="Added" isDone={Boolean(answer?.ok)}>Add to category</SubmitButton>
      <Result answer={answer} />
    </form>
  );
}
