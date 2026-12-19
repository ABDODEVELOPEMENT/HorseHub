"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "./logo";
import { PRIMARY_NAV } from "./nav-links";
import { cn } from "@/lib/cn";

/**
 * Transparent over cinematic heroes, solid once the page scrolls.
 * `account` is a server-rendered slot (sign-in link or user menu).
 */
export function SiteHeader({ account, mobileAccount }: { account: ReactNode; mobileAccount: ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Close the mobile menu when any link inside it is followed.
  const closeOnLink = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("a")) setOpen(false);
  };

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,border-color,backdrop-filter] duration-700 ease-[var(--ease-cinema)]",
        scrolled || open ? "border-b border-line bg-ink/85 backdrop-blur-xl" : "border-b border-transparent bg-transparent",
      )}
    >
      <div className="container-site flex h-20 items-center justify-between gap-8">
        <Logo />

        <nav aria-label="Primary" className="hidden xl:block">
          <ul className="flex items-center gap-8 2xl:gap-10">
            <Suspense fallback={<DesktopLinks activePath={null} />}>
              <ActiveDesktopLinks />
            </Suspense>
          </ul>
        </nav>

        <div className="hidden items-center gap-6 2xl:gap-7 xl:flex">{account}</div>

        <button
          type="button"
          className="-mr-2 inline-flex size-11 items-center justify-center text-bone xl:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="size-6" strokeWidth={1.25} /> : <Menu className="size-6" strokeWidth={1.25} />}
        </button>
      </div>

      <div id="mobile-menu" hidden={!open} onClick={closeOnLink} className="h-[calc(100dvh-5rem)] overflow-y-auto border-t border-line bg-ink xl:hidden">
        <nav aria-label="Mobile" className="container-site flex flex-col py-10">
          {PRIMARY_NAV.map((item, i) => (
            <Link
              key={item.href}
              href={item.href}
              className="animate-fade-up border-b border-line py-5 font-display text-3xl uppercase tracking-wide text-bone transition-colors hover:text-gold"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              {item.label}
            </Link>
          ))}
          <div className="mt-10 flex flex-col gap-4">{mobileAccount}</div>
        </nav>
      </div>
    </header>
  );
}

function ActiveDesktopLinks() {
  return <DesktopLinks activePath={usePathname()} />;
}

function DesktopLinks({ activePath }: { activePath: string | null }) {
  const isActive = (href: string) => !!activePath && (activePath === href || activePath.startsWith(`${href}/`));
  return PRIMARY_NAV.map((item) => (
    <li key={item.href}>
      <Link
        href={item.href}
        aria-current={isActive(item.href) ? "page" : undefined}
        className={cn(
          "relative py-2 text-[0.7rem] font-medium uppercase tracking-[0.26em] transition-colors duration-300 hover:text-gold",
          "after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-gold after:transition-transform after:duration-500 hover:after:scale-x-100",
          isActive(item.href) ? "text-gold after:scale-x-100" : "text-bone/80",
        )}
      >
        {item.label}
      </Link>
    </li>
  ));
}
