"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { useScan } from "@/hooks/useScan";
import { useExplorerStore } from "@/store/explorerStore";
import { computeYearRange, countAtYear } from "@/lib/year";
import { formatIsoDate } from "@/lib/format";
import { ApiClientError } from "@/lib/api";
import { SearchBar } from "@/components/search/SearchBar";
import { DomainTraceLink } from "@/components/search/CuratedDirectory";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Tooltip } from "@/components/ui/Tooltip";
import { Banner } from "@/components/ui/Banner";
import { Skeleton } from "@/components/ui/Skeleton";
import {
  OdometerNumber,
  ScanlineFrame,
  ThinkingOrb,
} from "@/components/ui/MotionPrimitives";
import { useOptionalTraceTransition } from "@/components/transition/TraceTransitionProvider";
import { StackPills } from "./StackPills";
import { TimePreview } from "./TimePreview";
import { FootprintGraph } from "./FootprintGraph";
import { TimelineBar } from "./TimelineBar";
import { NodeDockedInspector, NodeDrawer } from "./NodeDrawer";
import { ShareModal } from "@/components/share/ShareModal";

const QUICK_SWITCH_DOMAINS = [
  "wikipedia.org",
  "github.com",
  "vercel.com",
  "openai.com",
  "cloudflare.com",
  "stripe.com",
  "swiggy.com",
  "nytimes.com",
];

interface ExplorerShellProps {
  domain: string;
}

export function ExplorerShell({ domain }: ExplorerShellProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const transition = useOptionalTraceTransition();
  const { certs, timeline, headers, anyPending, coldStart, timings } = useScan(domain);
  const [shareOpen, setShareOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  const year = useExplorerStore((s) => s.year);
  const playing = useExplorerStore((s) => s.playing);
  const speed = useExplorerStore((s) => s.speed);
  const selectedNodeId = useExplorerStore((s) => s.selectedNodeId);
  const hoverNodeId = useExplorerStore((s) => s.hoverNodeId);
  const bucketFilter = useExplorerStore((s) => s.bucketFilter);
  const showIssuers = useExplorerStore((s) => s.showIssuers);
  const showLabels = useExplorerStore((s) => s.showLabels);
  const view = useExplorerStore((s) => s.view);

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

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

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

  function navigateToDomain(nextHost: string) {
    if (transition) {
      transition.startTraceTransition(nextHost);
    } else {
      router.push(`/d/${encodeURIComponent(nextHost)}`);
    }
  }

  return (
    <div className="gt2-tool-shell gt2-graphite-grain min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)]">
      {/* Compact Header */}
      <header className="gt2-tool-header border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-2.5 sm:px-6">
          <Link href="/" className="gt2-wordmark shrink-0">
            GHOSTTRAIL
          </Link>

          <div className="min-w-[200px] flex-1 max-w-md">
            <SearchBar
              initialValue={domain}
              compact
              buttonLabel="Trace"
              ariaLabel="Trace another public domain"
              onSubmitDomain={navigateToDomain}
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
              <span>Share card</span>
            </Button>
            <Link href={`/compare?a=${encodeURIComponent(domain)}`}>
              <Button variant="secondary" size="sm" className="min-h-11 lg:min-h-9">
                <span>Compare rival</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Fast switch curated domains bar */}
        <div className="border-t border-[var(--border)]/70 bg-[var(--bg)]/60">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-1.5 sm:px-6">
            <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-dim)]">
              Explore:
            </span>
            {QUICK_SWITCH_DOMAINS.map((host) => {
              const active = host === domain;
              return (
                <DomainTraceLink
                  key={host}
                  host={host}
                  className={`shrink-0 rounded-[4px] border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                    active
                      ? "border-[var(--signal)]/50 bg-[var(--signal)]/10 text-[var(--signal)]"
                      : "border-[var(--border)] text-[var(--text-dim)] hover:border-[var(--signal)]/40 hover:text-[var(--text)]"
                  }`}
                >
                  {host}
                </DomainTraceLink>
              );
            })}
          </div>
        </div>
      </header>

      <main className="gt2-tool-main mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-5 sm:px-6">
        {/* Live Source Status */}
        {(anyPending || coldStart) && (
          <div
            role="status"
            className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-dim)]"
          >
            <span>
              {coldStart
                ? "Public sources are responding slowly; available evidence renders as it arrives."
                : "Reading public sources:"}
            </span>
            <span className="font-mono">
              CT:{" "}
              {certs.isPending
                ? "reading…"
                : certs.error
                  ? "failed"
                  : timings.certsMs !== null
                    ? `${timings.certsMs} ms`
                    : "ready"}
            </span>
            <span className="font-mono">
              Wayback:{" "}
              {timeline.isPending
                ? "reading…"
                : timeline.error
                  ? "failed"
                  : timings.timelineMs !== null
                    ? `${timings.timelineMs} ms`
                    : "ready"}
            </span>
            <span className="font-mono">
              HTTP:{" "}
              {headers.isPending
                ? "reading…"
                : headers.error
                  ? "failed"
                  : timings.headersMs !== null
                    ? `${timings.headersMs} ms`
                    : "ready"}
            </span>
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

        {/* Single Sticky Responsive Timeline Controller */}
        <section
          aria-label="Timeline"
          className="sticky top-2 z-30 rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)]/95 px-3 py-2.5 shadow-sm backdrop-blur-sm sm:px-4"
        >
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
            <p className="text-xs text-[var(--text-dim)]">
              Timeline unavailable until certificate or archive data arrives.
            </p>
          )}
        </section>

        {/* Primary Stage: Interactive Wayback (37%) + Obsidian Brain (63%) */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-stretch lg:h-[min(74vh,680px)]">
          <section
            aria-label="Archived homepage time preview"
            className="w-full lg:w-[37%] rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] flex flex-col overflow-hidden aspect-[16/10] lg:aspect-auto"
          >
            {timeline.isPending ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4">
                <ThinkingOrb
                  size={68}
                  tone="amber"
                  compact
                  label="WAYBACK CDX"
                  sublabel={`Checking homepage history for ${domain}`}
                />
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
                onJumpToYear={(y) => {
                  setPlaying(false);
                  setYear(y);
                }}
              />
            )}
          </section>

          <section
            aria-label="Domain footprint groups"
            className="w-full lg:w-[63%] h-[62vh] lg:h-auto rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] flex flex-col overflow-hidden relative"
          >
            {certs.isPending ? (
              <div className="flex flex-1 flex-col justify-between bg-[#030305]">
                <ScanlineFrame tone="cyan" active height={10} />
                <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <ThinkingOrb
                    size={96}
                    tone="cyan"
                    label="READING CT LOGS"
                    sublabel={`Resolving certificates & public hostnames for ${domain}`}
                  />
                </div>
                <ScanlineFrame tone="neutral" active height={8} />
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
              />
            )}
          </section>
        </div>

        {/* Desktop Docked Node Provenance Inspector */}
        {isDesktop && (
          <NodeDockedInspector node={selectedNode} onClose={() => setSelectedNodeId(null)} />
        )}

        {/* Obsidian Footprint Telemetry & Issuer Summary Strip */}
        {certs.data && certs.data.years.first !== null && (
          <section
            aria-label="Obsidian certificate evidence summary"
            className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] px-5 py-4 gt2-halftone-field"
          >
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-dim)]">
                  Public Certificate Telemetry · {domain}
                </p>
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="text-sm text-[var(--text)]">
                    <OdometerNumber value={certs.data.total_certs_seen} /> certificates scanned
                  </span>
                  <span className="text-sm text-[var(--text-dim)]">
                    First CT observation{" "}
                    <span className="font-mono text-[var(--relic)]">{certs.data.years.first}</span>
                  </span>
                  <span className="text-sm text-[var(--text-dim)]">
                    Visible in {currentYear}:{" "}
                    <OdometerNumber value={currentSubdomainCount} className="text-[var(--signal)]" />
                  </span>
                </div>
              </div>

              {certs.data.summary.top_issuers.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[var(--text-dim)]">
                    Top issuers
                  </span>
                  {certs.data.summary.top_issuers.slice(0, 4).map((iss) => (
                    <span
                      key={iss.name}
                      className="rounded-[var(--radius-pill)] border border-[var(--border)] bg-[var(--bg)]/80 px-2.5 py-0.5 font-mono text-xs text-[var(--text)]"
                    >
                      {iss.name} · {iss.count}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Mobile / Tablet Drawer Modal */}
      {!isDesktop && (
        <NodeDrawer node={selectedNode} onClose={() => setSelectedNodeId(null)} />
      )}

      <ShareModal
        open={shareOpen}
        domain={domain}
        year={currentYear}
        certs={certs.data}
        timeline={timeline.data}
        headers={headers.data}
        onClose={() => setShareOpen(false)}
      />

      <footer className="gt2-tool-footer mt-8 border-t border-[var(--border)] py-5 text-center text-xs text-[var(--text-dim)] px-4">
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
