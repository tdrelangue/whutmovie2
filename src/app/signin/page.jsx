import { redirect } from "next/navigation";
import { AccountForm } from "@/components/account/account-form";
import { filmId, safeNext } from "@/lib/account-rules";
import { getViewer } from "@/lib/members";

export const metadata = { title: "Sign in - WhutMovie", robots: { index: false } };

export default async function SignInPage({ searchParams }) {
  const params = await searchParams;
  const next = safeNext(params?.next);
  if (await getViewer()) redirect(next);

  return (
    <div className="mx-auto max-w-sm py-8">
      <h1 className="text-3xl font-bold tracking-tight">Sign in</h1>
      <p className="mb-8 mt-2 text-muted-foreground">
        To get back to your watchlist.
      </p>
      <AccountForm mode="signin" next={next} add={filmId(params?.add)} />
    </div>
  );
}
