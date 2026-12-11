"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

const EGG_COOKIE = "qpub_egg";

function readDoors() {
  const entry = document.cookie.split("; ").find((part) => part.startsWith(`${EGG_COOKIE}=`));
  return entry?.split("=")[1] ?? "";
}

const hasDoors = (doors, wanted) => wanted.every((door) => doors.split(".").includes(door));
const subscribeNever = () => () => {};
// The pages stay static: the cookie is read in the browser after load.
const useDoors = () => useSyncExternalStore(subscribeNever, readDoors, () => "");

// Shown on the homepage once all three riddles are solved on this browser.
export function GameShortcut() {
  const isUnlocked = hasDoors(useDoors(), ["final"]);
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

// On the contact page, once the 🍺 and the 🍿 riddles are both solved: a
// small WhutMovie logo, the only way to the last riddle.
export function ContactDoor() {
  const isOpen = hasDoors(useDoors(), ["beer", "popcorn"]);
  if (!isOpen) return null;
  return (
    <div className="flex justify-center pt-6">
      <Link
        href="/post-credits/door"
        aria-label="WhutMovie"
        className="inline-block rounded-sm text-muted-foreground transition-transform duration-200 hover:scale-110 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transform-none"
      >
        <span
          aria-hidden="true"
          className="block h-8 w-11 bg-current"
          style={{ mask: "url(/icon.svg) center / contain no-repeat", WebkitMask: "url(/icon.svg) center / contain no-repeat" }}
        />
      </Link>
    </div>
  );
}
