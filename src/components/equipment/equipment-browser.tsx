import Form from "next/form";
import Link from "next/link";
import { ChevronLeft, ChevronRight, PackageSearch, X } from "lucide-react";
import { EquipmentCard } from "./equipment-card";
import { DidYouMean } from "@/components/marketplace/did-you-mean";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { getEquipmentFacets, searchEquipment, type EquipmentFacets } from "@/lib/data/equipment";
import { CURRENCIES, EQUIPMENT_CATEGORIES, EQUIPMENT_CATEGORY_INFO, EQUIPMENT_SORTS, ITEM_CONDITION_LABELS, ITEM_CONDITIONS } from "@/lib/domain";
import { categoryFromSlug, equipmentQuery, parseEquipmentFilters, type EquipmentFilters } from "@/lib/equipment-filters";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";

const BASE = "/equipment";
const control = "h-11 w-full border border-line-strong bg-ink/60 px-3 text-sm text-bone focus:border-gold focus:outline-none";
const label = "eyebrow mb-2 block";

/** Reads searchParams (request-time), so it must be rendered inside <Suspense>. */
export async function EquipmentBrowser({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseEquipmentFilters(await searchParams);
  const [result, facets] = await Promise.all([searchEquipment(filters), getEquipmentFacets()]);
  const chips = buildChips(filters, facets);

  return (
    <>
      <CategoryStrip filters={filters} facets={facets} />

      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[17rem_1fr] xl:gap-14">
        <aside aria-label="Filters" className="lg:sticky lg:top-28 lg:self-start">
          <Form action={BASE} className="space-y-6" key={equipmentQuery(filters)}>
            {filters.category && <input type="hidden" name="category" value={filters.category} />}
            <div>
              <label htmlFor="eq-q" className={label}>Search</label>
              <input id="eq-q" name="q" defaultValue={filters.q ?? ""} placeholder="Brand, model, size…" className={control} />
            </div>
            <div>
              <label htmlFor="eq-condition" className={label}>Condition</label>
              <select id="eq-condition" name="condition" defaultValue={filters.condition ?? ""} className={control}>
                <option value="">Any condition</option>
                {ITEM_CONDITIONS.map((c) => <option key={c} value={c}>{ITEM_CONDITION_LABELS[c]} ({facets.conditions[c] ?? 0})</option>)}
              </select>
            </div>
            {facets.disciplines.length > 0 && (
              <div>
                <label htmlFor="eq-discipline" className={label}>Discipline</label>
                <select id="eq-discipline" name="discipline" defaultValue={filters.discipline ?? ""} className={control}>
                  <option value="">Any discipline</option>
                  {facets.disciplines.map((d) => <option key={d.value} value={d.value}>{d.label} ({d.count})</option>)}
                </select>
              </div>
            )}
            {facets.countries.length > 0 && (
              <div>
                <label htmlFor="eq-country" className={label}>Country</label>
                <select id="eq-country" name="country" defaultValue={filters.country ?? ""} className={control}>
                  <option value="">Anywhere</option>
                  {facets.countries.map((c) => <option key={c.value} value={c.value}>{c.label} ({c.count})</option>)}
                </select>
              </div>
            )}
            <fieldset>
              <legend className={label}>Price</legend>
              <div className="grid grid-cols-[1fr_1fr_5rem] gap-2">
                <input name="priceMin" inputMode="numeric" aria-label="Minimum price" placeholder="Min" defaultValue={filters.priceMin ?? ""} className={control} />
                <input name="priceMax" inputMode="numeric" aria-label="Maximum price" placeholder="Max" defaultValue={filters.priceMax ?? ""} className={control} />
                <select name="currency" aria-label="Currency" defaultValue={filters.currency ?? "EUR"} className={control}>
                  {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </fieldset>
            <div>
              <label htmlFor="eq-sort" className={label}>Sort</label>
              <select id="eq-sort" name="sort" defaultValue={filters.sort ?? "newest"} className={control}>
                {EQUIPMENT_SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-4">
              <Button type="submit" className="flex-1">Apply</Button>
              {chips.length > 0 && <Link href={BASE} className="text-[0.7rem] uppercase tracking-[0.2em] text-mute hover:text-bone">Clear</Link>}
            </div>
          </Form>
        </aside>

        <section aria-labelledby="eq-results" className="min-w-0">
          <div className="border-b border-line pb-5">
            <h2 id="eq-results" className="text-sm uppercase tracking-[0.2em] text-bone/80" aria-live="polite">
              <span className="font-display text-2xl tracking-wide text-bone">{formatNumber(result.total)}</span> {result.total === 1 ? "item" : "items"} found
            </h2>
          </div>

          {chips.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2" aria-label="Active filters">
              {chips.map((chip) => (
                <li key={chip.key}>
                  <Link
                    href={`${BASE}${equipmentQuery(filters, { ...chip.remove, page: undefined })}`}
                    scroll={false}
                    className="inline-flex items-center gap-2 border border-line-strong px-3 py-1.5 text-xs text-bone/85 transition-colors hover:border-gold hover:text-gold"
                    aria-label={`Remove filter: ${chip.label}`}
                  >
                    {chip.label}
                    <X className="size-3" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {result.items.length === 0 ? (
            <div className="mt-10">
              {result.suggestion && <DidYouMean suggestion={result.suggestion} href={`${BASE}${equipmentQuery({ q: result.suggestion })}`} />}
              <EmptyState
                icon={PackageSearch}
                title={facets.total === 0 ? "No equipment listed yet" : "Nothing matches yet"}
                description={
                  facets.total === 0
                    ? "Saddles, bridles, rugs, rider wear and horseboxes will appear here as sellers list them. Have something to sell?"
                    : "Try another category or remove a filter. New items are listed every week."
                }
                action={facets.total === 0 ? { href: "/dashboard/equipment/new", label: "List an item" } : { href: BASE, label: "Clear filters" }}
              />
            </div>
          ) : (
            <>
              <div className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 2xl:grid-cols-3">
                {result.items.map((it, i) => <EquipmentCard key={it.id} item={it} priority={i < 2} />)}
              </div>
              <Pagination filters={filters} page={result.page} pageCount={result.pageCount} />
            </>
          )}
        </section>
      </div>
    </>
  );
}

function CategoryStrip({ filters, facets }: { filters: EquipmentFilters; facets: EquipmentFacets }) {
  const active = categoryFromSlug(filters.category);
  const link = (slug?: string) => `${BASE}${equipmentQuery(filters, { category: slug, page: undefined })}`;
  const cls = (on: boolean) =>
    cn("inline-flex items-center gap-2 whitespace-nowrap border px-4 py-2 text-[0.72rem] uppercase tracking-[0.18em] transition-colors",
      on ? "border-gold bg-gold text-ink" : "border-line-strong text-bone/80 hover:border-gold hover:text-gold");
  return (
    <nav aria-label="Equipment categories" className="-mx-4 overflow-x-auto px-4 scrollbar-none">
      <ul className="flex gap-2 pb-1">
        <li><Link href={link(undefined)} className={cls(!active)} aria-current={!active ? "page" : undefined}>All <span className={active ? "opacity-70" : undefined}>{facets.total}</span></Link></li>
        {EQUIPMENT_CATEGORIES.map((c) => {
          const info = EQUIPMENT_CATEGORY_INFO[c];
          const count = facets.categories[c] ?? 0;
          if (count === 0 && active !== c) return null;
          return (
            <li key={c}>
              <Link href={link(info.slug)} className={cls(active === c)} aria-current={active === c ? "page" : undefined}>
                {info.label} <span className={active === c ? undefined : "opacity-70"}>{count}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Pagination({ filters, page, pageCount }: { filters: EquipmentFilters; page: number; pageCount: number }) {
  if (pageCount <= 1) return null;
  const href = (p: number) => `${BASE}${equipmentQuery(filters, { page: p === 1 ? undefined : p })}`;
  const cls = "inline-flex size-11 items-center justify-center border border-line-strong text-sm text-bone/80 transition-colors hover:border-gold hover:text-gold";
  return (
    <nav aria-label="Pagination" className="mt-16 flex items-center justify-center gap-2">
      {page > 1 && <Link href={href(page - 1)} rel="prev" className={cls} aria-label="Previous page"><ChevronLeft className="size-4" /></Link>}
      <span className="px-4 text-sm text-mute-2">Page {page} of {pageCount}</span>
      {page < pageCount && <Link href={href(page + 1)} rel="next" className={cls} aria-label="Next page"><ChevronRight className="size-4" /></Link>}
    </nav>
  );
}

type Chip = { key: string; label: string; remove: Partial<Record<keyof EquipmentFilters, undefined>> };

function buildChips(f: EquipmentFilters, facets: EquipmentFacets): Chip[] {
  const chips: Chip[] = [];
  const category = categoryFromSlug(f.category);
  if (f.q) chips.push({ key: "q", label: `“${f.q}”`, remove: { q: undefined } });
  if (category) chips.push({ key: "category", label: EQUIPMENT_CATEGORY_INFO[category].label, remove: { category: undefined } });
  if (f.condition) chips.push({ key: "condition", label: ITEM_CONDITION_LABELS[f.condition], remove: { condition: undefined } });
  if (f.discipline) chips.push({ key: "discipline", label: facets.disciplines.find((d) => d.value === f.discipline)?.label ?? f.discipline, remove: { discipline: undefined } });
  if (f.country) chips.push({ key: "country", label: facets.countries.find((c) => c.value === f.country)?.label ?? f.country, remove: { country: undefined } });
  if (f.priceMin !== undefined || f.priceMax !== undefined) {
    chips.push({
      key: "price",
      label: `${f.currency ?? "EUR"} ${f.priceMin !== undefined ? formatNumber(f.priceMin) : "0"} – ${f.priceMax !== undefined ? formatNumber(f.priceMax) : "any"}`,
      remove: { priceMin: undefined, priceMax: undefined, currency: undefined },
    });
  }
  return chips;
}

export function EquipmentBrowserSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading equipment" className="animate-pulse">
      <div className="h-10 w-full bg-ink-2" />
      <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[17rem_1fr]">
        <div className="hidden h-96 bg-ink-2 lg:block" />
        <div className="grid gap-6 sm:grid-cols-2 2xl:grid-cols-3">{[0, 1, 2, 3].map((i) => <div key={i} className="aspect-[4/5] bg-ink-2" />)}</div>
      </div>
    </div>
  );
}
