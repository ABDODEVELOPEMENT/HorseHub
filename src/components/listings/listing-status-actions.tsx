"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  changeListingStatusAction, deleteListingAction, submitListingAction, type ListingResult,
} from "@/app/(site)/dashboard/listings/actions";
import { changeEquipmentStatusAction, deleteEquipmentAction, submitEquipmentAction } from "@/app/(site)/dashboard/equipment/actions";

const ACTIONS = {
  horse: { submit: submitListingAction, change: changeListingStatusAction, remove: deleteListingAction, media: "photos and videos" },
  equipment: { submit: submitEquipmentAction, change: changeEquipmentStatusAction, remove: deleteEquipmentAction, media: "photos" },
} as const;

type Props = {
  /** Id of the horse or equipment item. */
  horseId: string;
  kind?: keyof typeof ACTIONS;
  status: string;
  /** Verified sellers publish immediately; others submit for review. */
  publishesImmediately: boolean;
  canSubmit: boolean;
};

export function ListingStatusActions({ horseId, kind = "horse", status, publishesImmediately, canSubmit }: Props) {
  const { submit: submitListingAction, change: changeListingStatusAction, remove: deleteListingAction, media } = ACTIONS[kind];
  const router = useRouter();
  const [result, setResult] = useState<ListingResult | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  const run = (fn: () => Promise<ListingResult>) =>
    startTransition(async () => {
      const res = await fn();
      setResult(res);
      if (res.ok) router.refresh();
    });

  return (
    <div className="space-y-3">
      {(status === "DRAFT" || status === "REJECTED") && (
        <Button className="w-full" disabled={pending || !canSubmit} onClick={() => run(() => submitListingAction(horseId))}>
          {publishesImmediately ? "Publish listing" : "Submit for review"}
        </Button>
      )}
      {status === "ACTIVE" && (
        <Button variant="outline" className="w-full" disabled={pending} onClick={() => run(() => changeListingStatusAction(horseId, "sold"))}>
          Mark as sold
        </Button>
      )}
      {status === "ARCHIVED" ? (
        <Button variant="outline" className="w-full" disabled={pending} onClick={() => run(() => changeListingStatusAction(horseId, "restore"))}>
          Restore as draft
        </Button>
      ) : (
        <Button variant="ghost" size="sm" className="w-full justify-start" disabled={pending} onClick={() => run(() => changeListingStatusAction(horseId, "archive"))}>
          {status === "ACTIVE" || status === "PENDING_REVIEW" ? "Unpublish (archive)" : "Archive"}
        </Button>
      )}

      <div className="border-t border-line pt-3">
        {confirmDelete ? (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-red-200">
              Delete this listing permanently, with its {media}? Conversations with buyers are kept. This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                disabled={pending}
                onClick={() => run(() => deleteListingAction(horseId))}
                className="h-9 flex-1 bg-red-500/80 px-4 text-[0.7rem] uppercase tracking-[0.2em] text-bone hover:bg-red-500 disabled:opacity-50"
              >
                {pending ? "Deleting…" : "Delete forever"}
              </button>
              <Button variant="outline" size="sm" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="text-[0.7rem] uppercase tracking-[0.2em] text-mute hover:text-red-300">
            Delete listing…
          </button>
        )}
      </div>

      <p aria-live="polite" className="min-h-4 text-xs">
        {result && (result.ok ? <span className="text-gold">{result.message ?? "Updated."}</span> : <span className="text-red-300">{result.error}</span>)}
      </p>
    </div>
  );
}
