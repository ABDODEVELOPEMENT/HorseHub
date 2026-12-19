"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendInquiryAction, type FormResult } from "@/app/(site)/horses/[slug]/actions";
import { inquirySchema, type InquiryInput } from "@/lib/validation/horse";

const fieldClass =
  "w-full border border-line-strong bg-ink/60 px-4 py-3 text-sm text-bone placeholder:text-mute focus:border-gold focus:outline-none aria-[invalid=true]:border-red-400/70";

export function FormStatus({ result }: { result: FormResult | null }) {
  if (!result) return null;
  return result.ok ? (
    <p role="status" className="flex items-start gap-2 text-sm text-gold">
      <CheckCircle2 className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} aria-hidden />
      <span>
        {result.message}
        {result.href && (
          <>
            {" "}
            <Link href={result.href} className="underline underline-offset-4 hover:text-gold-soft">Open the conversation</Link>
          </>
        )}
      </span>
    </p>
  ) : (
    <p role="alert" className="text-sm text-red-300">{result.error}</p>
  );
}

export function InquiryForm({ horseId, horseName, sellerName }: { horseId: string; horseName: string; sellerName: string }) {
  const [result, setResult] = useState<FormResult | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<InquiryInput>({
    resolver: zodResolver(inquirySchema),
    defaultValues: {
      horseId,
      body: `Hello, I'm interested in ${horseName}. Could you tell me more about the horse's health history and whether a pre-purchase vetting would be possible?`,
    },
  });

  const onSubmit = handleSubmit((values) =>
    startTransition(async () => {
      const res = await sendInquiryAction(values);
      setResult(res);
      if (res.ok) reset({ horseId, body: "" });
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <input type="hidden" {...register("horseId")} />
      <div>
        <label htmlFor="inquiry-body" className="eyebrow mb-2 block">Message to {sellerName}</label>
        <textarea
          id="inquiry-body"
          rows={6}
          aria-invalid={!!errors.body}
          aria-describedby={errors.body ? "inquiry-body-error" : undefined}
          className={fieldClass}
          {...register("body")}
        />
        {errors.body && <p id="inquiry-body-error" className="mt-2 text-xs text-red-300">{errors.body.message}</p>}
      </div>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Sending…" : "Send message"}
      </Button>
      <FormStatus result={result} />
      <p className="text-xs leading-relaxed text-mute">
        Your message is stored in your HorseHub inbox. Never send a deposit before you have seen the horse, its passport and an independent vetting.
      </p>
    </form>
  );
}
