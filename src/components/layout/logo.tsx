import Link from "next/link";
import { cn } from "@/lib/cn";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" aria-label="HorseHub — home" className={cn("group inline-flex items-center gap-3", className)}>
      <svg viewBox="0 0 32 32" className="size-7 text-gold" aria-hidden>
        <path d="M8 25V7h3v7.5h10V7h3v18h-3v-7.5H11V25z" fill="currentColor" />
        <path d="M5 28h22" stroke="currentColor" strokeWidth="0.75" />
      </svg>
      <span className="font-display text-[1.15rem] font-normal uppercase tracking-[0.34em] text-bone transition-colors group-hover:text-gold">
        Horse<span className="text-gold">hub</span>
      </span>
    </Link>
  );
}
