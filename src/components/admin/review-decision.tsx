"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/forms/field";
import {
  approveEquipmentAction, approveListingAction, requestChangesAction, requestEquipmentChangesAction,
  unpublishEquipmentAction, unpublishListingAction, type AdminResult,
} from "@/app/(site)/admin/listings/actions";

const ACTIONS = {
  horse: { approve: approveListingAction, changes: requestChangesAction, unpublish: unpublishListingAction },
  equipment: { approve: approveEquipmentAction, changes: requestEquipmentChangesAction, unpublish: unpublishEquipmentAction },
} as const;
import { EQUIPMENT_REASON_PRESETS, REVIEW_REASON_PRESETS } from "@/lib/validation/admin";
import { cn } from "@/lib/cn";

type Props = { horseId: string; status: string; photoCount: number; kind?: keyof typeof ACTIONS };

export function ReviewDecision({ horseId, status, photoCount, kind = "horse" }: Props) {
  const { approve: approveListingAction, changes: requestChangesAction, unpublish: unpublishListingAction } = ACTIONS[kind];
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "reason">("idle");
  const [reason, setReason] = useState("");
  const [result, setResult] = useState<AdminResult | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (fn: () => Promise<AdminResult>) =>
    startTransition(async () => {
      setResult(null);
      const res = await fn();
      setResult(res);
      if (res.ok) {
        setMode("idle");
        setReason("");
        router.refresh();
      }
    });

  const canReview = status === "PENDING_REVIEW";
  const canUnpublish = status === "ACTIVE";
  const sendBack = canUnpublish ? unpublishListingAction : requestChangesAction;
  const tooShort = reason.trim().length < 10;

  if (!canReview && !canUnpublish) {
    return (
      <div className="space-y-3 text-sm text-mute-2">
        <p>
          {status === "REJECTED"
            ? "Waiting for the seller to make changes and submit again."
            : status === "DRAFT"
              ? "The seller hasn't submitted this listing yet."
              : "No review decision is needed for this listing."}
        </p>
        {result && <Outcome result={result} />}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {canReview && mode === "idle" && (
        <>
          <Button className="w-full" disabled={pending || photoCount === 0} onClick={() => run(() => approveListingAction(horseId))}>
            {pending ? "Saving…" : "Approve & publish"}
          </Button>
          {photoCount === 0 && <p className="text-xs text-red-200">No photos, so it can&apos;t be approved.</p>}
        </>
      )}

      {mode === "idle" ? (
        <Button variant="outline" className="w-full" disabled={pending} onClick={() => setMode("reason")}>
          {canUnpublish ? "Take offline…" : "Request changes…"}
        </Button>
      ) : (
        <div className="space-y-3">
          <label htmlFor="review-reason" className="eyebrow block">
            {canUnpublish ? "Why is it being taken offline?" : "What should the seller change?"}
          </label>
          <p className="text-xs text-mute">The seller sees this note on their listing and by email.</p>
          <div className="flex flex-wrap gap-1.5">
            {(kind === "equipment" ? EQUIPMENT_REASON_PRESETS : REVIEW_REASON_PRESETS).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setReason((r) => (r.includes(p) ? r : `${r.trim()}${r.trim() ? "\n" : ""}${p}`))}
                className="border border-line-strong px-2 py-1 text-left text-[0.68rem] leading-snug text-mute-2 hover:border-gold hover:text-bone"
              >
                {p.split(".")[0]}
              </button>
            ))}
          </div>
          <textarea
            id="review-reason"
            rows={6}
            maxLength={1000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className={inputClass}
          />
          <div className="flex gap-3">
            <Button size="sm" className="flex-1" disabled={pending || tooShort} onClick={() => run(() => sendBack(horseId, reason))}>
              {pending ? "Sending…" : canUnpublish ? "Take offline" : "Send to seller"}
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => setMode("idle")}>Cancel</Button>
          </div>
        </div>
      )}
      {result && <Outcome result={result} />}
    </div>
  );
}

function Outcome({ result }: { result: AdminResult }) {
  return (
    <p role="status" className={cn("text-sm", result.ok ? "text-gold" : "text-red-300")}>
      {result.ok ? result.message : result.error}
    </p>
  );
}
