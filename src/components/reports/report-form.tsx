"use client";

import { useId, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { submitReportAction, type ReportResult } from "@/app/actions/reports";
import { REPORT_REASONS } from "@/lib/validation/horse";
import { submitReportSchema, type ReportTargetType, type SubmitReportInput } from "@/lib/validation/report";

const fieldClass =
  "w-full border border-line-strong bg-ink/60 px-4 py-3 text-sm text-bone placeholder:text-mute focus:border-gold focus:outline-none aria-[invalid=true]:border-red-400/70";

/** Collapsed "Report …" link that opens a short form. For signed-in members only. */
export function ReportForm({ target, label }: { target: { type: ReportTargetType; id: string }; label: string }) {
  const uid = useId();
  const [result, setResult] = useState<ReportResult | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, formState: { errors } } = useForm<SubmitReportInput>({
    resolver: zodResolver(submitReportSchema),
    defaultValues: { targetType: target.type, targetId: target.id, reason: target.type === "user" ? "FRAUD" : "MISLEADING_INFORMATION", details: "" },
  });

  if (result?.ok) {
    return (
      <p role="status" className="flex items-start gap-2 text-sm text-gold">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} aria-hidden />
        {result.message}
      </p>
    );
  }

  return (
    <details className="group">
      <summary className="inline-flex cursor-pointer list-none items-center gap-2 text-[0.7rem] uppercase tracking-[0.2em] text-mute transition-colors hover:text-bone">
        <Flag className="size-3.5" strokeWidth={1.5} aria-hidden /> {label}
      </summary>
      <form noValidate className="mt-5 space-y-4" onSubmit={handleSubmit((values) => startTransition(async () => setResult(await submitReportAction(values))))}>
        <input type="hidden" {...register("targetType")} />
        <input type="hidden" {...register("targetId")} />
        <div>
          <label htmlFor={`${uid}-reason`} className="eyebrow mb-2 block">Reason</label>
          <select id={`${uid}-reason`} className={fieldClass} {...register("reason")}>
            {REPORT_REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor={`${uid}-details`} className="eyebrow mb-2 block">Details</label>
          <textarea
            id={`${uid}-details`}
            rows={4}
            aria-invalid={!!errors.details}
            aria-describedby={errors.details ? `${uid}-details-error` : undefined}
            className={fieldClass}
            {...register("details")}
          />
          {errors.details && <p id={`${uid}-details-error`} className="mt-2 text-xs text-red-300">{errors.details.message}</p>}
        </div>
        <Button type="submit" variant="outline" size="sm" disabled={pending}>{pending ? "Sending…" : "Send report"}</Button>
        {result && !result.ok && <p role="alert" className="text-sm text-red-300">{result.error}</p>}
        <p className="text-xs leading-relaxed text-mute">Reports go to HorseHub staff only. The member is not told who reported them.</p>
      </form>
    </details>
  );
}
