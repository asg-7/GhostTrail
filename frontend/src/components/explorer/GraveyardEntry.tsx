"use client";

import type { ForgottenPage, PageState } from "@/lib/types";
import { formatIsoDate } from "@/lib/format";

interface GraveyardEntryProps {
  page: ForgottenPage;
  onOpenInTimeMachine: (page: ForgottenPage) => void;
}

function stateText(state: PageState | null, status: number | null): string {
  if (!state) return "Not checked";
  if (state === "gone") return status ? `Unavailable · ${status}` : "Unavailable";
  if (state === "redirected") return status ? `Redirects · ${status}` : "Redirects";
  if (state === "alive") return status ? `Responding · ${status}` : "Responding";
  if (state === "blocked") return status ? `Blocked · ${status}` : "Blocked";
  return "Check inconclusive";
}

export function GraveyardEntry({ page, onOpenInTimeMachine }: GraveyardEntryProps) {
  const state = page.current?.state ?? null;
  const status = page.current?.status ?? null;

  return (
    <article className="grid gap-3 border-b border-[var(--border)]/70 py-3.5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,auto)_auto] sm:items-center">
      <div className="min-w-0">
        <h3 className="truncate font-mono text-sm text-[var(--text)]" title={page.path}>
          {page.path}
        </h3>
        <p className="mt-1 text-xs text-[var(--text-dim)]">
          First archived {page.first_seen}
          {page.current?.checked_at && (
            <span> · Checked {formatIsoDate(page.current.checked_at)}</span>
          )}
        </p>
        {page.current?.location && (
          <p className="mt-1 truncate text-xs text-[var(--text-dim)]" title={page.current.location}>
            Destination: {page.current.location}
          </p>
        )}
        {(page.score_reasons?.length ?? 0) > 0 && (
          <details className="mt-1.5 text-[10px] text-[var(--text-dim)]">
            <summary className="w-fit cursor-pointer underline decoration-[var(--border)] underline-offset-4">
              Why this path was suggested
            </summary>
            <p className="mt-1 leading-relaxed">
              {page.score_reasons?.join(" · ")}
            </p>
          </details>
        )}
      </div>

      <div className="text-xs text-[var(--text-dim)] sm:text-right">
        <span className={`inline-flex items-center gap-2 ${state === "gone" ? "text-[var(--relic)]" : state === "alive" ? "text-[var(--signal)]" : "text-[var(--text-dim)]"}`}>
          <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
          {stateText(state, status)}
        </span>
      </div>

      <div className="flex items-center gap-3 text-xs sm:justify-end">
        <button
          type="button"
          onClick={() => onOpenInTimeMachine(page)}
          className="min-h-8 text-[var(--text)] underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--signal)] hover:text-[var(--signal)]"
        >
          Preview capture
        </button>
        <a
          href={page.archive_url}
          target="_blank"
          rel="noreferrer"
          className="min-h-8 text-[var(--relic)] underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--relic)]"
        >
          Open archive
        </a>
      </div>
    </article>
  );
}
