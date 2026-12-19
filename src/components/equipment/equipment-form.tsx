"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { SelectField, TextAreaField, TextField } from "@/components/forms/field";
import { createEquipmentAction, updateEquipmentAction, type EquipmentResult } from "@/app/(site)/dashboard/equipment/actions";
import { CURRENCIES, EQUIPMENT_CATEGORIES, EQUIPMENT_CATEGORY_INFO, ITEM_CONDITION_LABELS, ITEM_CONDITIONS } from "@/lib/domain";
import { equipmentSchema, type EquipmentData, type EquipmentInput } from "@/lib/validation/equipment";
import { cn } from "@/lib/cn";

type Option = { id: string; name: string };
export type EquipmentFormOptions = { disciplines: Option[]; countries: Option[] };

type Props = {
  mode: "create" | "edit";
  equipmentId?: string;
  defaults: EquipmentInput;
  options: EquipmentFormOptions;
  disabled?: boolean;
};

const chip = "flex cursor-pointer items-center gap-2 border border-line-strong px-4 py-2.5 text-sm text-bone/85 has-[:checked]:border-gold has-[:checked]:text-bone";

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

export function EquipmentForm({ mode, equipmentId, defaults, options, disabled }: Props) {
  const router = useRouter();
  const [result, setResult] = useState<EquipmentResult | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, control, setError, formState: { errors, isDirty } } = useForm<EquipmentInput, unknown, EquipmentData>({
    resolver: zodResolver(equipmentSchema),
    defaultValues: defaults,
  });
  const [description, category] = useWatch({ control, name: ["description", "category"] });

  const onSubmit = handleSubmit(
    (values) => {
      // Cleared outside the transition so an old error doesn't linger while saving.
      setResult(null);
      startTransition(async () => {
        const raw = values as unknown as EquipmentInput;
        const res = mode === "create" ? await createEquipmentAction(raw) : await updateEquipmentAction(equipmentId!, raw);
        setResult(res);
        if (!res.ok && res.fieldErrors) {
          for (const [key, message] of Object.entries(res.fieldErrors)) setError(key as keyof EquipmentInput, { message });
        }
        if (res.ok && mode === "edit") router.refresh();
      });
    },
    () => setResult({ ok: false, error: "Please check the highlighted fields." }),
  );

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-12">
      <fieldset disabled={disabled} className="space-y-12 disabled:opacity-60">
        <Section title="The item">
          <TextField label="Title" className="sm:col-span-2" placeholder="e.g. Passier Grand Gilbert dressage saddle, 17.5 in" error={errors.title?.message} {...register("title")} />
          <SelectField
            label="Category"
            error={errors.category?.message}
            hint={category ? EQUIPMENT_CATEGORY_INFO[category as keyof typeof EQUIPMENT_CATEGORY_INFO]?.description : undefined}
            {...register("category")}
          >
            <option value="">Choose a category</option>
            {EQUIPMENT_CATEGORIES.map((c) => <option key={c} value={c}>{EQUIPMENT_CATEGORY_INFO[c].label}</option>)}
          </SelectField>
          <TextField label="Brand" placeholder="e.g. Passier, Equiline, Böckmann" error={errors.brand?.message} {...register("brand")} />
          <TextField label="Size" placeholder="e.g. 17.5 in seat, Full, 6'3, 58 cm" error={errors.size?.message} {...register("size")} />
          <fieldset className="sm:col-span-2">
            <legend className="eyebrow mb-3">Condition</legend>
            <div className="flex flex-wrap gap-3">
              {ITEM_CONDITIONS.map((c) => (
                <label key={c} className={chip}>
                  <input type="radio" value={c} className="accent-[var(--color-gold)]" {...register("condition")} />
                  {ITEM_CONDITION_LABELS[c]}
                </label>
              ))}
            </div>
            {errors.condition && <p className="mt-2 text-xs text-red-300">{errors.condition.message}</p>}
          </fieldset>
          <fieldset className="sm:col-span-2">
            <legend className="eyebrow mb-3">Suited to <span className="normal-case tracking-normal text-mute">(optional, up to 4)</span></legend>
            <div className="flex flex-wrap gap-3">
              {options.disciplines.map((d) => (
                <label key={d.id} className={chip}>
                  <input type="checkbox" value={d.id} className="accent-[var(--color-gold)]" {...register("disciplineIds")} />
                  {d.name}
                </label>
              ))}
            </div>
            {errors.disciplineIds && <p className="mt-2 text-xs text-red-300">{errors.disciplineIds.message}</p>}
          </fieldset>
        </Section>

        <Section title="Description" description="Be precise: measurements, age, signs of wear or repairs, and what is included. Buyers trust honest descriptions.">
          <TextAreaField
            label="About the item"
            rows={8}
            className="sm:col-span-2"
            error={errors.description?.message}
            hint={`${description?.trim().length ?? 0} / 3,000 characters`}
            {...register("description")}
          />
        </Section>

        <Section title="Price & location">
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <TextField label="Asking price" inputMode="numeric" error={errors.price?.message} {...register("price")} />
            <SelectField label="Currency" {...register("currency")}>
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </SelectField>
          </div>
          <div aria-hidden className="hidden sm:block" />
          <SelectField label="Country" error={errors.countryId?.message} {...register("countryId")}>
            <option value="">Choose a country</option>
            {options.countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </SelectField>
          <TextField label="Town or region" error={errors.city?.message} {...register("city")} />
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
