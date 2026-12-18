"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useScan } from "@/hooks/useScan";
import { useCompareStore } from "@/store/compareStore";
import { computeYearRange, countAtYear } from "@/lib/year";
import { ApiClientError } from "@/lib/api";
import {
  buildLinkedInShareUrl,
  buildXIntentUrl,
  getCanonicalSiteUrl,
  renderNodeToPngDataUrl,
  triggerPngDownload,
} from "@/lib/share";
import { SearchBar } from "@/components/search/SearchBar";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Banner } from "@/components/ui/Banner";
import { Skeleton } from "@/components/ui/Skeleton";
import { TimelineBar } from "@/components/explorer/TimelineBar";
import { FootprintGraph } from "@/components/explorer/FootprintGraph";
import { TimePreview } from "@/components/explorer/TimePreview";
import { RaceBars } from "./RaceBars";
import { HeadToHead } from "./HeadToHead";
import { CompareShareCard } from "@/components/share/CompareShareCard";
import { useModalA11y } from "@/hooks/useModalA11y";

const LazyRaceChart = dynamic(
  () => import("./RaceChart").then((m) => m.RaceChart),
  { ssr: false, loading: () => <Skeleton className="h-72 w-full rounded-[var(--radius-panel)]" /> },
);

interface CompareShellProps {
  initialA: string | null;
  initialB: string | null;
  initialYearParam: number | null;
}

const DEFAULT_FILTER = {
  root: true,
  customer: true,
  internal: true,
  infra: true,
  ghost: true,
  other: true,
};

export function CompareShell({ initialA, initialB, initialYearParam }: CompareShellProps) {
  const router = useRouter();
  const domainA = initialA ?? "";
  const domainB = initialB ?? "";
  const bothPresent = Boolean(domainA && domainB);
  const sameDomain = bothPresent && domainA.trim().toLowerCase() === domainB.trim().toLowerCase();

  const scanA = useScan(domainA);
  const scanB = useScan(domainB);

  const year = useCompareStore((s) => s.year);
  const playing = useCompareStore((s) => s.playing);
  const speed = useCompareStore((s) => s.speed);
  const logScale = useCompareStore((s) => s.logScale);
  const mobilePreviewTab = useCompareStore((s) => s.mobilePreviewTab);

  const initPair = useCompareStore((s) => s.initPair);
  const setYear = useCompareStore((s) => s.setYear);
  const setPlaying = useCompareStore((s) => s.setPlaying);
  const togglePlaying = useCompareStore((s) => s.togglePlaying);
  const cycleSpeed = useCompareStore((s) => s.cycleSpeed);
  const setLogScale = useCompareStore((s) => s.setLogScale);
  const setMobilePreviewTab = useCompareStore((s) => s.setMobilePreviewTab);

  const [shareOpen, setShareOpen] = useState(false);
  const [busyShare, setBusyShare] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const shareDialogRef = useRef<HTMLDivElement>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  useModalA11y(shareOpen, () => setShareOpen(false), shareDialogRef);

  const rangeA = computeYearRange(scanA.certs.data, scanA.timeline.data);
  const rangeB = computeYearRange(scanB.certs.data, scanB.timeline.data);

  const unionRange = useMemo(() => {
    const mins = [rangeA?.minYear, rangeB?.minYear].filter((y): y is number => y !== undefined);
    const maxs = [rangeA?.maxYear, rangeB?.maxYear].filter((y): y is number => y !== undefined);
    if (mins.length === 0 || maxs.length === 0) return null;
    return { minYear: Math.min(...mins), maxYear: Math.max(...maxs) };
  }, [rangeA, rangeB]);

  const pairKey = `${domainA}::${domainB}`;
  useEffect(() => {
    if (!unionRange) return;
    const initial =
      initialYearParam !== null && Number.isFinite(initialYearParam)
        ? Math.min(unionRange.maxYear, Math.max(unionRange.minYear, initialYearParam))
        : unionRange.maxYear;
    initPair(pairKey, initial);
  }, [pairKey, unionRange, initialYearParam, initPair]);

  useEffect(() => {
    if (year === null || typeof window === "undefined" || !bothPresent) return;
    const timer = setTimeout(() => {
      const url = new URL(window.location.href);
      if (url.searchParams.get("y") !== String(year)) {
        url.searchParams.set("y", String(year));
        window.history.replaceState(null, "", url.toString());
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [year, bothPresent]);

  const currentYear = year ?? unionRange?.maxYear ?? new Date().getUTCFullYear();
  const minYear = unionRange?.minYear ?? currentYear;
  const maxYear = unionRange?.maxYear ?? currentYear;

  const countA = scanA.certs.data ? countAtYear(scanA.certs.data, currentYear) : null;
  const countB = scanB.certs.data ? countAtYear(scanB.certs.data, currentYear) : null;

  const unionSnapshots = useMemo(() => {
    const set = new Set<number>();
    for (const s of scanA.timeline.data?.snapshots ?? []) set.add(s.year);
    for (const s of scanB.timeline.data?.snapshots ?? []) set.add(s.year);
    return set;
  }, [scanA.timeline.data?.snapshots, scanB.timeline.data?.snapshots]);

  function navigateCompare(nextA: string, nextB: string) {
    const params = new URLSearchParams();
    if (nextA) params.set("a", nextA);
    if (nextB) params.set("b", nextB);
    if (year !== null) params.set("y", String(year));
    router.push(`/compare?${params.toString()}`);
  }

  function handleSwap() {
    if (!domainA && !domainB) return;
    const params = new URLSearchParams();
    if (domainB) params.set("a", domainB);
    if (domainA) params.set("b", domainA);
    if (year !== null) params.set("y", String(year));
    router.push(`/compare?${params.toString()}`);
  }

  const canonicalUrl = `${getCanonicalSiteUrl()}/compare?a=${encodeURIComponent(domainA)}&b=${encodeURIComponent(domainB)}&y=${currentYear}`;
  const shareText = `${domainA} vs ${domainB}: who has the bigger public footprint?`;

  async function handleDownloadComparePng() {
    if (!exportRef.current) return;
    setBusyShare(true);
    setShareError(null);
    try {
      const dataUrl = await renderNodeToPngDataUrl(exportRef.current);
      triggerPngDownload(dataUrl, `ghosttrail-compare-${domainA}-vs-${domainB}-${currentYear}.png`);
    } catch {
      setShareError("The comparison PNG could not be generated. Try again or copy the link.");
    } finally {
      setBusyShare(false);
    }
  }

  return (
    <div className="gt2-tool-shell min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <header className="gt2-tool-header border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="gt2-wordmark font-mono text-sm font-semibold tracking-[0.08em] text-[var(--text)] hover:text-[var(--signal)] transition-colors shrink-0"
          >
            GHOSTTRAIL
          </Link>

          <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
            <SearchBar
              initialValue={domainA}
              compact
              placeholder="swiggy.com"
              buttonLabel="Load A"
              ariaLabel="Domain A"
              onSubmitDomain={(nextA) => navigateCompare(nextA, domainB)}
            />
            <SearchBar
              initialValue={domainB}
              compact
              placeholder="zomato.com"
              buttonLabel="Load B"
              ariaLabel="Domain B"
              onSubmitDomain={(nextB) => navigateCompare(domainA, nextB)}
            />
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="min-h-11 lg:min-h-9"
              onClick={handleSwap}
              disabled={!domainA && !domainB}
              aria-label="Swap domains A and B"
            >
              <span>Swap domains</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              className="min-h-11 lg:min-h-9"
              onClick={() => setShareOpen(true)}
              disabled={!bothPresent || sameDomain}
              aria-label="Share comparison"
            >
              <span>Share</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="gt2-tool-main mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-4 py-7 sm:px-6">
        {!bothPresent ? (
          <section className="grid gap-7 border-y border-[var(--border)] py-10 md:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)] md:items-end md:gap-16">
            <div>
              <p className="text-xs uppercase tracking-[0.12em] text-[var(--relic)]">Domain comparison</p>
              <h1 className="mt-4 max-w-lg text-4xl font-medium leading-[1.02] tracking-tight text-[var(--text)] sm:text-5xl">
                Two public footprints. One shared timeline.
              </h1>
            </div>
            <div>
              <p className="max-w-xl text-sm leading-relaxed text-[var(--text-dim)]">
                Compare when public hostnames first appeared, how certificate footprints changed,
                and which archived homepages remain available. Enter two different public domains
                above to start.
              </p>
              <Link
                href="/compare?a=github.com&b=vercel.com"
                className="mt-5 inline-flex min-h-10 items-center border-b border-[var(--signal)] text-sm text-[var(--text)] hover:text-[var(--signal)]"
              >
                Try github.com vs vercel.com
              </Link>
            </div>
          </section>
        ) : sameDomain ? (
          <section className="border-t border-[var(--border)] py-8">
            <p className="text-xs uppercase tracking-[0.12em] text-[var(--relic)]">Compare domains</p>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[var(--text)]">Choose two different domains.</h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-dim)]">
              Both fields currently point to <span className="font-mono text-[var(--text)]">{domainA}</span>.
              Change either domain to compare two separate public footprints.
            </p>
          </section>
        ) : (
          <>
            <RaceBars
              domainA={domainA}
              domainB={domainB}
              countA={countA}
              countB={countB}
              statusA={scanA.certs.error ? "Unavailable" : scanA.certs.isPending ? "Loading" : "No data"}
              statusB={scanB.certs.error ? "Unavailable" : scanB.certs.isPending ? "Loading" : "No data"}
              year={currentYear}
            />

            {/* Shared Timeline */}
            <section
              aria-label="Shared compare timeline"
              className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
            >
              {unionRange ? (
                <TimelineBar
                  minYear={minYear}
                  maxYear={maxYear}
                  year={currentYear}
                  playing={playing}
                  speed={speed}
                  subdomainCount={(countA ?? 0) + (countB ?? 0)}
                  snapshotYears={unionSnapshots}
                  onChangeYear={setYear}
                  onTogglePlaying={togglePlaying}
                  onPausePlaying={() => setPlaying(false)}
                  onCycleSpeed={cycleSpeed}
                />
              ) : (
                <Skeleton className="h-12 w-full" />
              )}
            </section>

            {/* Recharts Cumulative Chart */}
            <LazyRaceChart
              domainA={domainA}
              domainB={domainB}
              certsA={scanA.certs.data}
              certsB={scanB.certs.data}
              minYear={minYear}
              maxYear={maxYear}
              selectedYear={currentYear}
              logScale={logScale}
              onToggleLogScale={setLogScale}
            />

            {/* Two Compact FootprintGraphs */}
            <div className="grid gap-4 lg:grid-cols-2">
              {[
                { host: domainA, scan: scanA, accent: "text-[var(--signal)]" },
                { host: domainB, scan: scanB, accent: "text-[var(--relic)]" },
              ].map(({ host, scan, accent }) => (
                <section
                  key={host}
                  aria-label={`Footprint graph for ${host}`}
                  className="flex h-[420px] flex-col overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--bg)]"
                >
                  <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-mono">
                    <Link href={`/d/${encodeURIComponent(host)}`} className={`${accent} hover:underline`}>
                      {host}
                    </Link>
                    <span className="text-[var(--text-dim)]">
                      {countAtYear(scan.certs.data, currentYear)} subdomains
                    </span>
                  </div>

                  {scan.certs.isPending ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-4">
                      <span className="h-4 w-4 rounded-full bg-[var(--bucket-root)] shadow-[0_0_14px_var(--signal)]" />
                      <p className="text-xs text-[var(--text-dim)]">Reading certificates for {host}…</p>
                    </div>
                  ) : scan.certs.error ? (
                    <div className="p-4">
                      <Banner
                        tone="error"
                        message={
                          scan.certs.error instanceof ApiClientError
                            ? scan.certs.error.message
                            : `Couldn't load certificates for ${host}.`
                        }
                        onRetry={() => scan.certs.refetch()}
                      />
                    </div>
                  ) : scan.certs.data ? (
                    <FootprintGraph
                      certs={scan.certs.data}
                      year={currentYear}
                      selectedNodeId={null}
                      hoverNodeId={null}
                      bucketFilter={DEFAULT_FILTER}
                      showIssuers={false}
                      showLabels="auto"
                      view="graph"
                      compact
                      onSelectNode={() => {}}
                      onHoverNode={() => {}}
                      onToggleBucket={() => {}}
                      onSetShowIssuers={() => {}}
                      onSetShowLabels={() => {}}
                      onSetView={() => {}}
                    />
                  ) : null}
                </section>
              ))}
            </div>

            {/* Head-to-Head Metrics Table */}
            <HeadToHead
              domainA={domainA}
              domainB={domainB}
              certsA={scanA.certs.data}
              certsB={scanB.certs.data}
              timelineA={scanA.timeline.data}
              timelineB={scanB.timeline.data}
              headersA={scanA.headers.data}
              headersB={scanB.headers.data}
            />

            {/* Two TimePreviews (Side by side desktop, tabbed on mobile) */}
            <div className="space-y-3">
              <div className="flex items-center gap-2 lg:hidden">
                <Chip active={mobilePreviewTab === "a"} onClick={() => setMobilePreviewTab("a")}>
                  {domainA}
                </Chip>
                <Chip active={mobilePreviewTab === "b"} onClick={() => setMobilePreviewTab("b")}>
                  {domainB}
                </Chip>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <section
                  aria-label={`Archived homepage for ${domainA}`}
                  className={`${
                    mobilePreviewTab === "a" ? "flex" : "hidden lg:flex"
                  } h-[420px] flex-col overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)]`}
                >
                  {scanA.timeline.isPending ? (
                    <Skeleton className="h-full w-full" />
                  ) : scanA.timeline.error ? (
                    <div className="p-4">
                      <Banner
                        tone="error"
                        message={`Couldn't load Wayback archives for ${domainA}.`}
                        onRetry={() => scanA.timeline.refetch()}
                      />
                    </div>
                  ) : (
                    <TimePreview
                      domain={domainA}
                      snapshots={scanA.timeline.data?.snapshots ?? []}
                      year={currentYear}
                      onJumpToYear={setYear}
                    />
                  )}
                </section>

                <section
                  aria-label={`Archived homepage for ${domainB}`}
                  className={`${
                    mobilePreviewTab === "b" ? "flex" : "hidden lg:flex"
                  } h-[420px] flex-col overflow-hidden rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)]`}
                >
                  {scanB.timeline.isPending ? (
                    <Skeleton className="h-full w-full" />
                  ) : scanB.timeline.error ? (
                    <div className="p-4">
                      <Banner
                        tone="error"
                        message={`Couldn't load Wayback archives for ${domainB}.`}
                        onRetry={() => scanB.timeline.refetch()}
                      />
                    </div>
                  ) : (
                    <TimePreview
                      domain={domainB}
                      snapshots={scanB.timeline.data?.snapshots ?? []}
                      year={currentYear}
                      onJumpToYear={setYear}
                    />
                  )}
                </section>
              </div>
            </div>
          </>
        )}
      </main>

      {shareOpen && bothPresent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Share compare card"
          ref={shareDialogRef}
          tabIndex={-1}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 outline-none"
        >
          <div className="w-full max-w-3xl rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="text-base font-medium">Share comparison</h2>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                aria-label="Close share dialog"
                className="inline-flex min-h-9 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-3 text-xs text-[var(--text-dim)] hover:text-[var(--text)] cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="flex justify-center overflow-auto rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--bg)] p-3">
              <div style={{ width: "600px", height: "315px", overflow: "hidden" }}>
                <div style={{ transform: "scale(0.5)", transformOrigin: "top left" }}>
                  <CompareShareCard
                    domainA={domainA}
                    domainB={domainB}
                    certsA={scanA.certs.data}
                    certsB={scanB.certs.data}
                    minYear={minYear}
                    maxYear={maxYear}
                    selectedYear={currentYear}
                  />
                </div>
              </div>
            </div>

            {shareError && (
              <p role="alert" className="border-l-2 border-[var(--danger)] pl-3 text-sm text-[var(--text-dim)]">
                {shareError}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="primary" onClick={handleDownloadComparePng} disabled={busyShare}>
                {busyShare ? "Rendering…" : "Download PNG"}
              </Button>
              <Button
                variant="secondary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(canonicalUrl);
                    setCopiedLink(true);
                    setShareError(null);
                    setTimeout(() => setCopiedLink(false), 1800);
                  } catch {
                    setShareError("Clipboard access is unavailable. Copy the page URL from your browser.");
                  }
                }}
              >
                {copiedLink ? "Link copied" : "Copy link"}
              </Button>
              <a
                href={buildXIntentUrl(shareText, canonicalUrl)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-sm text-[var(--text)]"
              >
                Post to X
              </a>
              <a
                href={buildLinkedInShareUrl(canonicalUrl)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-sm text-[var(--text)]"
              >
                Post to LinkedIn
              </a>
            </div>
          </div>

          <div
            ref={exportRef}
            aria-hidden="true"
            style={{ position: "fixed", left: "-10000px", top: 0 }}
          >
            <CompareShareCard
              domainA={domainA}
              domainB={domainB}
              certsA={scanA.certs.data}
              certsB={scanB.certs.data}
              minYear={minYear}
              maxYear={maxYear}
              selectedYear={currentYear}
            />
          </div>
        </div>
      )}
    </div>
  );
}
