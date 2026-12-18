"use client";

import { Clock, ExternalLink } from "lucide-react";
import type { ForgottenPage } from "@/lib/types";
import { StatusBadge } from "@/components/ui/StatusBadge";

interface GraveyardEntryProps {
  page: ForgottenPage;
  onOpenInTimeMachine: (page: ForgottenPage) => void;
}

export function GraveyardEntry({ page, onOpenInTimeMachine }: GraveyardEntryProps) {
  const badgeState = page.current?.state ?? "unchecked";

  return (
    <article className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="truncate font-mono text-sm font-medium text-[var(--text)]" title={page.path}>
            {page.path}
          </h3>
          <StatusBadge state={badgeState} location={page.current?.location} />
        </div>

        <p className="font-mono text-xs text-[var(--relic)]">
          Archived since {page.first_seen_year}{" "}
          <span className="text-[var(--text-dim)]">({page.first_seen})</span>
        </p>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => onOpenInTimeMachine(page)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 font-medium text-[var(--signal)] hover:border-[var(--signal)] cursor-pointer"
        >
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Open in time machine</span>
        </button>

        <a
          href={page.archive_url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-9 items-center gap-1 px-2.5 py-1 text-[var(--relic)] hover:underline"
        >
          <span>Wayback</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
}
