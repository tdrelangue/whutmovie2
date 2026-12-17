"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { HeaderAccount } from "@/components/account/header-account";
import { LinkPending } from "@/components/link-pending";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetClose,
  SheetTitle,
} from "@/components/ui/sheet";

const links = [
  { href: "/", label: "Home" },
  { href: "/categories", label: "Categories" },
  { href: "/movies", label: "Movies" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export default function SiteHeader() {
  const pathname = usePathname();

  const isActive = (href) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card/80 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center px-4">
        {/* Logo and account take equal room, which keeps the nav centered */}
        <div className="flex-1">
          <Link
            href="/"
            className="text-lg font-bold tracking-tight text-foreground hover:text-accent-text transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm"
          >
            WhutMovie
          </Link>
        </div>

        {/* Desktop nav */}
        <nav className="hidden justify-center gap-1 md:flex lg:gap-2" aria-label="Main navigation">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? "page" : undefined}
              className={
                "relative text-sm font-medium transition-all focus:outline-none rounded-md px-3 py-1.5 " +
                (isActive(l.href)
                  ? "bg-primary text-primary-foreground shadow-sm focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background")
              }
            >
              {l.label}
              <LinkPending />
            </Link>
          ))}
        </nav>

        <div className="flex flex-1 justify-end">
          <HeaderAccount />
        </div>

        {/* Mobile nav */}
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu">
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-64 bg-card" aria-describedby={undefined}>
            <SheetTitle className="sr-only">Navigation menu</SheetTitle>
            <div className="mb-6">
              <Link href="/" className="text-lg font-bold text-foreground" aria-label="WhutMovie Home">
                WhutMovie
              </Link>
            </div>
            <nav className="grid gap-2" aria-label="Mobile navigation">
              {links.map((l) => (
                <SheetClose asChild key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={isActive(l.href) ? "page" : undefined}
                    className={
                      "text-sm font-medium py-3 px-3 rounded-md transition-all focus:outline-none " +
                      (isActive(l.href)
                        ? "bg-primary text-primary-foreground focus-visible:ring-2 focus-visible:ring-white"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring")
                    }
                  >
                    {l.label}
                  </Link>
                </SheetClose>
              ))}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
