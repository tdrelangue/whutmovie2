import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slugify";
import { getPickerItems } from "@/lib/admin-queries";
import { CategoryEditor } from "@/components/admin/category-editor";
import { ConfirmForm } from "@/components/admin/kit/confirm-form";
import { ChangeAddress } from "@/components/admin/kit/change-address";
import { Notice } from "@/components/admin/kit/notice";
import { changeCategorySlug, deleteCategory, saveCategory } from "../actions";

export const metadata = { title: "Edit category · WhutMovie admin" };

const MESSAGES = {
  "1": "Saved.",
  new: "Category created.",
  slug: "Address changed.",
  "error:slug-taken": "Another category already uses that address. Nothing changed.",
  "error:slug-empty": "The new address was empty. Nothing changed.",
};

const byRank = [{ isHonorableMention: "asc" }, { rank: "asc" }];

async function getCategory(id) {
  return prisma.category.findUnique({
    where: { id },
    include: {
      assignments: { orderBy: byRank, include: { movie: { select: { id: true, title: true, year: true, posterUrl: true } } } },
      groupAssignments: { orderBy: byRank, include: { group: { select: { id: true, title: true, members: { take: 1, orderBy: { order: "asc" }, select: { movie: { select: { posterUrl: true } } } } } } } },
    },
  });
}

function toEditorPicks(category) {
  return {
    moviePicks: category.assignments.map((a) => ({ itemId: a.movieId, rank: a.rank, angleLabel: a.angleLabel ?? "", title: a.movie.title, year: a.movie.year, posterUrl: a.movie.posterUrl })),
    groupPicks: category.groupAssignments.map((a) => ({ itemId: a.groupId, rank: a.rank, angleLabel: a.angleLabel ?? "", title: a.group.title, posterUrl: a.group.members[0]?.movie.posterUrl ?? null })),
  };
}

export default async function EditCategoryPage({ params, searchParams }) {
  await requireAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [category, items] = await Promise.all([getCategory(id), getPickerItems()]);
  if (!category) notFound();

  const editorCategory = { id: category.id, title: category.title, description: category.description, categoryType: category.categoryType, ...toEditorPicks(category) };
  const picks = category.categoryType === "GROUPS" ? category.groupAssignments : category.assignments;
  const ranked = picks.filter((p) => p.rank).length;

  return (
    <>
      <Link className="crumb" href="/admin/categories">← Categories</Link>
      <div className="page-head">
        <div><h1>{category.title}</h1><p className="sub">Everything here saves together.</p></div>
        <Link className="btn btn-ghost" href={`/categories/${category.slug}`} target="_blank">View on site ↗</Link>
      </div>
      <Notice searchParams={query} messages={MESSAGES} />
      <div className="grid-2">
        <CategoryEditor action={saveCategory} category={editorCategory} movies={items.movies} groups={items.groups} />
        <div className="stack">
          <section className="panel" aria-labelledby="addr-h">
            <h2 id="addr-h">Page address</h2>
            <ChangeAddress action={changeCategorySlug} id={category.id} basePath="/categories" slug={category.slug} suggestion={slugify(category.title)} />
          </section>
          <section className="panel danger-zone" aria-labelledby="del-h">
            <h2 id="del-h">Delete this category</h2>
            <p className="small muted">The films stay in your library.</p>
            <ConfirmForm action={deleteCategory} fields={{ id: category.id }} trigger="Delete category…"
              title={`Delete “${category.title}”?`} body="The page disappears from the site. The films stay in your library. There's no undo."
              list={[`${ranked} picks and ${picks.length - ranked} honorable mentions are unlinked`]} typeToConfirm="DELETE" confirmLabel="Delete for good" />
          </section>
        </div>
      </div>
    </>
  );
}
