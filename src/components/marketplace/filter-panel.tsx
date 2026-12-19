"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { Loader2, SlidersHorizontal, X } from "lucide-react";
import { CURRENCIES, GENDER_LABELS, GENDERS, HEIGHT_STEPS_CM, TRAINING_LEVEL_LABELS, TRAINING_LEVELS } from "@/lib/domain";
import { cmToHands } from "@/lib/format";
import type { HorseFilters } from "@/lib/search-params";
import { cn } from "@/lib/cn";

type Option = { value: string; label: string; count: number };

type Props = {
  basePath: string;
  filters: HorseFilters;
  /** Facets fixed by the URL path (e.g. /horses-for-sale/breed/hanoverian) are not editable here. */
  locked?: Partial<Record<"breed" | "country" | "discipline", string>>;
  options: { breeds: Option[]; disciplines: Option[]; countries: Option[] };
  activeCount: number;
};

/**
 * Works without JavaScript (plain GET form). With JS, selects and checkboxes
 * apply instantly and empty fields are dropped from the URL.
 */
export function FilterPanel({ basePath, filters, locked = {}, options, activeCount }: Props) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const apply = (form: HTMLFormElement) => {
    const params = new URLSearchParams();
    for (const [k, v] of new FormData(form)) {
      if (typeof v === "string" && v.trim() !== "") params.set(k, v.trim());
    }
    params.delete("page");
    const qs = params.toString();
    startTransition(() => router.push(`${basePath}${qs ? `?${qs}` : ""}`, { scroll: false }));
  };

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    apply(e.currentTarget);
    setOpen(false);
  };
  const autoApply = () => formRef.current && window.matchMedia("(min-width: 1024px)").matches && apply(formRef.current);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-11 items-center gap-2.5 border border-line-strong px-4 text-[0.7rem] uppercase tracking-[0.2em] text-bone lg:hidden"
        aria-controls="filter-panel"
        aria-expanded={open}
      >
        <SlidersHorizontal className="size-4" strokeWidth={1.5} aria-hidden />
        Filters{activeCount > 0 && <span className="text-gold">({activeCount})</span>}
      </button>

      <div
        id="filter-panel"
        className={cn(
          "lg:static lg:block lg:bg-transparent lg:p-0",
          open ? "fixed inset-0 z-[60] block overflow-y-auto bg-ink px-5 pb-28 pt-6" : "hidden",
        )}
      >
        <div className="mb-6 flex items-center justify-between lg:hidden">
          <p className="font-display text-2xl uppercase tracking-wide">Filters</p>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close filters" className="p-2 text-bone">
            <X className="size-6" strokeWidth={1.25} />
          </button>
        </div>

        <form ref={formRef} action={basePath} method="get" onSubmit={onSubmit} aria-label="Filter horses" className="space-y-7">
          {filters.sort && <input type="hidden" name="sort" value={filters.sort} />}

          <Field label="Keyword" htmlFor="f-q">
            <input id="f-q" name="q" type="search" defaultValue={filters.q} placeholder="Name, sire, city…" className={inputCls} />
          </Field>

          {!locked.country && (
            <Field label="Country" htmlFor="f-country">
              <Select id="f-country" name="country" value={filters.country} onChange={autoApply} placeholder="All countries" options={options.countries} />
            </Field>
          )}
          {!locked.breed && (
            <Field label="Breed" htmlFor="f-breed">
              <Select id="f-breed" name="breed" value={filters.breed} onChange={autoApply} placeholder="All breeds" options={options.breeds} />
            </Field>
          )}
          {!locked.discipline && (
            <Field label="Discipline" htmlFor="f-discipline">
              <Select id="f-discipline" name="discipline" value={filters.discipline} onChange={autoApply} placeholder="All disciplines" options={options.disciplines} />
            </Field>
          )}

          <fieldset>
            <legend className={legendCls}>Gender</legend>
            <div className="mt-3 grid grid-cols-4 border border-line">
              {[{ value: "", label: "Any" }, ...GENDERS.map((g) => ({ value: g, label: GENDER_LABELS[g] }))].map((g) => (
                <label key={g.value || "any"} className="relative cursor-pointer border-r border-line last:border-r-0">
                  <input type="radio" name="gender" value={g.value} defaultChecked={(filters.gender ?? "") === g.value} onChange={autoApply} className="peer sr-only" />
                  <span className="flex h-10 items-center justify-center text-[0.68rem] uppercase tracking-[0.14em] text-mute-2 transition-colors peer-checked:bg-gold peer-checked:text-ink peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-gold">
                    {g.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className={legendCls}>Age (years)</legend>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <input aria-label="Minimum age" name="ageMin" type="number" inputMode="numeric" min={0} max={40} defaultValue={filters.ageMin} placeholder="Min" className={inputCls} />
              <input aria-label="Maximum age" name="ageMax" type="number" inputMode="numeric" min={0} max={40} defaultValue={filters.ageMax} placeholder="Max" className={inputCls} />
            </div>
          </fieldset>

          <fieldset>
            <legend className={legendCls}>Height</legend>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <HeightSelect name="heightMin" label="Minimum height" value={filters.heightMin} placeholder="Min" onChange={autoApply} />
              <HeightSelect name="heightMax" label="Maximum height" value={filters.heightMax} placeholder="Max" onChange={autoApply} />
            </div>
          </fieldset>

          <fieldset>
            <legend className={legendCls}>Price</legend>
            <div className="mt-3 grid grid-cols-[1fr_1fr_5.5rem] gap-3">
              <input aria-label="Minimum price" name="priceMin" type="number" inputMode="numeric" min={0} step={500} defaultValue={filters.priceMin} placeholder="Min" className={inputCls} />
              <input aria-label="Maximum price" name="priceMax" type="number" inputMode="numeric" min={0} step={500} defaultValue={filters.priceMax} placeholder="Max" className={inputCls} />
              <select aria-label="Price currency" name="currency" defaultValue={filters.currency ?? "EUR"} className={cn(inputCls, "px-2")}>
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <p className="mt-2 text-[0.7rem] leading-relaxed text-mute">Converted at indicative rates. Listings show the seller&apos;s own currency.</p>
          </fieldset>

          <Field label="Training level" htmlFor="f-level">
            <select id="f-level" name="level" defaultValue={filters.level ?? ""} onChange={autoApply} className={inputCls}>
              <option value="">Any level</option>
              {TRAINING_LEVELS.map((l) => <option key={l} value={l}>{TRAINING_LEVEL_LABELS[l]}</option>)}
            </select>
          </Field>

          <fieldset className="space-y-3">
            <legend className={legendCls}>Seller & media</legend>
            <Check name="verified" label="Verified sellers only" checked={!!filters.verified} onChange={autoApply} />
            <Check name="video" label="With video" checked={!!filters.video} onChange={autoApply} />
          </fieldset>

          <div className="fixed inset-x-0 bottom-0 flex gap-3 border-t border-line bg-ink p-5 lg:static lg:border-0 lg:bg-transparent lg:p-0">
            <button type="submit" className="inline-flex h-12 flex-1 items-center justify-center gap-2 bg-gold text-[0.72rem] font-medium uppercase tracking-[0.22em] text-ink transition-colors hover:bg-gold-soft">
              {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Show results
            </button>
            {activeCount > 0 && (
              <a
                href={basePath}
                onClick={(e) => {
                  e.preventDefault();
                  formRef.current?.reset();
                  setOpen(false);
                  startTransition(() => router.push(basePath, { scroll: false }));
                }}
                className="inline-flex h-12 items-center justify-center border border-line-strong px-5 text-[0.72rem] uppercase tracking-[0.18em] text-bone/80 hover:border-gold hover:text-gold"
              >
                Clear
              </a>
            )}
          </div>
        </form>
      </div>
    </>
  );
}

const inputCls =
  "h-11 w-full border border-line bg-ink-2/60 px-3.5 text-sm text-bone placeholder:text-mute outline-none transition-colors focus:border-gold";
const legendCls = "text-[0.65rem] font-medium uppercase tracking-[0.24em] text-gold";

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className={legendCls}>{label}</label>
      <div className="mt-3">{children}</div>
    </div>
  );
}

function Select({ id, name, value, onChange, placeholder, options }: { id: string; name: string; value?: string; onChange: () => void; placeholder: string; options: Option[] }) {
  return (
    <select id={id} name={name} defaultValue={value ?? ""} onChange={onChange} className={inputCls}>
      <option value="">{placeholder}</option>
      {options.filter((o) => o.count > 0 || o.value === value).map((o) => (
        <option key={o.value} value={o.value}>
          {o.label} ({o.count})
        </option>
      ))}
    </select>
  );
}

function HeightSelect({ name, label, value, placeholder, onChange }: { name: string; label: string; value?: number; placeholder: string; onChange: () => void }) {
  return (
    <select aria-label={label} name={name} defaultValue={value ?? ""} onChange={onChange} className={inputCls}>
      <option value="">{placeholder}</option>
      {HEIGHT_STEPS_CM.map((cm) => (
        <option key={cm} value={cm}>{cmToHands(cm)} ({cm} cm)</option>
      ))}
    </select>
  );
}

function Check({ name, label, checked, onChange }: { name: string; label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm text-bone/85">
      <input type="checkbox" name={name} value="1" defaultChecked={checked} onChange={onChange} className="size-4 accent-[#B99A65]" />
      {label}
    </label>
  );
}
