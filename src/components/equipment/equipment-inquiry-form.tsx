"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { FormStatus } from "@/components/horse/inquiry-forms";
import { sendEquipmentInquiryAction } from "@/app/(site)/equipment/[slug]/actions";
import type { FormResult } from "@/app/(site)/horses/[slug]/actions";
import { equipmentInquirySchema, type EquipmentInquiryInput } from "@/lib/validation/equipment";

const fieldClass =
  "w-full border border-line-strong bg-ink/60 px-4 py-3 text-sm text-bone placeholder:text-mute focus:border-gold focus:outline-none aria-[invalid=true]:border-red-400/70";

export function EquipmentInquiryForm({ equipmentId, title, sellerName }: { equipmentId: string; title: string; sellerName: string }) {
  const [result, setResult] = useState<FormResult | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<EquipmentInquiryInput>({
    resolver: zodResolver(equipmentInquirySchema),
    defaultValues: { equipmentId, body: `Hello, I'm interested in “${title}”. Is it still available, and could you send a few more photos?` },
  });

  const onSubmit = handleSubmit((values) =>
    startTransition(async () => {
      const res = await sendEquipmentInquiryAction(values);
      setResult(res);
      if (res.ok) reset({ equipmentId, body: "" });
    }),
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <input type="hidden" {...register("equipmentId")} />
      <div>
        <label htmlFor="equipment-inquiry-body" className="eyebrow mb-2 block">Message to {sellerName}</label>
        <textarea
          id="equipment-inquiry-body"
          rows={5}
          aria-invalid={!!errors.body}
          aria-describedby={errors.body ? "equipment-inquiry-error" : undefined}
          className={fieldClass}
          {...register("body")}
        />
        {errors.body && <p id="equipment-inquiry-error" className="mt-2 text-xs text-red-300">{errors.body.message}</p>}
      </div>
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Sending…" : "Send message"}</Button>
      <FormStatus result={result} />
      <p className="text-xs leading-relaxed text-mute">Pay only once you have seen the item or agreed a secure way to pay. Never send money to a stranger by bank transfer before you&apos;ve checked the item.</p>
    </form>
  );
}
