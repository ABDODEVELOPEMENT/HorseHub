import Link from "next/link";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import { HorseCard, HorseCardSkeleton } from "@/components/horse/horse-card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterPanel } from "./filter-panel";
import { DidYouMean } from "./did-you-mean";
import { SortSelect } from "./sort-select";
import { searchHorses } from "@/lib/data/horses";
import { getFilterOptions, type FilterOptions } from "@/lib/data/taxonomy";
import { GENDER_LABELS, TRAINING_LEVEL_LABELS } from "@/lib/domain";
import { cmToHands, formatNumber } from "@/lib/format";
import { filtersToQuery, parseHorseFilters, type HorseFilters } from "@/lib/search-params";

type Locked = Partial<Record<"breed" | "country" | "discipline", string>>;

type Props = {
  basePath: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
  locked?: Locked;
};

/** Reads searchParams (request-time), so it must be rendered inside <Suspense>. */
export async function MarketplaceView({ basePath, searchParams, locked = {} }: Props) {
  const userFilters = parseHorseFilters(await searchParams);
  // Path facets always win over query params.
  const filters: HorseFilters = { ...userFilters, ...locked };
  const [result, options] = await Promise.all([searchHorses(filters), getFilterOptions()]);
  const chips = buildChips(userFilters, options, locked);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[17rem_1fr] xl:gap-14">
      <aside aria-label="Filters" className="lg:sticky lg:top-28 lg:max-h-[calc(100dvh-8rem)] lg:self-start lg:overflow-y-auto lg:pr-2 lg:scrollbar-none">
        <FilterPanel key={filtersToQuery(userFilters)} basePath={basePath} filters={userFilters} locked={locked} options={options} activeCount={chips.length} />
      </aside>

      <section aria-labelledby="results-heading" className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
          <h2 id="results-heading" className="text-sm uppercase tracking-[0.2em] text-bone/80" aria-live="polite">
            <span className="font-display text-2xl tracking-wide text-bone">{formatNumber(result.total)}</span>{" "}
            {result.total === 1 ? "horse" : "horses"} found
          </h2>
          <SortSelect key={userFilters.sort ?? "featured"} basePath={basePath} filters={userFilters} />
        </div>

        {chips.length > 0 && (
          <ul className="mt-5 flex flex-wrap gap-2" aria-label="Active filters">
            {chips.map((chip) => (
              <li key={chip.key}>
                <Link
                  href={`${basePath}${filtersToQuery(userFilters, { ...chip.remove, page: undefined })}`}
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
            {result.suggestion && <DidYouMean suggestion={result.suggestion} href={`${basePath}${filtersToQuery({ q: result.suggestion })}`} />}
            <EmptyState
              icon={Search}
              title="No horses match yet"
              description="Try widening your price or height range, or removing a filter. New horses are listed every week."
              action={{ href: basePath, label: "Clear filters" }}
            />
          </div>
        ) : (
          <>
            <div className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 2xl:grid-cols-3">
              {result.items.map((h, i) => (
                <HorseCard key={h.id} horse={h} now={result.now} priority={i < 2} />
              ))}
            </div>
            <Pagination basePath={basePath} filters={userFilters} page={result.page} pageCount={result.pageCount} />
          </>
        )}
      </section>
    </div>
  );
}

function Pagination({ basePath, filters, page, pageCount }: { basePath: string; filters: HorseFilters; page: number; pageCount: number }) {
  if (pageCount <= 1) return null;
  const href = (p: number) => `${basePath}${filtersToQuery(filters, { page: p === 1 ? undefined : p })}`;
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1);
  return (
    <nav aria-label="Pagination" className="mt-16 flex items-center justify-center gap-2">
      {page > 1 && (
        <Link href={href(page - 1)} rel="prev" className={pageCls} aria-label="Previous page"><ChevronLeft className="size-4" /></Link>
      )}
      {pages.map((p, i) => (
        <span key={p} className="flex items-center gap-2">
          {i > 0 && pages[i - 1] !== p - 1 && <span className="px-1 text-mute">…</span>}
          <Link href={href(p)} aria-current={p === page ? "page" : undefined} className={`${pageCls} ${p === page ? "border-gold bg-gold text-ink" : ""}`}>
            {p}
          </Link>
        </span>
      ))}
      {page < pageCount && (
        <Link href={href(page + 1)} rel="next" className={pageCls} aria-label="Next page"><ChevronRight className="size-4" /></Link>
      )}
    </nav>
  );
}

const pageCls = "inline-flex size-11 items-center justify-center border border-line-strong text-sm text-bone/80 transition-colors hover:border-gold hover:text-gold";

type Chip = { key: string; label: string; remove: Partial<Record<keyof HorseFilters, undefined>> };

function buildChips(f: HorseFilters, o: FilterOptions, locked: Locked): Chip[] {
  const name = (list: { value: string; label: string }[], v?: string) => list.find((x) => x.value === v)?.label ?? v;
  const chips: Chip[] = [];
  const cur = f.currency ?? "EUR";
  if (f.q) chips.push({ key: "q", label: `“${f.q}”`, remove: { q: undefined } });
  if (f.country && !locked.country) chips.push({ key: "country", label: name(o.countries, f.country)!, remove: { country: undefined } });
  if (f.breed && !locked.breed) chips.push({ key: "breed", label: name(o.breeds, f.breed)!, remove: { breed: undefined } });
  if (f.discipline && !locked.discipline) chips.push({ key: "discipline", label: name(o.disciplines, f.discipline)!, remove: { discipline: undefined } });
  if (f.gender) chips.push({ key: "gender", label: GENDER_LABELS[f.gender], remove: { gender: undefined } });
  if (f.level) chips.push({ key: "level", label: TRAINING_LEVEL_LABELS[f.level], remove: { level: undefined } });
  if (f.ageMin !== undefined || f.ageMax !== undefined)
    chips.push({ key: "age", label: `Age ${f.ageMin ?? 0}–${f.ageMax ?? "any"}`, remove: { ageMin: undefined, ageMax: undefined } });
  if (f.heightMin !== undefined || f.heightMax !== undefined)
    chips.push({
      key: "height",
      label: `Height ${f.heightMin ? cmToHands(f.heightMin) : "any"} – ${f.heightMax ? cmToHands(f.heightMax) : "any"}`,
      remove: { heightMin: undefined, heightMax: undefined },
    });
  if (f.priceMin !== undefined || f.priceMax !== undefined)
    chips.push({
      key: "price",
      label: `${cur} ${f.priceMin !== undefined ? formatNumber(f.priceMin) : "0"} – ${f.priceMax !== undefined ? formatNumber(f.priceMax) : "any"}`,
      remove: { priceMin: undefined, priceMax: undefined, currency: undefined },
    });
  if (f.verified) chips.push({ key: "verified", label: "Verified sellers", remove: { verified: undefined } });
  if (f.video) chips.push({ key: "video", label: "With video", remove: { video: undefined } });
  return chips;
}

export function MarketplaceSkeleton() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[17rem_1fr] xl:gap-14" aria-busy="true" aria-label="Loading horses">
      <div className="hidden space-y-6 lg:block">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="space-y-3">
            <div className="h-2.5 w-20 bg-ink-3" />
            <div className="h-11 w-full bg-ink-2" />
          </div>
        ))}
      </div>
      <div>
        <div className="h-12 border-b border-line" />
        <div className="mt-10 grid gap-x-6 gap-y-12 sm:grid-cols-2 2xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => <HorseCardSkeleton key={i} />)}
        </div>
      </div>
    </div>
  );
}
