"use client";

import { useMemo, useState } from "react";
import type { ForgottenPage } from "@/lib/types";
import { GraveyardEntry } from "./GraveyardEntry";

interface GraveyardProps {
  pages: ForgottenPage[];
  onOpenInTimeMachine: (page: ForgottenPage) => void;
}

type FilterKey = "all" | "gone" | "redirected" | "alive" | "other";
type SortKey = "heuristic" | "oldest";

const PAGE_LIMIT = 8;

export function Graveyard({ pages, onOpenInTimeMachine }: GraveyardProps) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [sort, setSort] = useState<SortKey>("heuristic");
  const [showAll, setShowAll] = useState(false);

  const counts = useMemo(() => {
    const value = { all: pages.length, gone: 0, redirected: 0, alive: 0, other: 0 };
    for (const page of pages) {
      const state = page.current?.state;
      if (state === "gone") value.gone += 1;
      else if (state === "redirected") value.redirected += 1;
      else if (state === "alive") value.alive += 1;
      else value.other += 1;
    }
    return value;
  }, [pages]);

  const filtered = useMemo(() => {
    const matching = pages.filter((page) => {
      const state = page.current?.state;
      if (filter === "all") return true;
      if (filter === "other") return !state || state === "blocked" || state === "error";
      return state === filter;
    });
    return [...matching].sort((a, b) => {
      if (sort === "oldest") return a.first_seen.localeCompare(b.first_seen);
      return b.score - a.score || a.first_seen.localeCompare(b.first_seen);
    });
  }, [pages, filter, sort]);

  const visible = showAll ? filtered : filtered.slice(0, PAGE_LIMIT);

  if (pages.length === 0) {
    return (
      <div className="border-t border-[var(--border)] py-6 text-sm text-[var(--text-dim)]">
        No archived page paths were found for this domain.
      </div>
    );
  }

  const filters: [FilterKey, string, number][] = [
    ["all", "All", counts.all],
    ["gone", "Unavailable", counts.gone],
    ["redirected", "Redirects", counts.redirected],
    ["alive", "Responding", counts.alive],
    ["other", "Other / unchecked", counts.other],
  ];

  return (
    <div className="border-t border-[var(--border)]">
      <div className="flex flex-col gap-3 border-b border-[var(--border)] py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2" role="group" aria-label="Filter historical paths">
          {filters.map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => {
                setFilter(key);
                setShowAll(false);
              }}
              className={`text-xs transition-colors ${filter === key ? "font-semibold text-[var(--text)] underline decoration-[var(--relic)] underline-offset-4" : "text-[var(--text-dim)] hover:text-[var(--text)]"}`}
            >
              {label} <span className="font-mono text-[var(--text-dim)]">{count}</span>
            </button>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[var(--text-dim)]">
          <span>Order</span>
          <select
            aria-label="Order historical paths"
            value={sort}
            onChange={(event) => setSort(event.target.value as SortKey)}
            className="h-8 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--text)]"
          >
            <option value="heuristic">Suggested order (heuristic)</option>
            <option value="oldest">Oldest capture first</option>
          </select>
        </label>
      </div>

      <p className="py-2 text-xs leading-relaxed text-[var(--text-dim)]">
        Paths are discovered from public Wayback captures. The suggested order is a simple URL-and-age heuristic, not a measure of importance. Status reflects one recent ordinary request and may differ by region or access policy.
      </p>

      {filtered.length === 0 ? (
        <p className="py-5 text-sm text-[var(--text-dim)]">No archived paths match this filter.</p>
      ) : (
        <div>
          {visible.map((page) => (
            <GraveyardEntry
              key={page.path}
              page={page}
              onOpenInTimeMachine={onOpenInTimeMachine}
            />
          ))}
        </div>
      )}

      {filtered.length > PAGE_LIMIT && (
        <div className="border-t border-[var(--border)] py-3">
          <button
            type="button"
            onClick={() => setShowAll((current) => !current)}
            className="text-xs text-[var(--signal)] underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--signal)]"
          >
            {showAll ? "Show fewer paths" : `Show all ${filtered.length} paths`}
          </button>
        </div>
      )}
    </div>
  );
}
