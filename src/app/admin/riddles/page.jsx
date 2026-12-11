import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { listAllRiddles } from "@/lib/qpub-riddle-store";
import { RIDDLE_DOORS } from "@/lib/qpub-riddles";
import { Button } from "@/components/ui/button";
import { RiddleAddForm, RiddleEditForm } from "./riddle-forms";

export const metadata = {
  title: "Riddles - WhutMovie Admin",
};

const DOOR_INFO = {
  beer: { title: "🍺 Beer riddles", hint: "Behind the 🍺 on the homepage. One is picked at random for each visit." },
  popcorn: { title: "🍿 Popcorn riddles", hint: "Behind the 🍿 on the homepage." },
  final: { title: "🚪 Last door riddles", hint: "Behind the logo on the contact page, once both others are solved. Solving it opens the game." },
};

export default async function AdminRiddlesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/admin/login");

  const riddles = await listAllRiddles();

  return (
    <div className="space-y-10">
      <header className="space-y-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin">&larr; Dashboard</Link>
        </Button>
        <h1 className="text-3xl font-bold tracking-tight">Easter-egg riddles</h1>
        <p className="text-muted-foreground">
          The movie riddles that lead to Question pour une Boisson. Each door keeps at least one riddle.
        </p>
      </header>

      {RIDDLE_DOORS.map((door) => {
        const list = riddles.filter((riddle) => riddle.door === door);
        return (
          <section key={door} aria-labelledby={`door-${door}`} className="space-y-4">
            <div>
              <h2 id={`door-${door}`} className="text-xl font-semibold">
                {DOOR_INFO[door].title} <span className="text-muted-foreground font-normal">({list.length})</span>
              </h2>
              <p className="text-sm text-muted-foreground">{DOOR_INFO[door].hint}</p>
            </div>
            {list.map((riddle) => (
              <RiddleEditForm key={`${riddle.id}-${riddle.updatedAt.getTime()}`} riddle={riddle} />
            ))}
            <RiddleAddForm door={door} />
          </section>
        );
      })}
    </div>
  );
}
