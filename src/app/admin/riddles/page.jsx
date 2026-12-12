import { requireAdmin } from "@/lib/auth";
import { listAllRiddles } from "@/lib/qpub-riddle-store";
import { RIDDLE_DOORS } from "@/lib/qpub-riddles";
import { RiddleTabs } from "./riddle-forms";

export const metadata = { title: "Riddles · WhutMovie admin" };

const DOOR_INFO = {
  beer: { title: "🍺 Beer door", hint: "Behind the 🍺 on the homepage. A player gets one at random. Each door keeps at least one riddle." },
  popcorn: { title: "🍿 Popcorn door", hint: "Behind the 🍿 on the homepage. A player gets one at random." },
  final: { title: "🚪 Last door", hint: "Behind the logo on the contact page, once both others are solved. Solving it opens the game." },
};

export default async function AdminRiddlesPage() {
  await requireAdmin();
  const riddles = await listAllRiddles();
  const doors = RIDDLE_DOORS.map((door) => ({
    id: door,
    ...DOOR_INFO[door],
    riddles: riddles.filter((r) => r.door === door).map((r) => ({ ...r, updatedAt: r.updatedAt.getTime() })),
  }));
  return (
    <>
      <div className="page-head"><div><h1>Riddles</h1><p className="sub">The easter egg. No hints, ever.</p></div></div>
      <RiddleTabs doors={doors} />
    </>
  );
}
