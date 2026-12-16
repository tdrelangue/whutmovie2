import { redirect } from "next/navigation";
import { AccountForm } from "@/components/account/account-form";
import { filmId, safeNext } from "@/lib/account-rules";
import { getViewer } from "@/lib/members";

export const metadata = { title: "Create an account - WhutMovie", robots: { index: false } };

export default async function SignUpPage({ searchParams }) {
  const params = await searchParams;
  const next = safeNext(params?.next);
  if (await getViewer()) redirect(next);

  return (
    <div className="mx-auto max-w-sm py-8">
      <h1 className="text-3xl font-bold tracking-tight">Create an account</h1>
      <p className="mb-8 mt-2 text-muted-foreground">
        Keep a list of the films you want to watch, for the next time you open Netflix and forget every title you ever wanted to see. No email needed, no newsletter, no nonsense.
      </p>
      <AccountForm mode="signup" next={next} add={filmId(params?.add)} />
    </div>
  );
}
