import { TOKENS } from "@/lib/colors";
import { formatIsoDate, formatNumber, getSiteHost } from "@/lib/format";
import type { CertsResponse } from "@/lib/types";
import { countAtYear } from "@/lib/year";

interface CompareShareCardProps {
  domainA: string;
  domainB: string;
  certsA?: CertsResponse;
  certsB?: CertsResponse;
  minYear: number;
  maxYear: number;
  selectedYear: number;
}

export function CompareShareCard({
  domainA,
  domainB,
  certsA,
  certsB,
  minYear,
  maxYear,
  selectedYear,
}: CompareShareCardProps) {
  const nA = countAtYear(certsA, selectedYear);
  const nB = countAtYear(certsB, selectedYear);

  const years: number[] = [];
  for (let y = minYear; y <= maxYear; y++) years.push(y);
  const mapA = new Map((certsA?.summary.cumulative_by_year ?? []).map((c) => [c.year, c.count]));
  const mapB = new Map((certsB?.summary.cumulative_by_year ?? []).map((c) => [c.year, c.count]));
  const maxVal = Math.max(
    1,
    ...years.map((y) => Math.max(mapA.get(y) ?? 0, mapB.get(y) ?? 0)),
  );

  const W = 1080;
  const H = 220;
  const padX = 24;
  const padY = 20;

  const toPath = (map: Map<number, number>) => {
    const pts: string[] = [];
    years.forEach((y, idx) => {
      if (!map.has(y)) return;
      const val = map.get(y) ?? 0;
      const px = padX + (idx / Math.max(1, years.length - 1)) * (W - padX * 2);
      const py = H - padY - (val / maxVal) * (H - padY * 2);
      pts.push(`${pts.length === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`);
    });
    return pts.join(" ");
  };

  return (
    <div
      style={{
        width: "1200px",
        height: "630px",
        backgroundColor: TOKENS.bg,
        color: TOKENS.text,
        border: `1px solid ${TOKENS.border}`,
        padding: "40px 52px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        fontFamily: 'var(--font-inter), "Inter", sans-serif',
        boxSizing: "border-box",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "10px",
            fontSize: "14px",
            letterSpacing: "0.14em",
            color: TOKENS.textDim,
            fontFamily: 'var(--font-jetbrains-mono), "JetBrains Mono", monospace',
          }}
        >
          <span
            style={{
              width: "10px",
              height: "10px",
              borderRadius: "999px",
              backgroundColor: TOKENS.signal,
              display: "inline-block",
            }}
          />
          <span>GHOSTTRAIL · COMPARE</span>
        </div>
        <span
          style={{
            fontSize: "14px",
            color: TOKENS.textDim,
            fontFamily: 'var(--font-jetbrains-mono), "JetBrains Mono", monospace',
          }}
        >
          {minYear}–{maxYear}
        </span>
      </div>

      {/* Counters */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div>
          <div style={{ fontSize: "34px", fontWeight: 600, color: TOKENS.signal, fontFamily: 'var(--font-jetbrains-mono), monospace' }}>
            {domainA}
          </div>
          <div style={{ fontSize: "24px", color: TOKENS.text, fontFamily: 'var(--font-jetbrains-mono), monospace' }}>
            {formatNumber(nA)} subdomains
          </div>
        </div>
        <div style={{ fontSize: "22px", color: TOKENS.textDim, fontFamily: 'var(--font-jetbrains-mono), monospace' }}>
          vs
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: "34px", fontWeight: 600, color: TOKENS.relic, fontFamily: 'var(--font-jetbrains-mono), monospace' }}>
            {domainB}
          </div>
          <div style={{ fontSize: "24px", color: TOKENS.text, fontFamily: 'var(--font-jetbrains-mono), monospace' }}>
            {formatNumber(nB)} subdomains
          </div>
        </div>
      </div>

      {/* Inline 2-Series SVG Line Chart */}
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        style={{
          backgroundColor: TOKENS.surface,
          border: `1px solid ${TOKENS.border}`,
          borderRadius: "12px",
        }}
      >
        <path d={toPath(mapA)} fill="none" stroke={TOKENS.signal} strokeWidth={3} />
        <path d={toPath(mapB)} fill="none" stroke={TOKENS.relic} strokeWidth={3} />
      </svg>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: "14px",
          color: TOKENS.textDim,
          fontFamily: 'var(--font-jetbrains-mono), "JetBrains Mono", monospace',
        }}
      >
        <span>
          {domainA} vs {domainB}: subdomain footprint, {minYear}–{maxYear}
        </span>
        <span>
          {getSiteHost()} · {formatIsoDate(new Date().toISOString())}
        </span>
      </div>
    </div>
  );
}
