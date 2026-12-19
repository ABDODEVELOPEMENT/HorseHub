"use client";

import { forwardRef, useId, type ComponentProps, type ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/cn";

export const inputClass =
  "w-full border border-line-strong bg-ink/60 px-4 py-3 text-sm text-bone placeholder:text-mute focus:border-gold focus:outline-none aria-[invalid=true]:border-red-400/70";

type FieldProps = { label: string; error?: string; hint?: ReactNode; className?: string };

export const TextField = forwardRef<HTMLInputElement, ComponentProps<"input"> & FieldProps>(function TextField(
  { label, error, hint, className, id, ...props },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className={className}>
      <label htmlFor={fid} className="eyebrow mb-2 block">{label}</label>
      <input ref={ref} id={fid} aria-invalid={!!error} aria-describedby={error ? `${fid}-error` : undefined} className={inputClass} {...props} />
      {error ? <p id={`${fid}-error`} className="mt-2 text-xs text-red-300">{error}</p> : hint && <p className="mt-2 text-xs text-mute">{hint}</p>}
    </div>
  );
});

export const TextAreaField = forwardRef<HTMLTextAreaElement, ComponentProps<"textarea"> & FieldProps>(function TextAreaField(
  { label, error, hint, className, id, ...props },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className={className}>
      <label htmlFor={fid} className="eyebrow mb-2 block">{label}</label>
      <textarea ref={ref} id={fid} aria-invalid={!!error} aria-describedby={error ? `${fid}-error` : undefined} className={inputClass} {...props} />
      {error ? <p id={`${fid}-error`} className="mt-2 text-xs text-red-300">{error}</p> : hint && <p className="mt-2 text-xs text-mute">{hint}</p>}
    </div>
  );
});

export const SelectField = forwardRef<HTMLSelectElement, ComponentProps<"select"> & FieldProps>(function SelectField(
  { label, error, hint, className, id, children, ...props },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <div className={className}>
      <label htmlFor={fid} className="eyebrow mb-2 block">{label}</label>
      <select ref={ref} id={fid} aria-invalid={!!error} aria-describedby={error ? `${fid}-error` : undefined} className={inputClass} {...props}>{children}</select>
      {error ? <p id={`${fid}-error`} className="mt-2 text-xs text-red-300">{error}</p> : hint && <p className="mt-2 text-xs text-mute">{hint}</p>}
    </div>
  );
});

export function FormMessage({ kind, children, className }: { kind: "success" | "error"; children: ReactNode; className?: string }) {
  return kind === "success" ? (
    <p role="status" className={cn("flex items-start gap-2 border border-gold/40 bg-gold/[0.05] px-4 py-3 text-sm text-bone", className)}>
      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-gold" strokeWidth={1.5} aria-hidden />
      {children}
    </p>
  ) : (
    <p role="alert" className={cn("border border-red-400/40 bg-red-400/[0.06] px-4 py-3 text-sm text-red-200", className)}>{children}</p>
  );
}
