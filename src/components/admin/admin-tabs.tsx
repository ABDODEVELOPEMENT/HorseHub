"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const SECTIONS = [
  { href: "/admin/listings", label: "Horses" },
  { href: "/admin/equipment", label: "Equipment" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/users", label: "Members" },
  { href: "/admin/audit", label: "Audit log" },
  { href: "/admin/system", label: "System" },
] as const;

export function AdminTabs({ openReports = 0 }: { openReports?: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Staff sections" className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-6">
        {SECTIONS.map((s) => {
          const active = pathname.startsWith(s.href);
          return (
            <li key={s.href}>
              <Link
                href={s.href}
                aria-current={active ? "page" : undefined}
                className={cn("inline-flex items-center gap-1.5 text-[0.72rem] uppercase tracking-[0.2em] transition-colors", active ? "text-gold" : "text-mute hover:text-bone")}
              >
                {s.label}
                {s.href === "/admin/reports" && openReports > 0 && (
                  <span className="bg-red-400/80 px-1.5 py-px text-[0.58rem] tracking-normal text-ink">{openReports}<span className="sr-only"> open</span></span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
