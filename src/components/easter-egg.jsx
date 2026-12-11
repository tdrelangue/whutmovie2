"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

const EGG_COOKIE = "qpub_egg";

function readIsUnlocked() {
  const entry = document.cookie.split("; ").find((part) => part.startsWith(`${EGG_COOKIE}=`));
  return Boolean(entry?.split("=")[1]?.split(".").includes("final"));
}

const subscribeNever = () => () => {};

// Shown on the homepage once all three riddles are solved on this browser.
export function GameShortcut() {
  const isUnlocked = useSyncExternalStore(subscribeNever, readIsUnlocked, () => false);
  if (!isUnlocked) return null;
  return (
    <Button asChild variant="outline" size="lg">
      <Link href="/post-credits">🍺 Question pour une Boisson</Link>
    </Button>
  );
}

// Looks like decoration. It isn't.
export function EggLink({ href, label, children }) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="inline-block no-underline transition-transform duration-200 hover:rotate-12 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
    >
      {children}
    </Link>
  );
}
