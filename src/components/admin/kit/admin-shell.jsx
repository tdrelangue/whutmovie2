"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAccount } from "@/components/account/account-provider";

const NAV = [
  { group: "Content", items: [
    { href: "/admin", label: "Dashboard", exact: true },
    { href: "/admin/movies", label: "Movies", count: "movies" },
    { href: "/admin/categories", label: "Categories", count: "categories" },
    { href: "/admin/groups", label: "Groups", count: "groups" },
    { href: "/admin/genres", label: "Genres", count: "genres" },
  ] },
  { group: "Visitors", items: [{ href: "/admin/messages", label: "Messages", count: "unreadMessages" }] },
  { group: "Easter egg", items: [{ href: "/admin/riddles", label: "Riddles", count: "riddles" }] },
  { group: "Settings", items: [
    { href: "/admin/data", label: "Backup & import" },
    { href: "/admin/users", label: "Account" },
  ] },
];

function isCurrent(pathname, item) {
  return item.exact ? pathname === item.href : pathname.startsWith(item.href);
}

function Brand({ className }) {
  return (
    <Link href="/admin" className={className}>
      Whut<span>Movie</span>
      {className === "brand" && <small>Admin</small>}
    </Link>
  );
}

function SideNav({ pathname, counts, username, isOpen, onNavigate, onSignOut }) {
  return (
    <nav className={`side${isOpen ? " open" : ""}`} id="admin-menu" aria-label="Admin">
      <Brand className="brand" />
      {NAV.map((section) => (
        <div key={section.group}>
          <div className="group-label">{section.group}</div>
          {section.items.map((item) => (
            <Link key={item.href} href={item.href} className="nav" onClick={onNavigate}
              aria-current={isCurrent(pathname, item) ? "page" : undefined}>
              <span>{item.label}</span>
              {item.count && counts[item.count] != null && <span className="count">{counts[item.count]}</span>}
            </Link>
          ))}
        </div>
      ))}
      <div className="spacer" />
      <Link href="/" className="nav">↗ View the public site</Link>
      <div className="who">
        <span>@{username}</span>
        <button type="button" onClick={onSignOut}>Sign out</button>
      </div>
    </nav>
  );
}

// One menu for every admin page: a sidebar on wide screens, a drawer on phones.
export function AdminShell({ counts, username, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { refresh } = useAccount();
  const [isOpen, setIsOpen] = useState(false);

  async function handleSignOut() {
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } finally {
      await refresh();
      router.push("/admin/login");
      router.refresh();
    }
  }

  return (
    <div className="shell">
      {isOpen && <button type="button" className="menu-backdrop" aria-label="Close the menu" onClick={() => setIsOpen(false)} />}
      <SideNav pathname={pathname} counts={counts} username={username} isOpen={isOpen}
        onNavigate={() => setIsOpen(false)} onSignOut={handleSignOut} />
      <div className="main">
        <div className="topbar">
          <Brand className="brand-top brand" />
          <button type="button" className="menu-btn" aria-expanded={isOpen} aria-controls="admin-menu"
            onClick={() => setIsOpen((open) => !open)}>
            {isOpen ? "Close" : "Menu"}
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
