"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Lock, Unlock, RefreshCw } from "lucide-react";
import type { Snapshot } from "@/lib/types";
import type { PreviewOverride } from "@/store/explorerStore";
import { snapshotForYear } from "@/lib/year";
import { formatWaybackDate } from "@/lib/format";
import { archiveCache, prepareAdjacentSnapshots } from "@/lib/archiveCache";
import { useResizeObserver } from "@/hooks/useResizeObserver";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { ScanlineFrame, ThinkingOrb } from "@/components/ui/MotionPrimitives";

const MAX_FRAME_POOL = 4;

interface PoolEntry {
  url: string;
  archiveUrl: string;
  year: number | null;
  digest?: string | null;
}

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

  /* Interactable by default per redesign UX */
  const [interact, setInteract] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [timedOut, setTimedOut] = useState(false);
  const [loadedUrls, setLoadedUrls] = useState<Record<string, boolean>>({});
  const [pool, setPool] = useState<PoolEntry[]>([]);
  const [lastDisplayedUrl, setLastDisplayedUrl] = useState<string | null>(null);
  const [elapsedTenths, setElapsedTenths] = useState(0);

  const sortedSnapshots = useMemo(
    () => [...snapshots].sort((a, b) => a.year - b.year),
    [snapshots],
  );
  const resolved = useMemo(
    () => snapshotForYear(sortedSnapshots, year),
    [sortedSnapshots, year],
  );

  /* Digest deduplication: reuse an already-loaded different year's frame if consecutive years share identical capture digest */
  const digestMatchedPoolEntry = useMemo(() => {
    const snap = resolved.snapshot;
    if (previewOverride || !snap?.digest) return null;
    const match = pool.find(
      (p) =>
        p.url !== snap.replay_url &&
        !p.url.startsWith(`${snap.replay_url}#`) &&
        p.digest &&
        p.digest === snap.digest &&
        loadedUrls[p.url],
    );
    return match ?? null;
  }, [previewOverride, resolved.snapshot, pool, loadedUrls]);

  const rawActiveUrl =
    previewOverride?.url ?? digestMatchedPoolEntry?.url ?? resolved.snapshot?.replay_url ?? null;
  const activeArchiveUrl =
    previewOverride?.archiveUrl ??
    digestMatchedPoolEntry?.archiveUrl ??
    resolved.snapshot?.archive_url ??
    null;
  const activeSnapshotYear = previewOverride?.year ?? resolved.snapshot?.year ?? null;
  const activeTimestamp = previewOverride?.timestamp ?? resolved.snapshot?.timestamp ?? "";
  const activeDigest = previewOverride ? null : resolved.snapshot?.digest ?? null;

  const [debouncedUrl, setDebouncedUrl] = useState<string | null>(rawActiveUrl);

  useEffect(() => {
    if (!rawActiveUrl) {
      setDebouncedUrl(null);
      return;
    }
    if (archiveCache.hasLoaded(rawActiveUrl) || debouncedUrl === null) {
      setDebouncedUrl(rawActiveUrl);
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedUrl(rawActiveUrl);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [rawActiveUrl, debouncedUrl]);

  const activeUrl = debouncedUrl;
  const effectiveUrl = useMemo(() => {
    if (!activeUrl || reloadNonce === 0) return activeUrl;
    const sep = activeUrl.includes("#") ? "&" : "#";
    return `${activeUrl}${sep}gt_retry=${reloadNonce}`;
  }, [activeUrl, reloadNonce]);

  const currentIdx = resolved.snapshot
    ? sortedSnapshots.findIndex((s) => s.year === resolved.snapshot?.year)
    : -1;
  const prevSnap = currentIdx > 0 ? sortedSnapshots[currentIdx - 1] : null;
  const prevPrevSnap = currentIdx > 1 ? sortedSnapshots[currentIdx - 2] : null;
  const nextSnap =
    currentIdx >= 0 && currentIdx < sortedSnapshots.length - 1
      ? sortedSnapshots[currentIdx + 1]
      : null;

  /* Reset iframe pool cleanly on domain switch */
  useEffect(() => {
    setPool([]);
    setLastDisplayedUrl(null);
    setReloadNonce(0);
    setTimedOut(false);
  }, [domain]);

  /* Upsert active URL into bounded LRU iframe pool (<= 4 frames) */
  useEffect(() => {
    if (!effectiveUrl || !activeArchiveUrl) return;
    const alreadyCached = Boolean(activeUrl && archiveCache.hasLoaded(activeUrl));
    if (alreadyCached && effectiveUrl) {
      setLoadedUrls((prev) => (prev[effectiveUrl] ? prev : { ...prev, [effectiveUrl]: true }));
    }
    setTimedOut(false);
    setPool((prev) => {
      const nextEntry: PoolEntry = {
        url: effectiveUrl,
        archiveUrl: activeArchiveUrl,
        year: activeSnapshotYear,
        digest: activeDigest,
      };
      const filtered = prev.filter((item) => item.url !== effectiveUrl);
      return [nextEntry, ...filtered].slice(0, MAX_FRAME_POOL);
    });
  }, [effectiveUrl, activeUrl, activeArchiveUrl, activeSnapshotYear, activeDigest]);

  /* Warm prev-1, prev-2, next, and earliest origin into pool + prefetch once primary loads */
  useEffect(() => {
    const isCurrentReady = Boolean(
      effectiveUrl && (loadedUrls[effectiveUrl] || (activeUrl && archiveCache.hasLoaded(activeUrl))),
    );
    if (!isCurrentReady) return;

    const candidates: PoolEntry[] = [];
    for (const s of [prevSnap, prevPrevSnap, nextSnap, sortedSnapshots[0]]) {
      if (!s) continue;
      if (candidates.some((c) => c.url === s.replay_url)) continue;
      candidates.push({
        url: s.replay_url,
        archiveUrl: s.archive_url,
        year: s.year,
        digest: s.digest,
      });
    }

    if (candidates.length > 0) {
      prepareAdjacentSnapshots(
        candidates.slice(0, 2).map((c) => ({
          replayUrl: c.url,
          archiveUrl: c.archiveUrl,
          year: c.year,
        })),
      );

      setPool((prev) => {
        const merged = [...prev];
        for (const cand of candidates) {
          if (merged.length >= MAX_FRAME_POOL) break;
          if (!merged.some((m) => m.url === cand.url)) {
            merged.push(cand);
          }
        }
        return merged.slice(0, MAX_FRAME_POOL);
      });
    }
  }, [effectiveUrl, activeUrl, loadedUrls, prevSnap, prevPrevSnap, nextSnap, sortedSnapshots]);

  const revisitedFromCache = Boolean(
    activeUrl && (archiveCache.hasLoaded(activeUrl) || loadedUrls[effectiveUrl ?? ""]),
  );
  const isCurrentLoaded = Boolean(effectiveUrl && (loadedUrls[effectiveUrl] || revisitedFromCache));
  const isLoadingView = Boolean(effectiveUrl && !isCurrentLoaded && !timedOut);

  /* Live elapsed tenths counter & 12s timeout while resolving uncached capture */
  useEffect(() => {
    if (!isLoadingView) {
      setElapsedTenths(0);
      return;
    }
    const started = performance.now();
    const tickId = window.setInterval(() => {
      setElapsedTenths(Math.floor((performance.now() - started) / 100));
    }, 100);
    const timeoutId = window.setTimeout(() => {
      setTimedOut(true);
      if (activeUrl && activeArchiveUrl) {
        archiveCache.markTimedOut(activeUrl, activeArchiveUrl, activeSnapshotYear);
      }
    }, 12_000);
    return () => {
      window.clearInterval(tickId);
      window.clearTimeout(timeoutId);
    };
  }, [isLoadingView, activeUrl, activeArchiveUrl, activeSnapshotYear]);

  function warmNeighbor(snap: Snapshot | null) {
    if (!snap) return;
    prepareAdjacentSnapshots([
      { replayUrl: snap.replay_url, archiveUrl: snap.archive_url, year: snap.year },
    ]);
    setPool((prev) => {
      if (prev.some((p) => p.url === snap.replay_url)) return prev;
      const entry: PoolEntry = {
        url: snap.replay_url,
        archiveUrl: snap.archive_url,
        year: snap.year,
        digest: snap.digest,
      };
      return [prev[0], entry, ...prev.slice(1)].filter(Boolean).slice(0, MAX_FRAME_POOL);
    });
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
                {digestMatchedPoolEntry && (
                  <span className="font-mono text-[10px] text-[var(--relic)]">Same digest</span>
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
                className="inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--text-dim)] transition-colors disabled:opacity-30 hover:border-[var(--signal)]/50 hover:text-[var(--text)]"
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
                className="inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-[var(--border)] text-[var(--text-dim)] transition-colors disabled:opacity-30 hover:border-[var(--signal)]/50 hover:text-[var(--text)]"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          )}
          <button
            type="button"
            aria-pressed={interact}
            title={interact ? "Lock frame interaction" : "Unlock frame interaction"}
            onClick={() => setInteract((value) => !value)}
            className={`hidden sm:inline-flex h-8 items-center gap-1 rounded-md border px-2 font-mono text-[11px] transition-colors ${
              interact
                ? "border-[var(--signal)]/40 bg-[var(--signal)]/10 text-[var(--signal)]"
                : "border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]"
            }`}
          >
            {interact ? (
              <Unlock className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Lock className="h-3 w-3" aria-hidden="true" />
            )}
            <span>{interact ? "Interactive" : "Locked"}</span>
          </button>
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
        <div className="border-b border-[var(--border)] px-3 py-1.5 text-xs text-[var(--text-dim)]">
          {resolved.isFuture
            ? `The earliest archived snapshot is from ${activeSnapshotYear}.`
            : `No capture exists for ${year}; showing the nearest earlier capture from ${activeSnapshotYear}.`}
        </div>
      )}

      <div
        ref={frameWrapRef}
        data-cursor-context={isCurrentLoaded && interact ? "LIVE ARCHIVE" : undefined}
        className="relative min-h-0 flex-1 overflow-hidden bg-[var(--bg)] gt2-graphite-grain"
      >
        <ScanlineFrame tone="amber" active={isLoadingView} height={8} className="relative z-20" />

        {pool.length > 0 ? (
          <>
            {pool.map((slot) => {
              const isActive = slot.url === effectiveUrl;
              const isPreviousFallback =
                isLoadingView && slot.url === lastDisplayedUrl && loadedUrls[slot.url];
              const opacity = isActive
                ? loadedUrls[slot.url] || revisitedFromCache
                  ? 1
                  : 0.08
                : isPreviousFallback
                  ? 0.24
                  : 0;

              return (
                <iframe
                  key={slot.url}
                  src={slot.url}
                  sandbox="allow-same-origin"
                  referrerPolicy="no-referrer"
                  loading="eager"
                  aria-hidden={!isActive}
                  title={
                    isActive
                      ? `Archived homepage of ${domain} in ${activeSnapshotYear ?? year ?? ""}`
                      : `Cached capture of ${domain} (${slot.year ?? ""})`
                  }
                  onLoad={() => {
                    setLoadedUrls((prev) => ({ ...prev, [slot.url]: true }));
                    if (slot.url === effectiveUrl) {
                      setTimedOut(false);
                      setLastDisplayedUrl(slot.url);
                    }
                    archiveCache.markLoaded(slot.url, slot.archiveUrl, slot.year);
                  }}
                  style={{
                    width: "1280px",
                    height: `${virtualHeight}px`,
                    transform: `scale(${scale})`,
                    transformOrigin: "top left",
                    pointerEvents: isActive && interact && isCurrentLoaded ? "auto" : "none",
                    opacity,
                    zIndex: isActive ? 2 : isPreviousFallback ? 1 : 0,
                    filter: isPreviousFallback ? "grayscale(0.75) blur(1px)" : "none",
                    transition: reducedMotion ? "none" : "opacity 240ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                  className="absolute left-0 top-0 border-0 bg-white"
                />
              );
            })}

            {isLoadingView && (
              <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#030305]/65 px-4 text-center backdrop-blur-[2px]">
                <ThinkingOrb
                  size={56}
                  tone="amber"
                  compact
                  label={`WAYBACK ${activeSnapshotYear ?? ""}`}
                  sublabel={`Fetching capture ${(elapsedTenths / 10).toFixed(1)}s`}
                />
              </div>
            )}

            {timedOut && isLoadingView && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[var(--surface)]/95 p-6 text-center">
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
