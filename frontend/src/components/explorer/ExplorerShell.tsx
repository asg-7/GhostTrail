"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeftRight, Share2 } from "lucide-react";
import { useScan } from "@/hooks/useScan";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useExplorerStore } from "@/store/explorerStore";
import { computeYearRange, countAtYear } from "@/lib/year";
import { formatIsoDate } from "@/lib/format";
import { ApiClientError } from "@/lib/api";
import type { ForgottenPage } from "@/lib/types";
import { SearchBar } from "@/components/search/SearchBar";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Tooltip } from "@/components/ui/Tooltip";
import { Banner } from "@/components/ui/Banner";
import { Skeleton } from "@/components/ui/Skeleton";
import { StackPills } from "./StackPills";
import { TimePreview } from "./TimePreview";
import { FootprintGraph, type FrozenPositionMap } from "./FootprintGraph";
import { TimelineBar } from "./TimelineBar";
import { NodeDrawer } from "./NodeDrawer";
import { Graveyard } from "./Graveyard";
import { ShareModal } from "@/components/share/ShareModal";

interface ExplorerShellProps {
  domain: string;
}

export function ExplorerShell({ domain }: ExplorerShellProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { certs, timeline, headers, coldStart } = useScan(domain);
  const reducedMotion = useReducedMotion();
  const [shareOpen, setShareOpen] = useState(false);

  const year = useExplorerStore((s) => s.year);
  const playing = useExplorerStore((s) => s.playing);
  const speed = useExplorerStore((s) => s.speed);
  const selectedNodeId = useExplorerStore((s) => s.selectedNodeId);
  const hoverNodeId = useExplorerStore((s) => s.hoverNodeId);
  const bucketFilter = useExplorerStore((s) => s.bucketFilter);
  const showIssuers = useExplorerStore((s) => s.showIssuers);
  const showLabels = useExplorerStore((s) => s.showLabels);
  const view = useExplorerStore((s) => s.view);
  const previewOverride = useExplorerStore((s) => s.previewOverride);

  const initDomain = useExplorerStore((s) => s.initDomain);
  const setYear = useExplorerStore((s) => s.setYear);
  const setPlaying = useExplorerStore((s) => s.setPlaying);
  const togglePlaying = useExplorerStore((s) => s.togglePlaying);
  const cycleSpeed = useExplorerStore((s) => s.cycleSpeed);
  const setSelectedNodeId = useExplorerStore((s) => s.setSelectedNodeId);
  const setHoverNodeId = useExplorerStore((s) => s.setHoverNodeId);
  const toggleBucket = useExplorerStore((s) => s.toggleBucket);
  const setShowIssuers = useExplorerStore((s) => s.setShowIssuers);
  const setShowLabels = useExplorerStore((s) => s.setShowLabels);
  const setView = useExplorerStore((s) => s.setView);
  const setPreviewOverride = useExplorerStore((s) => s.setPreviewOverride);

  const yearRange = computeYearRange(certs.data, timeline.data);
  const initializedRef = useRef<string>("");
  const previewSectionRef = useRef<HTMLElement>(null);
  const frozenPositionsRef = useRef<FrozenPositionMap>({});

  useEffect(() => {
    if (initializedRef.current === domain) return;
    const rawY = searchParams.get("y");
    const parsedY = rawY ? Number.parseInt(rawY, 10) : NaN;
    if (yearRange) {
      const clamped = Number.isFinite(parsedY)
        ? Math.min(yearRange.maxYear, Math.max(yearRange.minYear, parsedY))
        : yearRange.maxYear;
      initDomain(domain, clamped);
      initializedRef.current = domain;
    } else if (!certs.isPending && !timeline.isPending) {
      initDomain(domain, null);
      initializedRef.current = domain;
    }
  }, [domain, yearRange, certs.isPending, timeline.isPending, initDomain, searchParams]);

  useEffect(() => {
    if (!yearRange || year === null) return;
    if (year < yearRange.minYear) setYear(yearRange.minYear);
    if (year > yearRange.maxYear) setYear(yearRange.maxYear);
  }, [yearRange, year, setYear]);

  // Debounced URL ?y= sync (replaceState)
  useEffect(() => {
    if (year === null || typeof window === "undefined") return;
    const timer = setTimeout(() => {
      const url = new URL(window.location.href);
      if (url.searchParams.get("y") !== String(year)) {
        url.searchParams.set("y", String(year));
        window.history.replaceState(null, "", url.toString());
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [year]);

  const snapshotYears = useMemo(
    () => new Set((timeline.data?.snapshots ?? []).map((s) => s.year)),
    [timeline.data?.snapshots],
  );

  const selectedNode = useMemo(
    () => certs.data?.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [certs.data?.nodes, selectedNodeId],
  );

  const isStale = Boolean(
    certs.data?.cache.stale || timeline.data?.cache.stale || headers.data?.cache.stale,
  );
  const staleDate =
    certs.data?.cache.fetched_at ||
    timeline.data?.cache.fetched_at ||
    headers.data?.cache.fetched_at;

  const currentYear = year ?? yearRange?.maxYear ?? new Date().getUTCFullYear();
  const currentSubdomainCount = countAtYear(certs.data, currentYear);

  const certsErrMsg =
    certs.error instanceof ApiClientError
      ? certs.error.message
      : "crt.sh is taking too long right now. Everything else is shown. Retry graph";
  const certsRetryAfter =
    certs.error instanceof ApiClientError ? certs.error.retryAfterS : undefined;

  function handleOpenInTimeMachine(page: ForgottenPage) {
    setPlaying(false);
    setPreviewOverride({
      url: page.replay_url,
      archiveUrl: page.archive_url,
      path: page.path,
      timestamp: page.wayback_timestamp,
      year: page.first_seen_year,
    });
    previewSectionRef.current?.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "nearest",
    });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)]">
      {/* Compact Header */}
      <header className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6">
          <Link
            href="/"
            className="font-mono text-sm font-semibold tracking-[0.16em] text-[var(--text)] hover:text-[var(--signal)] transition-colors shrink-0"
          >
            GHOSTTRAIL
          </Link>

          <div className="min-w-[200px] flex-1 max-w-md">
            <SearchBar
              initialValue={domain}
              compact
              buttonLabel="Trace"
              ariaLabel="Trace another public domain"
              onSubmitDomain={(nextHost) => router.push(`/d/${encodeURIComponent(nextHost)}`)}
            />
          </div>

          <div className="ml-auto flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="min-h-11 lg:min-h-9"
              disabled={!certs.data && !timeline.data}
              onClick={() => setShareOpen(true)}
              aria-label="Share card"
            >
              <Share2 className="h-4 w-4 text-[var(--signal)]" aria-hidden="true" />
              <span>Share card</span>
            </Button>
            <Link href={`/compare?a=${encodeURIComponent(domain)}`}>
              <Button variant="secondary" size="sm" className="min-h-11 lg:min-h-9">
                <ArrowLeftRight className="h-4 w-4 text-[var(--relic)]" aria-hidden="true" />
                <span>Compare rival</span>
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-4 sm:px-6">
        {/* Global Notices */}
        {coldStart && (
          <div className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 space-y-2">
            <p className="text-sm text-[var(--text-dim)]">
              Waking up the server (free hosting sleeps when idle)… this can take up to a minute.
            </p>
            <div className="h-1 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
              <div className="h-full w-2/5 rounded-full bg-[var(--signal)]/70" />
            </div>
          </div>
        )}

        {(isStale ||
          certs.data?.truncated ||
          certs.data?.dns_wildcard ||
          (certs.data && certs.data.source !== "crtsh")) && (
          <div className="flex flex-wrap items-center gap-2">
            {isStale && staleDate && (
              <Chip tone="warn">Showing cached data from {formatIsoDate(staleDate)}</Chip>
            )}
            {certs.data?.truncated && (
              <Chip tone="warn">Very large domain — showing a sample</Chip>
            )}
            {certs.data?.dns_wildcard && (
              <Chip tone="neutral">
                This domain uses wildcard DNS; Ghost detection is off.
              </Chip>
            )}
            {certs.data && certs.data.source !== "crtsh" && (
              <Tooltip content={`Data via backup source (${certs.data.source})`}>
                <Chip tone="relic">Backup CT source</Chip>
              </Tooltip>
            )}
          </div>
        )}

        {/* StackPills Strip */}
        <StackPills
          domain={domain}
          data={headers.data}
          isPending={headers.isPending}
          error={headers.error}
          onRetry={() => headers.refetch()}
        />

        {/* Mobile Sticky Timeline Bar */}
        <div className="lg:hidden sticky top-0 z-30 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
          {certs.isPending && timeline.isPending ? (
            <Skeleton className="h-10 w-full" />
          ) : yearRange ? (
            <TimelineBar
              minYear={yearRange.minYear}
              maxYear={yearRange.maxYear}
              year={currentYear}
              playing={playing}
              speed={speed}
              subdomainCount={currentSubdomainCount}
              snapshotYears={snapshotYears}
              cumulativeByYear={certs.data?.summary.cumulative_by_year}
              firstCertYear={certs.data?.years.first ?? null}
              onChangeYear={(y) => {
                setPreviewOverride(null);
                setYear(y);
              }}
              onTogglePlaying={togglePlaying}
              onPausePlaying={() => setPlaying(false)}
              onCycleSpeed={cycleSpeed}
            />
          ) : (
            <p className="text-xs text-[var(--text-dim)]">No timeline data available.</p>
          )}
        </div>

        {/* Desktop Split: TimePreview 42% / FootprintGraph 58% */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch lg:h-[min(70vh,640px)]">
          <section
            ref={previewSectionRef}
            aria-label="Archived homepage time preview"
            className="w-full lg:w-[42%] rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] flex flex-col overflow-hidden aspect-[16/10] lg:aspect-auto"
          >
            {timeline.isPending ? (
              <div className="flex flex-1 flex-col gap-3 p-4">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="flex-1 w-full" />
              </div>
            ) : timeline.error ? (
              <div className="p-4">
                <Banner
                  tone="error"
                  message="Couldn't load Wayback Machine archives right now."
                  onRetry={() => timeline.refetch()}
                />
              </div>
            ) : (
              <TimePreview
                domain={domain}
                snapshots={timeline.data?.snapshots ?? []}
                year={currentYear}
                previewOverride={previewOverride}
                onJumpToYear={(y) => {
                  setPlaying(false);
                  setYear(y);
                }}
                onClearOverride={() => setPreviewOverride(null)}
              />
            )}
          </section>

          <section
            aria-label="Subdomain footprint graph"
            className="w-full lg:w-[58%] h-[60vh] lg:h-auto rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--bg)] graph-vignette flex flex-col overflow-hidden relative"
          >
            {certs.isPending ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
                <span className="h-4 w-4 rounded-full bg-[var(--bucket-root)] shadow-[0_0_16px_var(--signal)]" />
                <p className="text-sm text-[var(--text-dim)]">
                  Reading certificate transparency logs…
                </p>
              </div>
            ) : certs.error ? (
              <div className="p-4">
                <Banner
                  tone="error"
                  message={certsErrMsg}
                  retryAfterS={certsRetryAfter}
                  onRetry={() => certs.refetch()}
                />
              </div>
            ) : !certs.data || certs.data.years.first === null ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
                <span className="h-5 w-5 rounded-full bg-[var(--bucket-root)] shadow-[0_0_16px_var(--signal)]" />
                <p className="text-sm text-[var(--text-dim)]">
                  No public certificate records found for{" "}
                  <span className="font-mono text-[var(--text)]">{domain}</span>.
                </p>
              </div>
            ) : (
              <FootprintGraph
                certs={certs.data}
                year={currentYear}
                selectedNodeId={selectedNodeId}
                hoverNodeId={hoverNodeId}
                bucketFilter={bucketFilter}
                showIssuers={showIssuers}
                showLabels={showLabels}
                view={view}
                onSelectNode={setSelectedNodeId}
                onHoverNode={setHoverNodeId}
                onToggleBucket={toggleBucket}
                onSetShowIssuers={setShowIssuers}
                onSetShowLabels={setShowLabels}
                onSetView={setView}
                onPositionsFrozen={(pos) => {
                  frozenPositionsRef.current = pos;
                }}
              />
            )}
          </section>
        </div>

        {/* Desktop Timeline Bar */}
        <section
          aria-label="Timeline"
          className="hidden lg:block rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
        >
          {certs.isPending && timeline.isPending ? (
            <Skeleton className="h-12 w-full" />
          ) : yearRange ? (
            <TimelineBar
              minYear={yearRange.minYear}
              maxYear={yearRange.maxYear}
              year={currentYear}
              playing={playing}
              speed={speed}
              subdomainCount={currentSubdomainCount}
              snapshotYears={snapshotYears}
              cumulativeByYear={certs.data?.summary.cumulative_by_year}
              firstCertYear={certs.data?.years.first ?? null}
              onChangeYear={(y) => {
                setPreviewOverride(null);
                setYear(y);
              }}
              onTogglePlaying={togglePlaying}
              onPausePlaying={() => setPlaying(false)}
              onCycleSpeed={cycleSpeed}
            />
          ) : (
            <p className="text-xs text-[var(--text-dim)]">
              Subdomain dates are the first public certificate we saw — not necessarily when the
              subdomain was created. Certificate Transparency logs only became common after ~2013.
            </p>
          )}
        </section>

        {/* Graveyard Section */}
        <section aria-label="The Graveyard" className="space-y-3 pt-2">
          <div className="space-y-1">
            <h2 className="text-lg font-medium text-[var(--text)]">
              The Graveyard — pages that used to exist
            </h2>
            <p className="text-sm text-[var(--text-dim)]">
              Historical HTML paths from Wayback Machine captures checked passively for current status.
            </p>
          </div>
          {timeline.isPending ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-24 w-full rounded-[var(--radius-panel)]" />
              ))}
            </div>
          ) : timeline.error ? (
            <Banner
              tone="error"
              message="Couldn't check historical pages right now."
              onRetry={() => timeline.refetch()}
            />
          ) : (
            <Graveyard
              pages={timeline.data?.forgotten_pages ?? []}
              onOpenInTimeMachine={handleOpenInTimeMachine}
            />
          )}
        </section>
      </main>

      <NodeDrawer node={selectedNode} onClose={() => setSelectedNodeId(null)} />

      <ShareModal
        open={shareOpen}
        domain={domain}
        year={currentYear}
        certs={certs.data}
        timeline={timeline.data}
        headers={headers.data}
        frozenPositions={frozenPositionsRef.current}
        onClose={() => setShareOpen(false)}
      />

      <footer className="mt-8 border-t border-[var(--border)] py-5 text-center text-xs text-[var(--text-dim)] px-4">
        <div className="mx-auto max-w-5xl space-y-1">
          <p>
            Passive, public data only: Certificate Transparency logs, the Wayback Machine, and one
            ordinary HTTP request. No scanning, no brute-forcing.
          </p>
          <p>
            Certificate data: crt.sh / Certificate Transparency · Archives: Internet Archive Wayback
            Machine
          </p>
        </div>
      </footer>
    </div>
  );
}
