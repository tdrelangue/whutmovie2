import "./admin.css";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminShell } from "@/components/admin/kit/admin-shell";

async function getCounts() {
  const [movies, categories, groups, genres, riddles, unreadMessages] = await Promise.all([
    prisma.movie.count(),
    prisma.category.count(),
    prisma.movieGroup.count(),
    prisma.genre.count(),
    prisma.qpubRiddle.count(),
    prisma.contactMessage.count({ where: { readAt: null } }),
  ]);
  // The menu shows the unread count only when there is one.
  return { movies, categories, groups, genres, riddles, unreadMessages: unreadMessages || null };
}

// Signed out (the login page) gets no menu; every other admin page
// redirects to the login itself.
export default async function AdminLayout({ children }) {
  const user = await getCurrentUser();
  if (!user) return <div className="wm-admin">{children}</div>;

  const counts = await getCounts();
  return (
    <div className="wm-admin">
      <AdminShell counts={counts} username={user.username}>{children}</AdminShell>
    </div>
  );
}
