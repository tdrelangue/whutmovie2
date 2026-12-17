"use client";

import { useState } from "react";
import { Lock } from "lucide-react";

// The button that was pressed is gone: its place is where to carry on from.
function takeFocus(paragraph) {
  paragraph?.focus();
}

export function SpoilerSummary({ text, hidden, onReveal }) {
  const [revealed, setRevealed] = useState(!hidden);

  if (!text) return null;

  function handleReveal() {
    setRevealed(true);
    onReveal?.();
  }

  if (revealed) {
    return (
      <p ref={hidden ? takeFocus : undefined} tabIndex={hidden ? -1 : undefined} className="text-sm text-muted-foreground line-clamp-3 mb-3 outline-none">
        {text}
      </p>
    );
  }

  return (
    <div className="relative mb-3">
      <p
        className="text-sm text-muted-foreground line-clamp-3 blur-sm select-none"
        aria-hidden="true"
      >
        {text}
      </p>
      <button
        type="button"
        onClick={handleReveal}
        className="absolute inset-0 flex items-center justify-center gap-1.5 text-xs font-medium bg-background/80 rounded-md hover:bg-background/95 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Lock className="size-3.5" aria-hidden="true" /> Reveal summary (spoiler)
      </button>
    </div>
  );
}
