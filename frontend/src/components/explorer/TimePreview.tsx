"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, RefreshCw } from "lucide-react";
import type { Snapshot } from "@/lib/types";
import type { PreviewOverride } from "@/store/explorerStore";
import { snapshotForYear } from "@/lib/year";
import { formatWaybackDate } from "@/lib/format";
import { archiveCache, prepareAdjacentSnapshots } from "@/lib/archiveCache";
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

  const [interact, setInteract] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [timedOut, setTimedOut] = useState(false);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [revisitedFromCache, setRevisitedFromCache] = useState(false);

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

  const currentIdx = resolved.snapshot
    ? sortedSnapshots.findIndex((s) => s.year === resolved.snapshot?.year)
    : -1;
  const prevSnap = currentIdx > 0 ? sortedSnapshots[currentIdx - 1] : null;
  const nextSnap =
    currentIdx >= 0 && currentIdx < sortedSnapshots.length - 1
      ? sortedSnapshots[currentIdx + 1]
      : null;

  // Immediate ready display & cache state tracking when activeUrl changes (no second click required)
  useEffect(() => {
    if (!activeUrl) {
      setLoadedUrl(null);
      setTimedOut(false);
      setRevisitedFromCache(false);
      return;
    }
    const alreadyLoaded = archiveCache.hasLoaded(activeUrl);
    setRevisitedFromCache(alreadyLoaded);
    setTimedOut(false);
    setInteract(false);
    setReloadNonce(0);
    if (alreadyLoaded) {
      setLoadedUrl(activeUrl);
    } else {
      setLoadedUrl(null);
    }
  }, [activeUrl]);

  // Bounded preparation of immediate prev/next snapshots (max 2 lightweight prefetch hints)
  useEffect(() => {
    const adjacent: { replayUrl: string; archiveUrl: string; year: number | null }[] = [];
    if (prevSnap) {
      adjacent.push({
        replayUrl: prevSnap.replay_url,
        archiveUrl: prevSnap.archive_url,
        year: prevSnap.year,
      });
    }
    if (nextSnap) {
      adjacent.push({
        replayUrl: nextSnap.replay_url,
        archiveUrl: nextSnap.archive_url,
        year: nextSnap.year,
      });
    }
    if (adjacent.length > 0) {
      prepareAdjacentSnapshots(adjacent);
    }
  }, [prevSnap, nextSnap]);

  // Timeout notice if Wayback frame has not responded within 12s
  useEffect(() => {
    if (!effectiveUrl || loadedUrl === effectiveUrl) return;
    const timer = window.setTimeout(() => {
      setTimedOut(true);
      if (activeUrl && activeArchiveUrl) {
        archiveCache.markTimedOut(activeUrl, activeArchiveUrl, activeSnapshotYear);
      }
    }, 12_000);
    return () => window.clearTimeout(timer);
  }, [effectiveUrl, loadedUrl, activeUrl, activeArchiveUrl, activeSnapshotYear]);

  function warmNeighbor(snap: Snapshot | null) {
    if (!snap) return;
    prepareAdjacentSnapshots([
      { replayUrl: snap.replay_url, archiveUrl: snap.archive_url, year: snap.year },
    ]);
  }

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

  const isLoadingFirstView = Boolean(effectiveUrl && loadedUrl !== effectiveUrl && !revisitedFromCache && !timedOut);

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
              <div className="flex items-center gap-2">
                <p className="text-xs font-medium text-[var(--text)]">Archived homepage</p>
                {revisitedFromCache && (
                  <span className="font-mono text-[10px] text-[var(--teal)]">Cached</span>
                )}
              </div>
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
                onMouseEnter={() => warmNeighbor(prevSnap)}
                onFocus={() => warmNeighbor(prevSnap)}
                onClick={() => prevSnap && onJumpToYear(prevSnap.year)}
                className="inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--text-dim)] disabled:opacity-30 hover:text-[var(--text)]"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next snapshot"
                disabled={!nextSnap}
                onMouseEnter={() => warmNeighbor(nextSnap)}
                onFocus={() => warmNeighbor(nextSnap)}
                onClick={() => nextSnap && onJumpToYear(nextSnap.year)}
                className="inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--text-dim)] disabled:opacity-30 hover:text-[var(--text)]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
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
              Open in Wayback <ExternalLink className="h-3 w-3" aria-hidden="true" />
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
        {effectiveUrl ? (
          <>
            {/* Persistent single iframe instance reused across date changes */}
            <iframe
              src={effectiveUrl}
              sandbox="allow-same-origin"
              referrerPolicy="no-referrer"
              loading="eager"
              title={`Archived homepage of ${domain} in ${activeSnapshotYear ?? year ?? ""}`}
              onLoad={() => {
                setLoadedUrl(effectiveUrl);
                setTimedOut(false);
                if (activeUrl && activeArchiveUrl) {
                  archiveCache.markLoaded(activeUrl, activeArchiveUrl, activeSnapshotYear);
                }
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

            {isLoadingFirstView && (
              <div className="pointer-events-none absolute left-3 top-3 z-10 rounded-md border border-[var(--border)] bg-[var(--surface)]/92 px-2.5 py-1 text-xs text-[var(--text-dim)]">
                Loading Wayback capture…
              </div>
            )}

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
                  The Internet Archive did not respond or blocked embedding for this capture.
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
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Retry preview
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-[var(--text-dim)]">
            <p>Choose a year with an archived capture to view it.</p>
          </div>
        )}
      </div>
    </div>
  );
}
