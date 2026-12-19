"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useUnread } from "@/components/member/unread";
import { cn } from "@/lib/cn";

const LINKS = [
  { href: "/dashboard", label: "Overview", match: (p: string) => p === "/dashboard" },
  { href: "/dashboard/messages", label: "Messages", match: (p: string) => p.startsWith("/dashboard/messages") },
  { href: "/dashboard/favorites", label: "Saved", match: (p: string) => p.startsWith("/dashboard/favorites") },
  { href: "/dashboard/listings", label: "Horses", match: (p: string) => p.startsWith("/dashboard/listings") },
  { href: "/dashboard/equipment", label: "Equipment", match: (p: string) => p.startsWith("/dashboard/equipment") },
  { href: "/dashboard/notifications", label: "Notifications", match: (p: string) => p.startsWith("/dashboard/notifications") },
  { href: "/dashboard/security", label: "Security", match: (p: string) => p.startsWith("/dashboard/security") },
];

type Unread = { messages: number; notifications: number };
const NONE: Unread = { messages: 0, notifications: 0 };

export function DashboardNavLinks({ pathname, unread = NONE }: { pathname: string | null; unread?: Unread }) {
  return (
    <nav aria-label="Account" className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-7 border-b border-line sm:gap-8">
        {LINKS.map((l) => {
          const active = pathname ? l.match(pathname) : false;
          const count = l.href === "/dashboard/messages" ? unread.messages : l.href === "/dashboard/notifications" ? unread.notifications : 0;
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex items-center gap-2 border-b pb-4 text-[0.72rem] uppercase tracking-[0.22em] transition-colors",
                  active ? "border-gold text-bone" : "border-transparent text-mute hover:text-bone",
                )}
              >
                {l.label}
                {count > 0 && (
                  <span className="bg-gold px-1.5 py-px text-[0.6rem] font-medium tracking-normal text-ink">
                    {count > 99 ? "99+" : count}
                    <span className="sr-only"> unread</span>
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Reads the pathname, so it must render inside <Suspense>. */
export function DashboardNav({ unread }: { unread: Unread }) {
  return <DashboardNavLinks pathname={usePathname()} unread={useUnread(unread)} />;
}
