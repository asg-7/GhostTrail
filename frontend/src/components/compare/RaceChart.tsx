"use client";

import { useMemo } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { TOKENS } from "@/lib/colors";
import type { CertsResponse } from "@/lib/types";
import { Chip } from "@/components/ui/Chip";

interface RaceChartProps {
  domainA: string;
  domainB: string;
  certsA?: CertsResponse;
  certsB?: CertsResponse;
  minYear: number;
  maxYear: number;
  selectedYear: number;
  logScale: boolean;
  onToggleLogScale: (next: boolean) => void;
}

export function RaceChart({
  domainA,
  domainB,
  certsA,
  certsB,
  minYear,
  maxYear,
  selectedYear,
  logScale,
  onToggleLogScale,
}: RaceChartProps) {
  const data = useMemo(() => {
    const mapA = new Map(
      (certsA?.summary.cumulative_by_year ?? []).map((p) => [p.year, p.count]),
    );
    const mapB = new Map(
      (certsB?.summary.cumulative_by_year ?? []).map((p) => [p.year, p.count]),
    );

    const rows: { year: number; a: number | null; b: number | null }[] = [];
    for (let y = minYear; y <= maxYear; y++) {
      const rawA = mapA.has(y) ? (mapA.get(y) ?? 0) : null;
      const rawB = mapB.has(y) ? (mapB.get(y) ?? 0) : null;
      rows.push({
        year: y,
        a: logScale && rawA !== null ? Math.max(1, rawA) : rawA,
        b: logScale && rawB !== null ? Math.max(1, rawB) : rawB,
      });
    }
    return rows;
  }, [certsA, certsB, minYear, maxYear, logScale]);

  return (
    <section
      aria-label="Cumulative subdomains over time"
      className="rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-4 text-xs font-mono">
          <span className="inline-flex items-center gap-1.5 text-[var(--signal)]">
            <span className="h-2 w-2 rounded-full bg-[var(--signal)]" aria-hidden="true" />
            {domainA}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--relic)]">
            <span className="h-2 w-2 rounded-full bg-[var(--relic)]" aria-hidden="true" />
            {domainB}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <Chip active={!logScale} onClick={() => onToggleLogScale(false)}>
            Linear
          </Chip>
          <Chip active={logScale} onClick={() => onToggleLogScale(true)}>
            Log
          </Chip>
        </div>
      </div>

      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid stroke={TOKENS.border} strokeDasharray="3 3" />
            <XAxis
              dataKey="year"
              stroke={TOKENS.textDim}
              tick={{ fill: TOKENS.textDim, fontSize: 11 }}
            />
            <YAxis
              scale={logScale ? "log" : "linear"}
              domain={logScale ? [1, "auto"] : [0, "auto"]}
              allowDataOverflow={logScale}
              stroke={TOKENS.textDim}
              tick={{ fill: TOKENS.textDim, fontSize: 11 }}
              width={48}
            />
            <RechartsTooltip
              contentStyle={{
                backgroundColor: TOKENS.surface2,
                borderColor: TOKENS.border,
                borderRadius: "8px",
                color: TOKENS.text,
                fontSize: "12px",
              }}
            />
            <ReferenceLine
              x={selectedYear}
              stroke={TOKENS.signal}
              strokeDasharray="4 4"
            />
            <Line
              type="monotone"
              dataKey="a"
              name={domainA}
              stroke={TOKENS.signal}
              strokeWidth={2}
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="b"
              name={domainB}
              stroke={TOKENS.relic}
              strokeWidth={2}
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
