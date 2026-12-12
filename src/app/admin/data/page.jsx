import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ImportPanel } from "@/components/admin/import-panel";

export const metadata = { title: "Backup & import · WhutMovie admin" };

async function getCounts() {
  const [movies, categories, groups, genres, riddles, links] = await Promise.all([
    prisma.movie.count(), prisma.category.count(), prisma.movieGroup.count(), prisma.genre.count(), prisma.qpubRiddle.count(),
    prisma.streamingLink.count({ where: { source: "MANUAL" } }),
  ]);
  return [
    ["Films", `${movies} · title, year, runtime, your take, synopsis, TMDB ID, poster, genres`],
    ["Categories", `${categories} · title, intro, type, picks, honorable mentions, angle labels`],
    ["Movie groups", `${groups} · films in order, spoiler settings`],
    ["Genres", String(genres)],
    ["Streaming links you added by hand", `${links} · TMDB links come back with the next sync`],
    ["Easter-egg riddles", `${riddles} · text and answers. Keep the file private.`],
  ];
}

export default async function DataPage() {
  await requireAdmin();
  const included = await getCounts();
  return (
    <>
      <div className="page-head"><div><h1>Backup &amp; import</h1><p className="sub">Keep a copy of your content, or add many films at once.</p></div></div>
      <section className="panel" aria-labelledby="backup-h">
        <div className="panel-head">
          <div><h2 id="backup-h">Backup</h2><p>One file with everything needed to rebuild the site's content.</p></div>
          <a className="btn btn-primary" href="/api/admin/export">Download backup</a>
        </div>
        <table className="list"><tbody>
          {included.map(([k, v]) => <tr key={k}><td><span className="pill ok">{k}</span></td><td className="small muted">{v}</td></tr>)}
        </tbody></table>
        <p className="small muted" style={{ margin: "10px 0 0" }}>Not included: admin accounts and game saves (they belong to people, not content).</p>
      </section>
      <section className="panel" aria-labelledby="import-h">
        <div className="panel-head"><div><h2 id="import-h">Import</h2><p>Same format as the backup (old exports work too). Adds and updates; never deletes a film, category or group. A category in the file gets exactly the picks the file lists.</p></div></div>
        <ImportPanel />
      </section>
    </>
  );
}
