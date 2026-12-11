"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { checkRiddle } from "@/app/post-credits/riddle-actions";

// The answer box. Wrong answers get a snarky line, never a clue.
export function RiddleForm({ door, riddleId }) {
  const router = useRouter();
  const [guess, setGuess] = useState("");
  const [line, setLine] = useState(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event) {
    event.preventDefault();
    if (!guess.trim()) return;
    startTransition(async () => {
      const result = await checkRiddle(door, riddleId, guess, line);
      if (result.isCorrect) {
        router.refresh();
        return;
      }
      setLine(result.line);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <label htmlFor="riddle-guess" className="text-sm text-muted-foreground">
        Which movie is it?
      </label>
      <div className="flex gap-2">
        <Input
          id="riddle-guess"
          value={guess}
          maxLength={120}
          autoComplete="off"
          onChange={(event) => setGuess(event.target.value)}
          aria-invalid={Boolean(line)}
          aria-describedby={line ? "riddle-line" : undefined}
        />
        <Button type="submit" disabled={isPending || !guess.trim()}>
          {isPending ? "…" : "Guess"}
        </Button>
      </div>
      <p id="riddle-line" aria-live="polite" className="min-h-6 text-sm text-destructive">
        {line}
      </p>
    </form>
  );
}
