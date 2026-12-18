"use client";

import { useMemo, useState } from "react";
import type { ForgottenPage } from "@/lib/types";
import { Chip } from "@/components/ui/Chip";
import { GraveyardEntry } from "./GraveyardEntry";

interface GraveyardProps {
  pages: ForgottenPage[];
  onOpenInTimeMachine: (page: ForgottenPage) => void;
}

type FilterKey = "all" | "gone" | "redirected" | "alive" | "unchecked";
type SortKey = "score" | "oldest";

export function Graveyard({ pages, onOpenInTimeMachine }: GraveyardProps) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [sort, setSort] = useState<SortKey>("score");

  const counts = useMemo(() => {
    const c = { all: pages.length, gone: 0, redirected: 0, alive: 0, unchecked: 0 };
    for (const p of pages) {
      if (!p.current) c.unchecked += 1;
      else if (p.current.state === "gone") c.gone += 1;
      else if (p.current.state === "redirected") c.redirected += 1;
      else if (p.current.state === "alive") c.alive += 1;
    }
    return c;
  }, [pages]);

  const filtered = useMemo(() => {
    const base = pages.filter((p) => {
      if (filter === "all") return true;
      if (filter === "unchecked") return p.current === null;
      return p.current?.state === filter;
    });
    return [...base].sort((a, b) => {
      if (sort === "oldest") {
        return a.first_seen.localeCompare(b.first_seen) || b.score - a.score;
      }
      return b.score - a.score || a.first_seen.localeCompare(b.first_seen);
    });
  }, [pages, filter, sort]);

  if (pages.length === 0) {
    return <p className="text-sm text-[var(--text-dim)]">No forgotten pages found.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter graveyard pages">
          {(
            [
              ["all", `All (${counts.all})`],
              ["gone", `Gone (${counts.gone})`],
              ["redirected", `Redirected (${counts.redirected})`],
              ["alive", `Still alive (${counts.alive})`],
              ["unchecked", `Unchecked (${counts.unchecked})`],
            ] as [FilterKey, string][]
          ).map(([key, label]) => (
            <Chip key={key} active={filter === key} onClick={() => setFilter(key)}>
              {label}
            </Chip>
          ))}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[var(--text-dim)]">
          <span>Sort</span>
          <select
            aria-label="Sort graveyard pages"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="h-8 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--text)]"
          >
            <option value="score">Most notable</option>
            <option value="oldest">Oldest first</option>
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-[var(--text-dim)]">No pages match this filter.</p>
      ) : (
        <div className="divide-y divide-[var(--border)] rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)]">
          {filtered.map((page) => (
            <GraveyardEntry
              key={page.path}
              page={page}
              onOpenInTimeMachine={onOpenInTimeMachine}
            />
          ))}
        </div>
      )}
    </div>
  );
}
