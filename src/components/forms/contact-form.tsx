"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { FormMessage, SelectField, TextAreaField, TextField } from "./field";
import { sendContactMessage, type ContactResult } from "@/app/(site)/contact/actions";
import { CONTACT_TOPICS, contactSchema, type ContactInput } from "@/lib/validation/contact";

export function ContactForm() {
  const [result, setResult] = useState<ContactResult | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ContactInput>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: "", email: "", topic: "Buying a horse", body: "", company: "" },
  });

  if (result?.ok) return <FormMessage kind="success">{result.message}</FormMessage>;

  return (
    <form
      noValidate
      className="grid gap-6 sm:grid-cols-2"
      onSubmit={handleSubmit((values) =>
        startTransition(async () => {
          const res = await sendContactMessage(values);
          setResult(res);
          if (res.ok) reset();
        }),
      )}
    >
      <TextField label="Name" autoComplete="name" error={errors.name?.message} {...register("name")} />
      <TextField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      <SelectField label="Topic" className="sm:col-span-2" error={errors.topic?.message} {...register("topic")}>
        {CONTACT_TOPICS.map((t) => <option key={t} value={t}>{t}</option>)}
      </SelectField>
      <TextAreaField label="Message" rows={7} className="sm:col-span-2" error={errors.body?.message} {...register("body")} />
      {/* Honeypot: hidden from people and assistive tech */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>Company<input tabIndex={-1} autoComplete="off" {...register("company")} /></label>
      </div>
      <div className="flex flex-col gap-4 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-mute">We use your details only to reply to this message.</p>
        <Button type="submit" disabled={pending}>{pending ? "Sending…" : "Send message"}</Button>
      </div>
      {result && !result.ok && <FormMessage kind="error" className="sm:col-span-2">{result.error}</FormMessage>}
    </form>
  );
}
