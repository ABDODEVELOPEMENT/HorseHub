import { BadgeCheck, Clock3, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";

export function VerifiedSellerBadge({ status, className, compact }: { status: string; className?: string; compact?: boolean }) {
  if (status === "VERIFIED") {
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-[0.68rem] uppercase tracking-[0.18em] text-gold", className)}>
        <BadgeCheck className="size-3.5" strokeWidth={1.75} aria-hidden />
        {compact ? "Verified" : "Verified seller"}
      </span>
    );
  }
  if (status === "PENDING") {
    return (
      <span className={cn("inline-flex items-center gap-1.5 text-[0.68rem] uppercase tracking-[0.18em] text-mute", className)}>
        <Clock3 className="size-3.5" strokeWidth={1.75} aria-hidden />
        Verification pending
      </span>
    );
  }
  return null;
}

export function FeaturedBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 bg-ink/70 px-2.5 py-1 text-[0.62rem] font-medium uppercase tracking-[0.24em] text-gold backdrop-blur-md",
        className,
      )}
    >
      <Sparkles className="size-3" strokeWidth={1.75} aria-hidden />
      Featured
    </span>
  );
}

export function Pill({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center border border-line-strong px-3 py-1 text-[0.68rem] uppercase tracking-[0.16em] text-bone/80", className)}>
      {children}
    </span>
  );
}
