"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { usePlayback } from "@/hooks/usePlayback";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { formatNumber } from "@/lib/format";

interface TimelineBarProps {
  minYear: number;
  maxYear: number;
  year: number;
  playing: boolean;
  speed: 1 | 2 | 4;
  subdomainCount: number;
  snapshotYears: Set<number>;
  cumulativeByYear?: { year: number; count: number }[];
  firstCertYear?: number | null;
  onChangeYear: (year: number) => void;
  onTogglePlaying: () => void;
  onPausePlaying: () => void;
  onCycleSpeed: () => void;
}

export function TimelineBar({
  minYear,
  maxYear,
  year,
  playing,
  speed,
  subdomainCount,
  snapshotYears,
  cumulativeByYear = [],
  firstCertYear = null,
  onChangeYear,
  onTogglePlaying,
  onPausePlaying,
  onCycleSpeed,
}: TimelineBarProps) {
  const reducedMotion = useReducedMotion();
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const lastAnnounceRef = useRef(0);

  usePlayback({
    playing,
    speed,
    year,
    minYear,
    maxYear,
    onStep: onChangeYear,
    onStop: onPausePlaying,
  });

  // Throttled polite announcement (<= 1 per 800ms)
  useEffect(() => {
    const now = Date.now();
    const hasSnap = snapshotYears.has(year) ? "available" : "none";
    const msg = `${year}: ${subdomainCount} subdomains, snapshot ${hasSnap}`;
    const wait = Math.max(0, 800 - (now - lastAnnounceRef.current));
    const t = setTimeout(() => {
      lastAnnounceRef.current = Date.now();
      setLiveAnnouncement(msg);
    }, wait);
    return () => clearTimeout(t);
  }, [year, subdomainCount, snapshotYears]);

  const yearsList = useMemo(() => {
    const list: number[] = [];
    for (let y = minYear; y <= maxYear; y++) list.push(y);
    return list;
  }, [minYear, maxYear]);

  // Density sparkline path from cumulative deltas
  const sparklinePath = useMemo(() => {
    if (yearsList.length < 2 || cumulativeByYear.length === 0) return "";
    const countMap = new Map(cumulativeByYear.map((c) => [c.year, c.count]));
    const deltas = yearsList.map((y, idx) => {
      const cur = countMap.get(y) ?? 0;
      const prev = idx > 0 ? countMap.get(yearsList[idx - 1]) ?? 0 : 0;
      return Math.max(0, cur - prev);
    });
    const maxDelta = Math.max(1, ...deltas);
    return deltas
      .map((d, i) => {
        const x = (i / Math.max(1, deltas.length - 1)) * 100;
        const y = 18 - (d / maxDelta) * 16;
        return `${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(" ");
  }, [yearsList, cumulativeByYear]);

  const hasSnapshot = snapshotYears.has(year);
  const progressPct =
    maxYear > minYear ? ((year - minYear) / (maxYear - minYear)) * 100 : 100;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3 sm:gap-4">
        {/* Left: Play/Pause & Speed */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onTogglePlaying}
            disabled={reducedMotion}
            aria-label={playing ? "Pause timeline" : "Play timeline"}
            className="inline-flex h-11 w-11 lg:h-9 lg:w-9 items-center justify-center rounded-full bg-[var(--signal)] text-[var(--bg)] transition-transform hover:brightness-110 disabled:opacity-40 cursor-pointer"
          >
            {playing ? (
              <Pause className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Play className="h-4 w-4 translate-x-0.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onCycleSpeed}
            aria-label={`Playback speed ${speed}x`}
            className="inline-flex min-h-11 lg:min-h-9 min-w-10 items-center justify-center rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-2)] px-2.5 font-mono text-xs text-[var(--text)] hover:border-[var(--signal)]/50 cursor-pointer"
          >
            {speed}×
          </button>
        </div>

        {/* Center: Sparkline + Relic-to-Signal Track + Range */}
        <div className="relative flex-1 min-w-[200px] pt-4 pb-2">
          {sparklinePath && (
            <svg
              aria-hidden="true"
              viewBox="0 0 100 20"
              preserveAspectRatio="none"
              className="pointer-events-none absolute left-2 right-2 top-0 h-4 w-[calc(100%-1rem)] opacity-70"
            >
              <path
                d={sparklinePath}
                fill="none"
                stroke="var(--signal)"
                strokeWidth="1.2"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}

          {/* Relic (past) -> Signal (present) track */}
          <div className="relative mx-2 h-1.5 rounded-full bg-[var(--surface-2)]">
            <div
              className="absolute inset-y-0 left-0 rounded-full"
              style={{
                width: `${progressPct}%`,
                background: "linear-gradient(to right, var(--relic), var(--signal))",
              }}
            />

            {/* Snapshot ticks (filled = snapshot present, hollow = none) */}
            <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-between">
              {yearsList.map((y) => {
                const filled = snapshotYears.has(y);
                return (
                  <span
                    key={y}
                    title={`${y}: ${filled ? "Wayback snapshot available" : "No snapshot"}`}
                    className={`h-2 w-2 rounded-full border ${
                      filled
                        ? "border-[var(--relic)] bg-[var(--relic)]"
                        : "border-[var(--border)] bg-[var(--bg)]"
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <input
            type="range"
            min={minYear}
            max={maxYear}
            step={1}
            value={year}
            aria-label="Timeline year"
            aria-valuetext={`${year}: ${subdomainCount} subdomains, snapshot ${hasSnapshot ? "available" : "none"}`}
            onChange={(e) => {
              onPausePlaying();
              onChangeYear(Number(e.target.value));
            }}
            onKeyDown={(e) => {
              if (e.key === " ") {
                e.preventDefault();
                if (!reducedMotion) onTogglePlaying();
              } else if (e.shiftKey && e.key === "ArrowLeft") {
                e.preventDefault();
                onPausePlaying();
                onChangeYear(Math.max(minYear, year - 5));
              } else if (e.shiftKey && e.key === "ArrowRight") {
                e.preventDefault();
                onPausePlaying();
                onChangeYear(Math.min(maxYear, year + 5));
              }
            }}
            className="gt-slider relative z-10 -mt-3 w-full h-6"
          />

          <div className="mt-0.5 flex justify-between font-mono text-[10px] text-[var(--text-dim)]">
            <span className="text-[var(--relic)]">{minYear}</span>
            <span className="text-[var(--signal)]">{maxYear}</span>
          </div>
        </div>

        {/* Right: Mono year + subdomain count */}
        <div className="flex items-baseline gap-2.5 shrink-0 font-mono">
          <span className="text-xl font-semibold text-[var(--signal)]">{year}</span>
          <span className="text-xs text-[var(--text-dim)]">
            {formatNumber(subdomainCount)} subdomains
          </span>
        </div>
      </div>

      {firstCertYear !== null && year < firstCertYear && (
        <p className="text-xs font-mono text-[var(--relic)]">
          No public certificate records before {firstCertYear}.
        </p>
      )}

      <p className="text-xs text-[var(--text-dim)]">
        Subdomain dates are the first public certificate we saw — not necessarily when the subdomain
        was created. Certificate Transparency logs only became common after ~2013.
      </p>

      <div className="sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>
    </div>
  );
}
