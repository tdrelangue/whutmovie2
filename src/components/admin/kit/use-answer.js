"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { unstable_rethrow } from "next/navigation";

const NO_ANSWER = "The site didn't answer, so this may not be saved. Reload the page to check.";

/** Runs a server action; a lost connection becomes an answer like any other. */
export async function ask(action, formData, lostMessage = NO_ANSWER) {
  try {
    return (await action(formData)) ?? {};
  } catch (error) {
    unstable_rethrow(error);
    return { error: lostMessage };
  }
}

/**
 * A form whose server action answers in place: `{ error }` when refused,
 * anything else when done. Unlike a plain `action={…}`, the fields keep what
 * was typed, a second press does nothing, and a lost connection is reported.
 * Spread `form` on the <form>; `dismiss` hides an answer that no longer applies.
 */
export function useAnswer(action, { lostMessage, onAnswer } = {}) {
  const [dismissed, setDismissed] = useState(null);
  const isLocked = useRef(false); // `isBusy` comes a moment too late for a double press
  const [latest, send, isBusy] = useActionState(async (_prev, formData) => {
    try {
      const answer = await ask(action, formData, lostMessage);
      onAnswer?.(answer);
      return answer;
    } finally {
      isLocked.current = false;
    }
  }, null);

  function handleSubmit(event) {
    event.preventDefault(); // React would empty the fields, even on a refusal
    if (isLocked.current) return;
    isLocked.current = true;
    const formData = new FormData(event.currentTarget);
    startTransition(() => send(formData));
  }

  return {
    answer: latest === dismissed ? null : latest,
    isBusy,
    dismiss: () => setDismissed(latest),
    form: { action: send, onSubmit: handleSubmit }, // `action` covers a press before the page is ready
  };
}
