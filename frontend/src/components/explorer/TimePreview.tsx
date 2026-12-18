"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, MousePointerClick, RefreshCw, X } from "lucide-react";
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

  const [interact, setInteract] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [timedOut, setTimedOut] = useState(false);
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [slots, setSlots] = useState<[string | null, string | null]>([null, null]);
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
    if (!activeUrl) return null;
    if (reloadNonce === 0) return activeUrl;
    const sep = activeUrl.includes("#") ? "&" : "#";
    return `${activeUrl}${sep}gt_retry=${reloadNonce}`;
  }, [activeUrl, reloadNonce]);

  // Dual stacked iframe loading & 12s timeout
  useEffect(() => {
    if (!effectiveUrl) return;
    setTimedOut(false);
    const nextSlot: 0 | 1 = activeSlot === 0 ? 1 : 0;
    setSlots((prev) => {
      if (prev[activeSlot] === effectiveUrl) return prev;
      const copy: [string | null, string | null] = [...prev];
      copy[nextSlot] = effectiveUrl;
      return copy;
    });

    const timer = setTimeout(() => {
      setTimedOut((prevTimed) => (loadedUrl === effectiveUrl ? prevTimed : true));
    }, 12_000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveUrl]);

  // Preload adjacent snapshots on idle
  useEffect(() => {
    if (!resolved.snapshot || typeof window === "undefined") return;
    const idx = sortedSnapshots.findIndex((s) => s.year === resolved.snapshot?.year);
    if (idx === -1) return;
    const neighbors = [sortedSnapshots[idx - 1], sortedSnapshots[idx + 1]].filter(
      (s): s is Snapshot => Boolean(s),
    );
    if (!neighbors.length) return;

    const run = () => {
      for (const n of neighbors) {
        const link = document.createElement("link");
        link.rel = "prefetch";
        link.href = n.replay_url;
        document.head.appendChild(link);
      }
    };
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void) => number })
      .requestIdleCallback;
    if (typeof ric === "function") {
      const id = ric(run);
      return () => {
        const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void })
          .cancelIdleCallback;
        cic?.(id);
      };
    }
    const t = setTimeout(run, 1000);
    return () => clearTimeout(t);
  }, [resolved.snapshot, sortedSnapshots]);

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
        No archived homepage found for <span className="mt-1 font-mono text-[var(--relic)]">{domain}</span>.
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col bg-[var(--surface)]">
      {/* Snapshot Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          {previewOverride ? (
            <Chip tone="relic">
              <span>
                Viewing {previewOverride.path} (archived {previewOverride.year})
              </span>
              {onClearOverride && (
                <button
                  type="button"
                  onClick={onClearOverride}
                  aria-label="Back to homepage"
                  className="ml-1 inline-flex items-center gap-0.5 text-[var(--text)] hover:text-[var(--signal)] cursor-pointer"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                  <span>Back to homepage</span>
                </button>
              )}
            </Chip>
          ) : (
            <>
              <span className="font-mono text-[var(--relic)] truncate">
                Snapshot: {formatWaybackDate(activeTimestamp)}
              </span>
              {activeArchiveUrl && (
                <a
                  href={activeArchiveUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[var(--text-dim)] hover:text-[var(--relic)] shrink-0"
                >
                  <span>web.archive.org</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!previewOverride && onJumpToYear && (
            <>
              <button
                type="button"
                aria-label="Previous snapshot"
                disabled={!prevSnap}
                onClick={() => prevSnap && onJumpToYear(prevSnap.year)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] disabled:opacity-35 hover:border-[var(--relic)]/60 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next snapshot"
                disabled={!nextSnap}
                onClick={() => nextSnap && onJumpToYear(nextSnap.year)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] disabled:opacity-35 hover:border-[var(--relic)]/60 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          )}

          <button
            type="button"
            aria-pressed={interact}
            onClick={() => setInteract((v) => !v)}
            className={`inline-flex min-h-8 items-center gap-1 rounded-[var(--radius-control)] border px-2 py-1 text-xs cursor-pointer ${
              interact
                ? "border-[var(--signal)] bg-[var(--signal)]/15 text-[var(--signal)]"
                : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-dim)] hover:text-[var(--text)]"
            }`}
          >
            <MousePointerClick className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Interact</span>
          </button>

          {activeArchiveUrl && (
            <a
              href={activeArchiveUrl}
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex min-h-8 items-center gap-1 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-xs text-[var(--relic)] hover:border-[var(--relic)]"
            >
              <span>Open on Wayback</span>
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>

      {/* Dim Relic Note if snapshot year != selected year */}
      {!previewOverride && year !== null && activeSnapshotYear !== null && activeSnapshotYear !== year && (
        <div className="border-b border-[var(--border)] bg-[var(--relic)]/8 px-3 py-1 text-xs font-mono text-[var(--relic)]">
          {resolved.isFuture
            ? `Earliest archived snapshot is ${activeSnapshotYear}.`
            : `No snapshot in ${year}. Showing ${activeSnapshotYear}.`}
        </div>
      )}

      {/* Dual Sandboxed Iframes Scaled 1280x800 */}
      <div ref={frameWrapRef} className="relative flex-1 overflow-hidden bg-[var(--bg)]">
        {slots.map((slotUrl, idx) => {
          if (!slotUrl) return null;
          const isActive = activeSlot === idx;
          return (
            <iframe
              key={`${idx}-${slotUrl}`}
              src={slotUrl}
              sandbox="allow-same-origin"
              referrerPolicy="no-referrer"
              loading="lazy"
              title={`Archived homepage of ${domain} in ${activeSnapshotYear ?? year ?? ""}`}
              onLoad={() => {
                setLoadedUrl(slotUrl);
                setTimedOut(false);
                if (slotUrl === effectiveUrl) {
                  setActiveSlot(idx as 0 | 1);
                }
              }}
              style={{
                width: "1280px",
                height: `${virtualHeight}px`,
                transform: `scale(${scale})`,
                transformOrigin: "top left",
                pointerEvents: interact && isActive ? "auto" : "none",
                opacity: isActive ? 1 : 0,
                transition: reducedMotion ? "none" : "opacity var(--dur-crossfade) var(--ease-state)",
              }}
              className="absolute left-0 top-0 border-0 bg-white"
            />
          );
        })}

        {timedOut && activeArchiveUrl && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[var(--surface)]/95 p-6 text-center">
            <p className="max-w-xs text-sm text-[var(--text-dim)]">
              The Wayback Machine is slow or blocked this preview.
            </p>
            <div className="flex items-center gap-2">
              <a href={activeArchiveUrl} target="_blank" rel="noreferrer">
                <Button variant="secondary" size="sm" className="text-[var(--relic)]">
                  Open in Wayback ↗
                </Button>
              </a>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setTimedOut(false);
                  setReloadNonce((n) => n + 1);
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry preview
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
