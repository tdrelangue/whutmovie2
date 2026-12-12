import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slugify";
import { getPickerItems } from "@/lib/admin-queries";
import { GroupEditor } from "@/components/admin/group-editor";
import { ConfirmForm } from "@/components/admin/kit/confirm-form";
import { ChangeAddress } from "@/components/admin/kit/change-address";
import { Notice } from "@/components/admin/kit/notice";
import { changeGroupSlug, deleteGroup, saveGroup } from "../actions";

export const metadata = { title: "Edit group · WhutMovie admin" };

const MESSAGES = {
  "1": "Saved.",
  new: "Group created. Use it as a pick in a category whose picks are movie groups.",
  slug: "Address changed.",
  "error:slug-taken": "Another group already uses that address. Nothing changed.",
  "error:slug-empty": "The new address was empty. Nothing changed.",
};

async function getGroup(id) {
  return prisma.movieGroup.findUnique({
    where: { id },
    include: {
      members: { orderBy: { order: "asc" }, include: { movie: { select: { id: true, title: true, year: true, posterUrl: true } } } },
      categoryGroups: { select: { category: { select: { title: true } } } },
    },
  });
}

export default async function EditGroupPage({ params, searchParams }) {
  await requireAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [group, items] = await Promise.all([getGroup(id), getPickerItems()]);
  if (!group) notFound();

  const usedIn = group.categoryGroups.map((c) => c.category.title);
  const editorGroup = {
    id: group.id, title: group.title, description: group.description,
    members: group.members.map((m) => ({ movieId: m.movieId, title: m.movie.title, year: m.movie.year, posterUrl: m.movie.posterUrl, spoilerHidden: m.spoilerHidden })),
  };

  return (
    <>
      <Link className="crumb" href="/admin/groups">← Groups</Link>
      <div className="page-head">
        <div><h1>{group.title}</h1><p className="sub">Used in: {usedIn.join(", ") || "no category yet"}</p></div>
        <Link className="btn btn-ghost" href={`/groups/${group.slug}`} target="_blank">View on site ↗</Link>
      </div>
      <Notice searchParams={query} messages={MESSAGES} />
      <div className="grid-2">
        <GroupEditor action={saveGroup} group={editorGroup} movies={items.movies} />
        <div className="stack">
          <section className="panel" aria-labelledby="addr-h">
            <h2 id="addr-h">Page address</h2>
            <ChangeAddress action={changeGroupSlug} id={group.id} basePath="/groups" slug={group.slug} suggestion={slugify(group.title)} />
          </section>
          <section className="panel danger-zone" aria-labelledby="del-h">
            <h2 id="del-h">Delete this group</h2>
            <p className="small muted">The films stay in your library.</p>
            <ConfirmForm action={deleteGroup} fields={{ id: group.id }} trigger="Delete group…" title={`Delete “${group.title}”?`} body="There's no undo."
              list={usedIn.length ? usedIn.map((c) => `It disappears from ${c}`) : ["No category uses it."]} typeToConfirm="DELETE" confirmLabel="Delete for good" />
          </section>
        </div>
      </div>
    </>
  );
}
