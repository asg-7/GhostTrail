"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Snapshot } from "@/lib/types";
import type { PreviewOverride } from "@/store/explorerStore";
import { snapshotForYear } from "@/lib/year";
import { formatWaybackDate } from "@/lib/format";
import { useResizeObserver } from "@/hooks/useResizeObserver";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";

interface TimePreviewProps {
  domain: string;
  snapshots: Snapshot[];
  year: number | null;
  previewOverride?: PreviewOverride | null;
  onJumpToYear?: (year: number) => void;
  onClearOverride?: () => void;
}

export function TimePreview({
  domain,
  snapshots,
  year,
  previewOverride = null,
  onJumpToYear,
  onClearOverride,
}: TimePreviewProps) {
  const frameWrapRef = useRef<HTMLDivElement>(null);
  const { width, height } = useResizeObserver(frameWrapRef);
  const reducedMotion = useReducedMotion();
  const previousUrlRef = useRef<string | null>(null);

  const [interact, setInteract] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [hasRequestedPreview, setHasRequestedPreview] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);

  const sortedSnapshots = useMemo(
    () => [...snapshots].sort((a, b) => a.year - b.year),
    [snapshots],
  );
  const resolved = useMemo(
    () => snapshotForYear(sortedSnapshots, year),
    [sortedSnapshots, year],
  );

  const activeUrl = previewOverride?.url ?? resolved.snapshot?.replay_url ?? null;
  const activeArchiveUrl = previewOverride?.archiveUrl ?? resolved.snapshot?.archive_url ?? null;
  const activeSnapshotYear = previewOverride?.year ?? resolved.snapshot?.year ?? null;
  const activeTimestamp = previewOverride?.timestamp ?? resolved.snapshot?.timestamp ?? "";

  const effectiveUrl = useMemo(() => {
    if (!activeUrl || reloadNonce === 0) return activeUrl;
    const sep = activeUrl.includes("#") ? "&" : "#";
    return `${activeUrl}${sep}gt_retry=${reloadNonce}`;
  }, [activeUrl, reloadNonce]);

  // Only load a replay after an explicit user action. A path selected from the
  // historical-path index is already an explicit preview request.
  useEffect(() => {
    if (previousUrlRef.current !== activeUrl) {
      previousUrlRef.current = activeUrl;
      setHasRequestedPreview((alreadyRequested) => alreadyRequested || Boolean(previewOverride));
      setTimedOut(false);
      setLoadedUrl(null);
      setInteract(false);
      setReloadNonce(0);
    }
  }, [activeUrl, previewOverride]);

  useEffect(() => {
    if (!hasRequestedPreview || !effectiveUrl || loadedUrl === effectiveUrl) return;
    const timer = window.setTimeout(() => setTimedOut(true), 12_000);
    return () => window.clearTimeout(timer);
  }, [hasRequestedPreview, effectiveUrl, loadedUrl]);

  const currentIdx = resolved.snapshot
    ? sortedSnapshots.findIndex((s) => s.year === resolved.snapshot?.year)
    : -1;
  const prevSnap = currentIdx > 0 ? sortedSnapshots[currentIdx - 1] : null;
  const nextSnap =
    currentIdx >= 0 && currentIdx < sortedSnapshots.length - 1
      ? sortedSnapshots[currentIdx + 1]
      : null;

  const scale = width > 0 ? Math.min(1, width / 1280) : 0.4;
  const virtualHeight = height > 0 && scale > 0 ? Math.max(800, Math.ceil(height / scale)) : 800;

  if (snapshots.length === 0 && !previewOverride) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-[var(--text-dim)]">
        <p>No archived homepage was found for</p>
        <span className="mt-1 font-mono text-[var(--relic)]">{domain}</span>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--surface)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-2.5">
        <div className="min-w-0">
          {previewOverride ? (
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone="relic">
                <span className="font-mono">{previewOverride.path}</span>
              </Chip>
              <span className="text-xs text-[var(--text-dim)]">
                Archived {previewOverride.year}
              </span>
              {onClearOverride && (
                <button
                  type="button"
                  onClick={onClearOverride}
                  className="text-xs text-[var(--text-dim)] underline decoration-[var(--border)] underline-offset-4 hover:text-[var(--text)]"
                >
                  Back to homepage
                </button>
              )}
            </div>
          ) : (
            <>
              <p className="text-xs font-medium text-[var(--text)]">Archived homepage</p>
              <p className="mt-0.5 font-mono text-xs text-[var(--relic)]">
                {formatWaybackDate(activeTimestamp)}
                {activeSnapshotYear !== null ? ` · ${activeSnapshotYear}` : ""}
              </p>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {!previewOverride && onJumpToYear && (
            <>
              <button
                type="button"
                aria-label="Previous snapshot"
                disabled={!prevSnap}
                onClick={() => prevSnap && onJumpToYear(prevSnap.year)}
                className="inline-flex h-8 min-w-0 items-center justify-center rounded-md border border-[var(--border)] px-2.5 text-xs text-[var(--text-dim)] disabled:opacity-30 hover:text-[var(--text)]"
              >
                Previous
              </button>
              <button
                type="button"
                aria-label="Next snapshot"
                disabled={!nextSnap}
                onClick={() => nextSnap && onJumpToYear(nextSnap.year)}
                className="inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--text-dim)] disabled:opacity-30 hover:text-[var(--text)]"
              >
                Next
              </button>
            </>
          )}
          {activeArchiveUrl && (
            <a
              href={activeArchiveUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden min-h-8 items-center gap-1.5 rounded-md px-2 text-xs text-[var(--relic)] hover:bg-[var(--surface-2)] sm:inline-flex"
            >
              Open on Wayback
            </a>
          )}
        </div>
      </div>

      {!previewOverride && year !== null && activeSnapshotYear !== null && activeSnapshotYear !== year && (
        <div className="border-b border-[var(--border)] px-3 py-2 text-xs text-[var(--text-dim)]">
          {resolved.isFuture
            ? `The earliest archived snapshot is from ${activeSnapshotYear}.`
            : `No capture exists for ${year}; showing the nearest earlier capture from ${activeSnapshotYear}.`}
        </div>
      )}

      <div ref={frameWrapRef} className="relative min-h-0 flex-1 overflow-hidden bg-[var(--bg)]">
        {hasRequestedPreview && effectiveUrl ? (
          <>
            <iframe
              key={effectiveUrl}
              src={effectiveUrl}
              sandbox="allow-same-origin"
              referrerPolicy="no-referrer"
              loading="lazy"
              title={`Archived homepage of ${domain} in ${activeSnapshotYear ?? year ?? ""}`}
              onLoad={() => {
                setLoadedUrl(effectiveUrl);
                setTimedOut(false);
              }}
              style={{
                width: "1280px",
                height: `${virtualHeight}px`,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
                pointerEvents: interact ? "auto" : "none",
                opacity: 1,
                transition: reducedMotion ? "none" : "opacity 160ms ease-out",
              }}
              className="absolute left-0 top-0 border-0 bg-white"
            />
            {loadedUrl === effectiveUrl && (
              <div className="absolute bottom-3 right-3 z-10 flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={interact}
                  onClick={() => setInteract((value) => !value)}
                  className="rounded-md border border-[var(--border)] bg-[var(--surface)]/95 px-3 py-2 text-xs text-[var(--text)] shadow-sm"
                >
                  {interact ? "Disable page interaction" : "Enable page interaction"}
                </button>
              </div>
            )}
            {timedOut && loadedUrl !== effectiveUrl && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[var(--surface)]/96 p-6 text-center">
                <p className="max-w-sm text-sm text-[var(--text-dim)]">
                  The Internet Archive has not loaded this capture yet. The source may be slow or temporarily unavailable.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {activeArchiveUrl && (
                    <a href={activeArchiveUrl} target="_blank" rel="noreferrer">
                      <Button variant="secondary" size="sm">Open in Wayback</Button>
                    </a>
                  )}
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setTimedOut(false);
                      setReloadNonce((value) => value + 1);
                    }}
                  >
Retry preview
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm text-[var(--text-dim)]">
              {activeSnapshotYear
                ? `A Wayback capture from ${activeSnapshotYear} is available.`
                : "Choose a year with an archived capture to preview it."}
            </p>
            {activeUrl && (
              <Button
                variant="primary"
                size="md"
                onClick={() => {
                  setTimedOut(false);
                  setHasRequestedPreview(true);
                }}
              >
                Load archived page
              </Button>
            )}
            {activeArchiveUrl && (
              <a
                href={activeArchiveUrl}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-[var(--relic)] underline underline-offset-4"
              >
                Open the capture directly on Wayback
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
