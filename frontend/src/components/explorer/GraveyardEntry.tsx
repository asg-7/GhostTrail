"use client";

import { useState } from "react";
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
  const [expanded, setExpanded] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const state = page.current?.state ?? null;
  const status = page.current?.status ?? null;
  const redirectChain = page.current?.redirect_chain ?? [];
  const hasChainOrDest = redirectChain.length > 0 || Boolean(page.current?.location || page.current?.final_url);

  async function copyPathUrl() {
    try {
      await navigator.clipboard.writeText(page.url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <article className="border-b border-[var(--border)]/70 py-3.5 last:border-b-0">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(10rem,auto)_auto] sm:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate font-mono text-sm text-[var(--text)]" title={page.path}>
              {page.path}
            </h3>
            {redirectChain.length > 0 && (
              <span className="font-mono text-[10px] text-[var(--signal)]">
                {redirectChain.length} hop{redirectChain.length === 1 ? "" : "s"}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-[var(--text-dim)]">
            First archived {page.first_seen}
            {page.current?.checked_at && (
              <span> · Checked {formatIsoDate(page.current.checked_at)}</span>
            )}
          </p>
          {page.current?.location && (
            <p className="mt-1 break-all text-xs text-[var(--text-dim)]" title={page.current.location}>
              Destination: {page.current.location}
            </p>
          )}
        </div>

        <div className="text-xs text-[var(--text-dim)] sm:text-right">
          <span
            className={`inline-flex items-center gap-2 ${
              state === "gone"
                ? "text-[var(--relic)]"
                : state === "alive" || state === "redirected"
                  ? "text-[var(--signal)]"
                  : "text-[var(--text-dim)]"
            }`}
          >
            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
            {stateText(state, status)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs sm:justify-end">
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
            className="min-h-8 text-[var(--text-dim)] underline decoration-[var(--border)] underline-offset-4 hover:text-[var(--text)]"
          >
            {expanded ? "Hide trace" : "Inspect route"}
          </button>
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
      </div>

      {expanded && (
        <div className="mt-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-dim)]">
              Path &amp; redirect inspector
            </span>
            <button
              type="button"
              onClick={copyPathUrl}
              className="text-[var(--signal)] underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--signal)]"
            >
              {copiedUrl ? "Copied URL" : "Copy URL"}
            </button>
          </div>

          <div className="space-y-1.5">
            <p className="text-[var(--text-dim)]">
              Requested URL:{" "}
              <span className="break-all font-mono text-[var(--text)]">{page.url}</span>
            </p>
            <p className="text-[var(--text-dim)]">
              Archived capture:{" "}
              <span className="font-mono text-[var(--relic)]">{page.first_seen}</span> (Wayback CDX)
            </p>
          </div>

          {hasChainOrDest ? (
            <div className="space-y-1.5 border-t border-[var(--border)]/70 pt-2">
              <p className="font-medium text-[var(--text)]">Observed redirect sequence</p>
              {redirectChain.length > 0 ? (
                <ol className="space-y-1 border-l border-[var(--border)] pl-3">
                  {redirectChain.map((hop, idx) => (
                    <li key={`${hop.url}-${idx}`} className="break-all font-mono text-[11px] text-[var(--text-dim)]">
                      <span className="text-[var(--relic)]">Hop {idx + 1} · {hop.status}</span> → {hop.url}
                    </li>
                  ))}
                  {page.current?.final_url ? (
                    <li className="break-all font-mono text-[11px] text-[var(--teal)]">
                      Resolved {status ?? ""} → {page.current.final_url}
                    </li>
                  ) : page.current?.location ? (
                    <li className="break-all font-mono text-[11px] text-[var(--text)]">
                      Next target (not followed) → {page.current.location}
                    </li>
                  ) : null}
                </ol>
              ) : (
                <p className="break-all font-mono text-[11px] text-[var(--text-dim)]">
                  Single response {status ?? ""}:{" "}
                  {page.current?.location ?? page.current?.final_url ?? page.url}
                </p>
              )}
              {page.current?.chain_complete === false && page.current?.incomplete_reason && (
                <p className="text-[var(--warn)]">
                  Incomplete chain: {page.current.incomplete_reason}
                </p>
              )}
            </div>
          ) : (
            <p className="border-t border-[var(--border)]/70 pt-2 text-[var(--text-dim)]">
              {page.current
                ? "No redirect chain was observed on the most recent HTTP check."
                : "Live status was not checked for this path (path checks are capped at 12 per domain)."}
            </p>
          )}

          {(page.score_reasons?.length ?? 0) > 0 && (
            <p className="border-t border-[var(--border)]/70 pt-2 text-[11px] text-[var(--text-dim)]">
              Heuristic ranking factors (not a redirect or importance claim):{" "}
              {page.score_reasons?.join(" · ")}
            </p>
          )}
        </div>
      )}
    </article>
  );
}
