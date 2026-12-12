import Link from "next/link";
import { redirect } from "next/navigation";
import { isAuthenticated } from "@/lib/auth";
import LoginForm from "./login-form";

export const metadata = { title: "Sign in · WhutMovie admin" };

// Only admin pages are allowed as the place to go after signing in.
function safeRedirect(value) {
  return typeof value === "string" && value.startsWith("/admin") && !value.startsWith("//") ? value : "/admin";
}

export default async function AdminLoginPage({ searchParams }) {
  if (await isAuthenticated()) redirect("/admin");
  const params = await searchParams;

  return (
    <div style={{ minHeight: "60vh", display: "grid", placeItems: "center" }}>
      <div className="panel" style={{ width: "min(380px, 100%)" }}>
        <h1 style={{ fontSize: "1.4rem" }}>Whut<span style={{ color: "var(--a-bordeaux-text)" }}>Movie</span> admin</h1>
        <p className="sub" style={{ margin: "4px 0 18px" }}>Sign in to edit the site.</p>
        <LoginForm redirectTo={safeRedirect(params?.redirect)} />
        <p className="small muted" style={{ margin: "14px 0 0" }}><Link href="/">← Back to the site</Link></p>
      </div>
    </div>
  );
}
