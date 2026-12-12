import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getPickerItems } from "@/lib/admin-queries";
import { GroupEditor } from "@/components/admin/group-editor";
import { saveGroup } from "../actions";

export const metadata = { title: "New group · WhutMovie admin" };

export default async function NewGroupPage() {
  await requireAdmin();
  const { movies } = await getPickerItems();
  return (
    <>
      <Link className="crumb" href="/admin/groups">← Groups</Link>
      <div className="page-head"><div><h1>New group</h1><p className="sub">Name it, then add the films in watching order.</p></div></div>
      <GroupEditor action={saveGroup} group={{}} movies={movies} isNew />
    </>
  );
}
