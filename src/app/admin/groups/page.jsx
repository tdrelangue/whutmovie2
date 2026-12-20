import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { posterAt } from "@/lib/poster";

export const metadata = { title: "Groups · WhutMovie admin" };

async function getGroups() {
  return prisma.movieGroup.findMany({
    orderBy: { title: "asc" },
    select: {
      id: true, title: true,
      members: { orderBy: { order: "asc" }, select: { movie: { select: { title: true, posterUrl: true } } } },
      categoryGroups: { select: { category: { select: { id: true, title: true } } } },
    },
  });
}

function GroupRow({ g }) {
  const href = `/admin/groups/${g.id}`;
  const names = g.members.map((m) => m.movie.title);
  return (
    <tr>
      <td className="picks"><div className="poster-strip">{g.members.slice(0, 4).map((m, i) => m.movie.posterUrl ? <img key={i} className="thumb" src={posterAt(m.movie.posterUrl, "w92")} alt="" width="34" height="51" /> : <span key={i} className="thumb" />)}</div></td>
      <td><Link className="title" href={href}>{g.title}</Link><div className="small muted">{g.members.length} films · {names.slice(0, 3).join(", ")}{names.length > 3 ? "…" : ""}</div></td>
      <td className="small">{g.categoryGroups.length ? g.categoryGroups.map((c) => <span key={c.category.id} className="tag">{c.category.title}</span>) : <span className="pill warn">Not used</span>}</td>
      <td><Link className="btn btn-sm" href={href}>Edit</Link></td>
    </tr>
  );
}

export default async function GroupsPage({ searchParams }) {
  await requireAdmin();
  const [groups, params] = await Promise.all([getGroups(), searchParams]);
  return (
    <>
      <div className="page-head">
        <div><h1>Groups</h1><p className="sub">Sagas and sets watched together, used as picks in group categories.</p></div>
        <Link className="btn btn-primary" href="/admin/groups/new">+ New group</Link>
      </div>
      {params?.deleted != null && <div className="banner success" role="status"><span aria-hidden="true">✓</span><div><strong>{params.deleted ? `“${params.deleted}” was deleted. Its films are still in your library.` : "It was already deleted."}</strong></div></div>}
      <div className="table-wrap">
        <table className="list">
          <thead><tr><th scope="col">Films</th><th scope="col">Group</th><th scope="col">Used in</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{groups.map((g) => <GroupRow key={g.id} g={g} />)}</tbody>
        </table>
        {groups.length === 0 && <p className="empty-note">No groups yet.</p>}
      </div>
    </>
  );
}
