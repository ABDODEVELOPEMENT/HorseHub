"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { setSellerVerificationAction, type AdminResult } from "@/app/(site)/admin/listings/actions";
import { cn } from "@/lib/cn";

export function SellerVerification({ userId, verified }: { userId: string; verified: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<AdminResult | null>(null);
  const [pending, startTransition] = useTransition();

  const apply = () =>
    startTransition(async () => {
      const res = await setSellerVerificationAction(userId, !verified);
      setResult(res);
      setConfirming(false);
      if (res.ok) router.refresh();
    });

  return (
    <div className="space-y-3">
      {confirming ? (
        <>
          <p className="text-xs leading-relaxed text-mute-2">
            {verified
              ? "Remove verification? The badge disappears and their next listings go through review."
              : "Only verify a seller after checking their identity documents. Verified sellers get a badge and publish without review."}
          </p>
          <div className="flex gap-2">
            <Button size="sm" variant={verified ? "outline" : "gold"} disabled={pending} onClick={apply}>
              {verified ? "Remove verification" : "Verify seller"}
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirming(false)}>Cancel</Button>
          </div>
        </>
      ) : (
        <button type="button" onClick={() => { setResult(null); setConfirming(true); }} className="text-[0.68rem] uppercase tracking-[0.2em] text-mute hover:text-gold">
          {verified ? "Remove verification…" : "Verify this seller…"}
        </button>
      )}
      {result && <p role="status" className={cn("text-xs", result.ok ? "text-gold" : "text-red-300")}>{result.ok ? result.message : result.error}</p>}
    </div>
  );
}
