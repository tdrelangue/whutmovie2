"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useAccount } from "@/components/account/account-provider";
import { sendJson } from "@/lib/send-json";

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

function SideNav({ pathname, counts, username, isOpen, onNavigate, onSignOut, isLeaving, menuRef }) {
  return (
    <nav ref={menuRef} className={`side${isOpen ? " open" : ""}`} id="admin-menu" aria-label="Admin">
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
      <Link href="/" className="nav">View the public site <ArrowUpRight size={14} aria-hidden="true" /></Link>
      <div className="who">
        <span>@{username}</span>
        <button type="button" onClick={onSignOut} aria-disabled={isLeaving || undefined}>{isLeaving ? "Signing out…" : "Sign out"}</button>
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
  const [isLeaving, setIsLeaving] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  const menuRef = useRef(null);
  const menuButtonRef = useRef(null);

  // The open drawer takes the focus, like any dialog; Escape closes it.
  useEffect(() => {
    if (!isOpen) return undefined;
    const menuButton = menuButtonRef.current;
    menuRef.current?.querySelector("a")?.focus();
    const closeOnEscape = (event) => event.key === "Escape" && setIsOpen(false);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      menuButton?.focus();
    };
  }, [isOpen]);

  async function handleSignOut() {
    if (isLeaving) return;
    setIsLeaving(true);
    setSignOutError("");
    const { isOk } = await sendJson("/api/admin/logout");
    if (!isOk) {
      setIsLeaving(false);
      setIsOpen(false);
      setSignOutError("You're still signed in: the site didn't answer. Try again.");
      return;
    }
    await refresh();
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <div className="shell">
      {isOpen && <button type="button" className="menu-backdrop" aria-label="Close the menu" onClick={() => setIsOpen(false)} />}
      <SideNav pathname={pathname} counts={counts} username={username} isOpen={isOpen}
        onNavigate={() => setIsOpen(false)} onSignOut={handleSignOut} isLeaving={isLeaving} menuRef={menuRef} />
      <div className="main" inert={isOpen}>
        <div className="topbar">
          <Brand className="brand-top brand" />
          <button ref={menuButtonRef} type="button" className="menu-btn" aria-expanded={isOpen} aria-controls="admin-menu"
            onClick={() => setIsOpen((open) => !open)}>
            {isOpen ? "Close" : "Menu"}
          </button>
        </div>
        {signOutError && <div className="banner error" role="alert"><span aria-hidden="true">⚠</span><div><strong>{signOutError}</strong></div></div>}
        {children}
      </div>
    </div>
  );
}
