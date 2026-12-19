"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { SORT_OPTIONS } from "@/lib/domain";
import { filtersToQuery, type HorseFilters } from "@/lib/search-params";

export function SortSelect({ basePath, filters }: { basePath: string; filters: HorseFilters }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <label className="flex items-center gap-3 text-[0.68rem] uppercase tracking-[0.2em] text-mute">
      <span className="hidden sm:inline">Sort</span>
      <select
        aria-label="Sort results"
        defaultValue={filters.sort ?? "featured"}
        disabled={pending}
        onChange={(e) =>
          startTransition(() =>
            router.push(`${basePath}${filtersToQuery(filters, { sort: e.target.value === "featured" ? undefined : e.target.value, page: undefined })}`, { scroll: false }),
          )
        }
        className="h-11 border border-line-strong bg-ink px-3 text-[0.72rem] normal-case tracking-normal text-bone outline-none focus:border-gold"
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}
