import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getPickerItems } from "@/lib/admin-queries";
import { CategoryEditor } from "@/components/admin/category-editor";
import { saveCategory } from "../actions";

export const metadata = { title: "New category · WhutMovie admin" };

export default async function NewCategoryPage() {
  await requireAdmin();
  const { movies, groups } = await getPickerItems();
  return (
    <>
      <Link className="crumb" href="/admin/categories">← Categories</Link>
      <div className="page-head"><div><h1>New category</h1><p className="sub">Title and intro first, then the three picks.</p></div></div>
      <CategoryEditor action={saveCategory} category={{}} movies={movies} groups={groups} isNew />
    </>
  );
}
