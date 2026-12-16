import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { WATCHABLE_IN_FRANCE } from "@/lib/streaming-link";

export const metadata = { title: "Dashboard · WhutMovie admin" };

async function getOverview() {
  const [movies, categories, groupCount, riddles, unreadMessages] = await Promise.all([
    prisma.movie.findMany({ select: { _count: { select: { categories: true, groupMemberships: true } }, streamingLinks: { where: WATCHABLE_IN_FRANCE, select: { id: true }, take: 1 } } }),
    prisma.category.findMany({
      orderBy: { updatedAt: "desc" },
      select: {
        id: true, title: true, categoryType: true, updatedAt: true,
        _count: { select: { assignments: { where: { rank: { not: null } } }, groupAssignments: { where: { rank: { not: null } } } } },
      },
    }),
    prisma.movieGroup.count(),
    prisma.qpubRiddle.groupBy({ by: ["door"], _count: true }),
    prisma.contactMessage.count({ where: { readAt: null } }),
  ]);
  const rankedCount = (c) => (c.categoryType === "GROUPS" ? c._count.groupAssignments : c._count.assignments);
  return {
    movieCount: movies.length,
    orphans: movies.filter((m) => m._count.categories === 0 && m._count.groupMemberships === 0).length,
    noFrance: movies.filter((m) => m.streamingLinks.length === 0).length,
    categories,
    incomplete: categories.filter((c) => rankedCount(c) < 3).map((c) => ({ ...c, ranked: rankedCount(c) })),
    groupCount,
    groupCategories: categories.filter((c) => c.categoryType === "GROUPS").length,
    riddles: Object.fromEntries(riddles.map((r) => [r.door, r._count])),
    unreadMessages,
  };
}

function Tile({ k, v, d, href }) {
  return (
    <Link className="tile" href={href}>
      <div className="k">{k}</div><div className="v">{v}</div><div className="d">{d}</div>
    </Link>
  );
}

function Todo({ text, detail, href, action }) {
  return (
    <li>
      <div><div>{text}</div>{detail && <div className="small muted">{detail}</div>}</div>
      <Link className="btn btn-sm" href={href}>{action}</Link>
    </li>
  );
}

export default async function AdminDashboardPage() {
  await requireAdmin();
  const o = await getOverview();
  const riddleTotal = Object.values(o.riddles).reduce((a, b) => a + b, 0);

  return (
    <>
      <div className="page-head">
        <div><h1>Dashboard</h1><p className="sub">What needs you, then everything else.</p></div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link className="btn" href="/admin/categories/new">+ New category</Link>
          <Link className="btn btn-primary" href="/admin/movies/new">+ Add a movie</Link>
        </div>
      </div>

      <div className="tiles">
        <Tile k="Movies" v={o.movieCount} d={`${o.orphans} not used in any category yet`} href="/admin/movies?filter=orphans" />
        <Tile k="Categories" v={o.categories.length} d={o.incomplete.length ? `${o.incomplete.length} missing picks` : "All have 3 picks"} href="/admin/categories" />
        <Tile k="Groups" v={o.groupCount} d={`Used by ${o.groupCategories} categor${o.groupCategories === 1 ? "y" : "ies"}`} href="/admin/groups" />
        <Tile k="Riddles" v={riddleTotal} d={`🍺 ${o.riddles.beer ?? 0} · 🍿 ${o.riddles.popcorn ?? 0} · last door ${o.riddles.final ?? 0}`} href="/admin/riddles" />
      </div>

      <div className="grid-2">
        <section className="panel" aria-labelledby="todo-h">
          <div className="panel-head"><div><h2 id="todo-h">Needs attention</h2><p>Things visitors would notice.</p></div></div>
          <ul className="todo">
            {o.unreadMessages > 0 && <Todo text={`${o.unreadMessages} unread message${o.unreadMessages > 1 ? "s" : ""}`} detail="Sent through the contact form." href="/admin/messages" action="Read" />}
            {o.incomplete.map((c) => (
              <Todo key={c.id} text={c.title} detail={`Only ${c.ranked} of 3 picks. The public page shows a gap.`} href={`/admin/categories/${c.id}`} action="Add picks" />
            ))}
            {o.orphans > 0 && <Todo text={`${o.orphans} films aren't in any category or group`} detail="They only appear in the Movies list." href="/admin/movies?filter=orphans" action="Review" />}
            {o.noFrance > 0 && <Todo text={`${o.noFrance} films aren't streaming in France`} detail="Normal for older films; their pages point to JustWatch." href="/admin/movies?filter=nofr" action="See them" />}
            {o.unreadMessages + o.incomplete.length + o.orphans + o.noFrance === 0 && <li className="muted">Nothing. Go watch a film.</li>}
          </ul>
        </section>
        <section className="panel" aria-labelledby="recent-h">
          <h2 id="recent-h">Recently edited</h2>
          <ul className="todo">
            {o.categories.slice(0, 5).map((c) => (
              <li key={c.id}>
                <Link href={`/admin/categories/${c.id}`}>{c.title}</Link>
                <span className="small muted nowrap">{c.updatedAt.toLocaleDateString("en-GB")}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
