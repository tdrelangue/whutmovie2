import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { canTryFinal, readProgress } from "@/lib/qpub-egg";
import { pickRiddle } from "@/lib/qpub-riddles";
import { RiddleForm } from "./RiddleForm";

export const EGG_METADATA = {
  title: "WhutMovie",
  robots: { index: false, follow: false },
};

const DOOR_TEXT = {
  beer: { emoji: "🍺", title: "The beer riddle", done: "Cheers. That's the beer." },
  popcorn: { emoji: "🍿", title: "The popcorn riddle", done: "Correct. Enjoy the popcorn." },
  final: { emoji: "🚪", title: "The last door" },
};

function Frame({ emoji, title, children }) {
  return (
    <section className="max-w-2xl py-12 space-y-8">
      <div className="space-y-2">
        <p className="text-5xl" aria-hidden="true">{emoji}</p>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      </div>
      {children}
    </section>
  );
}

function NextStep({ progress, door }) {
  if (canTryFinal(progress)) {
    return (
      <Button asChild size="lg">
        <Link href="/post-credits/door">A door just opened &rarr;</Link>
      </Button>
    );
  }
  const other = door === "beer" ? { href: "/post-credits/popcorn", label: "Now the 🍿" } : { href: "/post-credits/beer", label: "Now the 🍺" };
  return (
    <Button asChild variant="outline" size="lg">
      <Link href={other.href}>{other.label} &rarr;</Link>
    </Button>
  );
}

// One riddle page of the easter egg: beer, popcorn, or the last door.
export async function RiddleDoor({ door }) {
  const progress = await readProgress();
  const text = DOOR_TEXT[door];

  if (door === "final" && progress.final) redirect("/post-credits/unlocked");
  if (door === "final" && !canTryFinal(progress)) {
    return (
      <Frame emoji="🔒" title="This door is locked.">
        <p className="text-lg text-muted-foreground">You haven&apos;t had your 🍺 and 🍿 yet.</p>
        <Button asChild variant="outline"><Link href="/">Back to the movies</Link></Button>
      </Frame>
    );
  }
  if (door !== "final" && progress[door]) {
    return (
      <Frame emoji={text.emoji} title={text.done}>
        <NextStep progress={progress} door={door} />
      </Frame>
    );
  }

  const riddle = pickRiddle(door);
  return (
    <Frame emoji={text.emoji} title={text.title}>
      <blockquote className="border-l-4 border-primary pl-5 text-xl leading-relaxed">
        {riddle.text}
      </blockquote>
      <RiddleForm door={door} riddleId={riddle.id} />
    </Frame>
  );
}
