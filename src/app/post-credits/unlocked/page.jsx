import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { readProgress } from "@/lib/qpub-egg";
import { EGG_METADATA } from "@/qpub/egg/RiddleDoor";

export const metadata = EGG_METADATA;

// The end of the easter egg: the way into the game.
export default async function UnlockedPage() {
  const progress = await readProgress();
  if (!progress.final) redirect("/post-credits/door");

  return (
    <section className="max-w-2xl py-12 space-y-6">
      <p className="text-5xl" aria-hidden="true">🍺🍿🚪</p>
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">You found the secret door.</h1>
      <div className="space-y-4 text-lg text-muted-foreground leading-relaxed">
        <p>
          You had the beer. You had the popcorn. You watched the movie with your friends.
          Now play <em>against</em> them.
        </p>
        <p>
          <strong className="text-foreground">Question pour une Boisson</strong> is a movie quiz.
          Play it for points, or play it as a drinking game. Your liver, your call.
        </p>
      </div>
      <Button asChild size="lg">
        <Link href="/post-credits">Enter</Link>
      </Button>
    </section>
  );
}
