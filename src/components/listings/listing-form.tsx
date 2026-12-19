"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { SelectField, TextAreaField, TextField } from "@/components/forms/field";
import { createListingAction, updateListingAction, type ListingResult } from "@/app/(site)/dashboard/listings/actions";
import { CURRENCIES, GENDER_LABELS, GENDERS, TRAINING_LEVEL_LABELS, TRAINING_LEVELS } from "@/lib/domain";
import { cmToHands } from "@/lib/format";
import { listingSchema, type ListingData, type ListingInput } from "@/lib/validation/listing";
import { cn } from "@/lib/cn";

type Option = { id: string; name: string };
export type ListingFormOptions = { breeds: Option[]; disciplines: Option[]; countries: Option[]; stables: Option[] };

type Props = {
  mode: "create" | "edit";
  horseId?: string;
  defaults: ListingInput;
  options: ListingFormOptions;
  /** Read-only view, e.g. for archived listings. */
  disabled?: boolean;
};

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-6 border-t border-line pt-8 sm:grid-cols-2">
      <legend className="sr-only">{title}</legend>
      <div className="sm:col-span-2">
        <h3 className="text-xl uppercase tracking-wide text-bone" aria-hidden>{title}</h3>
        {description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-mute-2">{description}</p>}
      </div>
      {children}
    </fieldset>
  );
}

export function ListingForm({ mode, horseId, defaults, options, disabled }: Props) {
  const router = useRouter();
  const [result, setResult] = useState<ListingResult | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, control, setError, formState: { errors, isDirty } } = useForm<ListingInput, unknown, ListingData>({
    resolver: zodResolver(listingSchema),
    defaultValues: defaults,
  });
  const [heightCm, priceOnRequest, description] = useWatch({ control, name: ["heightCm", "priceOnRequest", "description"] });
  const height = Number(heightCm);

  const onSubmit = handleSubmit(
    (values) => {
      // Cleared outside the transition so an old error doesn't linger while saving.
      setResult(null);
      startTransition(async () => {
        // Server actions receive the raw form values and validate them again.
        const raw = values as unknown as ListingInput;
        const res = mode === "create" ? await createListingAction(raw) : await updateListingAction(horseId!, raw);
        setResult(res);
        if (!res.ok && res.fieldErrors) {
          for (const [key, message] of Object.entries(res.fieldErrors)) setError(key as keyof ListingInput, { message });
        }
        if (res.ok && mode === "edit") router.refresh();
      });
    },
    () => setResult({ ok: false, error: "Please check the highlighted fields." }),
  );

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-12">
      <fieldset disabled={disabled} className="space-y-12 disabled:opacity-60">
        <Section title="The horse">
          <TextField label="Name" error={errors.name?.message} {...register("name")} />
          <SelectField label="Breed" error={errors.breedId?.message} {...register("breedId")}>
            <option value="">Choose a breed</option>
            {options.breeds.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </SelectField>
          <fieldset className="sm:col-span-2">
            <legend className="eyebrow mb-3">Gender</legend>
            <div className="flex flex-wrap gap-3">
              {GENDERS.map((g) => (
                <label key={g} className="flex cursor-pointer items-center gap-2 border border-line-strong px-4 py-2.5 text-sm text-bone/85 has-[:checked]:border-gold has-[:checked]:text-bone">
                  <input type="radio" value={g} className="accent-[var(--color-gold)]" {...register("gender")} />
                  {GENDER_LABELS[g]}
                </label>
              ))}
            </div>
            {errors.gender && <p className="mt-2 text-xs text-red-300">{errors.gender.message}</p>}
          </fieldset>
          <TextField label="Date of birth" type="date" error={errors.birthDate?.message} {...register("birthDate")} />
          <TextField
            label="Height (cm at the withers)"
            inputMode="numeric"
            error={errors.heightCm?.message}
            hint={height >= 70 && height <= 215 ? `≈ ${cmToHands(height)}` : "1 hand = 10.16 cm"}
            {...register("heightCm")}
          />
          <TextField label="Colour" placeholder="e.g. Bay, Grey, Chestnut" error={errors.color?.message} {...register("color")} />
          <SelectField label="Training level" error={errors.trainingLevel?.message} {...register("trainingLevel")}>
            {TRAINING_LEVELS.map((l) => <option key={l} value={l}>{TRAINING_LEVEL_LABELS[l]}</option>)}
          </SelectField>
          <fieldset className="sm:col-span-2">
            <legend className="eyebrow mb-3">Disciplines <span className="normal-case tracking-normal text-mute">(up to 4)</span></legend>
            <div className="flex flex-wrap gap-3">
              {options.disciplines.map((d) => (
                <label key={d.id} className="flex cursor-pointer items-center gap-2 border border-line-strong px-4 py-2.5 text-sm text-bone/85 has-[:checked]:border-gold has-[:checked]:text-bone">
                  <input type="checkbox" value={d.id} className="accent-[var(--color-gold)]" {...register("disciplineIds")} />
                  {d.name}
                </label>
              ))}
            </div>
            {errors.disciplineIds && <p className="mt-2 text-xs text-red-300">{errors.disciplineIds.message}</p>}
          </fieldset>
        </Section>

        <Section title="Description" description="Buyers read this first. Cover temperament, training and competition history, health, and why the horse is for sale.">
          <TextField
            label="Headline"
            className="sm:col-span-2"
            placeholder="e.g. Elegant young dressage prospect with three exceptional paces"
            error={errors.headline?.message}
            {...register("headline")}
          />
          <TextAreaField
            label="About the horse"
            rows={10}
            className="sm:col-span-2"
            error={errors.description?.message}
            hint={`${description?.trim().length ?? 0} / 5,000 characters — leave a blank line between paragraphs.`}
            {...register("description")}
          />
        </Section>

        <Section title="Price & location">
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <TextField label="Asking price" inputMode="numeric" readOnly={priceOnRequest} className={priceOnRequest ? "opacity-50" : undefined} error={errors.price?.message} {...register("price")} />
            <SelectField label="Currency" {...register("currency")}>
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </SelectField>
          </div>
          <label className="flex items-center gap-3 self-end pb-3 text-sm text-bone/85">
            <input type="checkbox" className="size-4 accent-[var(--color-gold)]" {...register("priceOnRequest")} />
            Price on request
          </label>
          <SelectField label="Country" error={errors.countryId?.message} {...register("countryId")}>
            <option value="">Choose a country</option>
            {options.countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </SelectField>
          <TextField label="Town or region" error={errors.city?.message} {...register("city")} />
          {options.stables.length > 0 && (
            <SelectField label="Stable" error={errors.stableId?.message} {...register("stableId")}>
              <option value="">No stable</option>
              {options.stables.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </SelectField>
          )}
        </Section>

        <Section
          title="Pedigree & identification"
          description="Shown on the listing as seller-declared until our team has checked it against documents. Microchip and passport numbers are partly hidden on the public page."
        >
          <TextField label="Sire" error={errors.sire?.message} {...register("sire")} />
          <TextField label="Dam" error={errors.dam?.message} {...register("dam")} />
          <TextField label="Dam sire" error={errors.damSire?.message} {...register("damSire")} />
          <TextField label="Studbook" placeholder="e.g. Hanoverian, KWPN, PRE" error={errors.studbook?.message} {...register("studbook")} />
          <TextField label="UELN" placeholder="15 characters" error={errors.ueln?.message} {...register("ueln")} />
          <TextField label="Microchip" error={errors.microchip?.message} {...register("microchip")} />
          <TextField label="Passport number" error={errors.passportNumber?.message} {...register("passportNumber")} />
        </Section>
      </fieldset>

      <div className={cn("sticky bottom-0 z-10 -mx-4 flex flex-col gap-4 border-t border-line bg-ink/95 px-4 py-5 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between", disabled && "hidden")}>
        <div className="min-h-5 text-sm" aria-live="polite">
          {result && (result.ok ? <span className="text-gold">{result.message ?? "Saved."}</span> : <span className="text-red-300">{result.error}</span>)}
          {!result && mode === "edit" && isDirty && <span className="text-mute">Unsaved changes</span>}
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : mode === "create" ? "Save draft & add photos" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
