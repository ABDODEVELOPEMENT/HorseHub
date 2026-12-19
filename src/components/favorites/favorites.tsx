"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { setFavoriteAction } from "@/app/actions/favorites";
import { useMember, type ListingKind } from "@/components/member/member-provider";
import { cn } from "@/lib/cn";

type ButtonProps = {
  kind: ListingKind;
  id: string;
  /** Used in the accessible label, e.g. "Save Donna Bellissima". */
  label: string;
  variant?: "icon" | "full";
  /** Re-render the current page after a change (the saved list itself). */
  refresh?: boolean;
  className?: string;
};

export function FavoriteButton({ kind, id, label, variant = "icon", refresh, className }: ButtonProps) {
  const ctx = useMember();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const saved = ctx?.isSaved(kind, id) ?? false;

  const toggle = () => {
    if (!ctx) return;
    if (ctx.ready && !ctx.signedIn) {
      router.push(`/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`);
      return;
    }
    const next = !saved;
    setError(null);
    ctx.setSaved(kind, id, next);
    startTransition(async () => {
      const res = await setFavoriteAction({ kind, id, save: next });
      if (!res.ok) {
        ctx.setSaved(kind, id, !next);
        if (res.code === "UNAUTHENTICATED") router.push(`/login?callbackUrl=${encodeURIComponent(window.location.pathname)}`);
        else setError(res.error);
        return;
      }
      if (refresh) router.refresh();
    });
  };

  const text = saved ? `Remove ${label} from saved` : `Save ${label}`;

  if (variant === "full") {
    return (
      <div className={className}>
        <button
          type="button"
          onClick={toggle}
          disabled={pending || !ctx?.ready}
          aria-pressed={saved}
          aria-label={text}
          className={cn(
            "inline-flex h-12 w-full items-center justify-center gap-2.5 border px-6 text-[0.72rem] font-medium uppercase tracking-[0.22em] transition-colors disabled:opacity-60",
            saved ? "border-gold/70 text-gold hover:border-gold" : "border-line-strong text-bone hover:border-gold hover:text-gold",
          )}
        >
          <Heart className={cn("size-4", saved && "fill-current")} strokeWidth={1.5} aria-hidden />
          {saved ? "Saved" : "Save"}
        </button>
        {error && <p role="alert" className="mt-2 text-xs text-red-300">{error}</p>}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending || !ctx?.ready}
      aria-pressed={saved}
      aria-label={error ?? text}
      title={error ?? text}
      className={cn(
        "inline-flex size-10 items-center justify-center rounded-full bg-ink/70 backdrop-blur-md transition-colors hover:bg-ink/90 disabled:opacity-70",
        saved ? "text-gold" : "text-bone/90 hover:text-gold",
        className,
      )}
    >
      <Heart className={cn("size-[1.1rem]", saved && "fill-current")} strokeWidth={1.5} aria-hidden />
    </button>
  );
}
