"use client";

import { formatNumber } from "@/lib/format";

interface RaceBarsProps {
  domainA: string;
  domainB: string;
  countA: number | null;
  countB: number | null;
  statusA?: string;
  statusB?: string;
  year: number;
}

export function RaceBars({
  domainA,
  domainB,
  countA,
  countB,
  statusA = "Loading",
  statusB = "Loading",
  year,
}: RaceBarsProps) {
  const maxVal = Math.max(1, countA ?? 0, countB ?? 0);
  const pctA = countA === null ? 0 : Math.round((countA / maxVal) * 100);
  const pctB = countB === null ? 0 : Math.round((countB / maxVal) * 100);

  const leaderLabel =
    countA === null || countB === null
      ? "Footprint counts appear as each source responds"
      : countA === countB
        ? `Equal footprint in ${year}`
        : `Larger footprint in ${year}: ${countA > countB ? domainA : domainB}`;

  return (
    <section
      aria-label="Subdomain footprint race"
      className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono text-[var(--text-dim)]">{leaderLabel}</span>
        <span className="font-mono text-[var(--text-dim)]">Year {year}</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-sm font-medium text-[var(--signal)] truncate">
              {domainA}
            </span>
            <span className="font-mono text-xl font-semibold text-[var(--text)]">
              {countA === null ? statusA : formatNumber(countA)}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
            <div
              className="h-full rounded-full bg-[var(--signal)] transition-[width] duration-[var(--dur-counter)] ease-[var(--ease-state)]"
              style={{ width: `${pctA}%` }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-sm font-medium text-[var(--relic)] truncate">
              {domainB}
            </span>
            <span className="font-mono text-xl font-semibold text-[var(--text)]">
              {countB === null ? statusB : formatNumber(countB)}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-2)]">
            <div
              className="h-full rounded-full bg-[var(--relic)] transition-[width] duration-[var(--dur-counter)] ease-[var(--ease-state)]"
              style={{ width: `${pctB}%` }}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
