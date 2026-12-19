"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/forms/field";
import { updateReportStatusAction } from "@/app/(site)/admin/reports/actions";
import type { AdminResult } from "@/app/(site)/admin/listings/actions";
import { cn } from "@/lib/cn";

type Status = "OPEN" | "REVIEWING" | "RESOLVED" | "DISMISSED";

export function ReportDecision({ reportId, status }: { reportId: string; status: Status }) {
  const router = useRouter();
  const uid = useId();
  const [note, setNote] = useState("");
  const [closing, setClosing] = useState<"RESOLVED" | "DISMISSED" | null>(null);
  const [result, setResult] = useState<AdminResult | null>(null);
  const [pending, startTransition] = useTransition();

  const run = (next: Status) =>
    startTransition(async () => {
      setResult(null);
      const res = await updateReportStatusAction({ reportId, status: next, note: closing ? note : undefined });
      setResult(res);
      if (res.ok) {
        setClosing(null);
        setNote("");
        router.refresh();
      }
    });

  const open = status === "OPEN" || status === "REVIEWING";

  return (
    <div className="space-y-4">
      {open ? (
        closing ? (
          <div className="space-y-3">
            <label htmlFor={`${uid}-note`} className="eyebrow block">{closing === "RESOLVED" ? "What was done" : "Why no action is needed"}</label>
            <textarea id={`${uid}-note`} rows={4} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} maxLength={2000}
              placeholder={closing === "RESOLVED" ? "e.g. Listing taken offline and seller asked to correct the height." : "e.g. Height matches the passport photo supplied by the seller."} />
            <p className="text-xs text-mute">Internal note for staff. The reporter only receives a generic thank-you.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" disabled={pending || note.trim().length < 10} onClick={() => run(closing)}>{closing === "RESOLVED" ? "Resolve report" : "Dismiss report"}</Button>
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => setClosing(null)}>Cancel</Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {status === "OPEN" && <Button size="sm" variant="outline" disabled={pending} onClick={() => run("REVIEWING")}>Start review</Button>}
            <Button size="sm" disabled={pending} onClick={() => { setResult(null); setClosing("RESOLVED"); }}>Resolve…</Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => { setResult(null); setClosing("DISMISSED"); }}>Dismiss…</Button>
          </div>
        )
      ) : (
        <Button size="sm" variant="outline" disabled={pending} onClick={() => run("OPEN")}>Reopen report</Button>
      )}
      {result && <p role="status" className={cn("text-xs", result.ok ? "text-gold" : "text-red-300")}>{result.ok ? result.message : result.error}</p>}
    </div>
  );
}
