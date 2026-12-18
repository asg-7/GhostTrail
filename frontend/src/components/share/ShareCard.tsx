"use client";

import { useMemo } from "react";
import { BUCKET_COLORS, NON_ROOT_BUCKETS, TOKENS } from "@/lib/colors";
import { formatIsoDate, formatNumber, getSiteHost } from "@/lib/format";
import { countAtYear } from "@/lib/year";
import type { CertNode, CertsResponse, HeadersResponse, NonRootBucket, TimelineResponse } from "@/lib/types";

interface ShareCardProps {
  domain: string;
  certs?: CertsResponse;
  timeline?: TimelineResponse;
  headers?: HeadersResponse;
  selectedYear?: number;
  variant?: "landscape" | "portrait";
}

function computeMiniGraphPositions(
  nodes: CertNode[],
): Record<string, { x: number; y: number }> {
  // A stable, category-aligned miniature. Never run a force simulation in
  // the browser just to render a share preview.
  const positions: Record<string, { x: number; y: number }> = {};
  const root = nodes.find((node) => node.bucket === "root");
  if (root) positions[root.id] = { x: 0, y: -62 };

  const categories: CertNode["bucket"][] = [
    "customer",
    "internal",
    "infra",
    "ghost",
    "other",
  ];

  categories.forEach((bucket, groupIndex) => {
    const group = nodes
      .filter((node) => node.bucket === bucket)
      .sort((a, b) => a.fqdn.localeCompare(b.fqdn))
      .slice(0, 6);
    const x = (groupIndex - 2) * 58;
    group.forEach((node, index) => {
      positions[node.id] = { x, y: -24 + index * 23 };
    });
  });

  return positions;
}

function MiniGraphSvg({
  nodes,
  positions,
  maxYear,
  width,
  height,
  accentColor,
}: {
  nodes: CertNode[];
  positions: Record<string, { x: number; y: number }>;
  maxYear: number | null;
  width: number;
  height: number;
  accentColor: string;
}) {
  const visible = useMemo(() => {
    if (maxYear === null) return nodes.filter((n) => n.bucket === "root" && positions[n.id]);
    return nodes.filter(
      (n) =>
        Boolean(positions[n.id]) &&
        (n.bucket === "root" || n.first_seen_year <= maxYear),
    );
  }, [nodes, maxYear, positions]);

  const coords = Object.values(positions);
  let minX = -50;
  let maxX = 50;
  let minY = -50;
  let maxY = 50;
  if (coords.length > 0) {
    minX = Math.min(...coords.map((c) => c.x));
    maxX = Math.max(...coords.map((c) => c.x));
    minY = Math.min(...coords.map((c) => c.y));
    maxY = Math.max(...coords.map((c) => c.y));
  }
  const spanX = Math.max(20, maxX - minX);
  const spanY = Math.max(20, maxY - minY);
  const pad = 16;
  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;

  const project = (id: string) => {
    const p = positions[id] ?? { x: 0, y: 0 };
    return {
      x: width / 2 + (p.x - cx) * scale,
      y: height / 2 + (p.y - cy) * scale,
    };
  };

  const visSet = new Set(visible.map((n) => n.id));

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        background: TOKENS.bg,
        border: `1px solid ${TOKENS.border}`,
        borderRadius: "10px",
      }}
    >
      <rect x={0} y={0} width={width} height={height} fill={TOKENS.bg} rx={10} />
      {visible.map((n) => {
        if (!n.parent || !visSet.has(n.parent)) return null;
        const a = project(n.parent);
        const b = project(n.id);
        return (
          <line
            key={`${n.parent}-${n.id}`}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={TOKENS.linkColor}
            strokeWidth={0.7}
          />
        );
      })}
      {visible.map((n) => {
        const p = project(n.id);
        const r = n.bucket === "root" ? 6.5 : 2 + Math.min(3.5, Math.log2(n.cert_count + 1) * 0.7);
        return (
          <circle
            key={n.id}
            cx={p.x}
            cy={p.y}
            r={r}
            fill={BUCKET_COLORS[n.bucket]}
            fillOpacity={n.bucket === "ghost" ? 0.5 : 0.95}
            stroke={n.bucket === "root" ? accentColor : "none"}
            strokeWidth={n.bucket === "root" ? 1.5 : 0}
          />
        );
      })}
    </svg>
  );
}

export function ShareCard({
  domain,
  certs,
  timeline,
  headers,
  selectedYear: selectedYearProp,
  variant = "landscape",
}: ShareCardProps) {
  const selectedYear =
    selectedYearProp ?? certs?.years.last ?? timeline?.years.last ?? new Date().getUTCFullYear();
  const isLandscape = variant === "landscape";
  const cardW = isLandscape ? 1200 : 1080;
  const cardH = isLandscape ? 630 : 1350;

  const firstYear = certs?.years.first ?? timeline?.years.first ?? null;
  const hasCerts = Boolean(certs && certs.years.first !== null);
  const n0 = hasCerts ? countAtYear(certs, firstYear) : null;
  const n1 = hasCerts ? countAtYear(certs, selectedYear) : null;

  const positions = useMemo(
    () => (certs?.nodes ? computeMiniGraphPositions(certs.nodes) : {}),
    [certs?.nodes],
  );

  const selectedBucketCounts = useMemo(() => {
    const counts = Object.fromEntries(
      NON_ROOT_BUCKETS.map((bucket) => [bucket.key, 0]),
    ) as Record<NonRootBucket, number>;
    for (const node of certs?.nodes ?? []) {
      if (node.bucket !== "root" && node.first_seen_year <= selectedYear) {
        counts[node.bucket] += 1;
      }
    }
    return counts;
  }, [certs?.nodes, selectedYear]);
  const bucketTotal = Math.max(
    1,
    NON_ROOT_BUCKETS.reduce((acc, bucket) => acc + selectedBucketCounts[bucket.key], 0),
  );

  const topPills = (headers?.pills ?? []).slice(0, 4).map((p) => p.label);
  const miniW = isLandscape ? 330 : 440;
  const miniH = isLandscape ? 210 : 280;

  return (
    <div
      style={{
        width: `${cardW}px`,
        height: `${cardH}px`,
        backgroundColor: TOKENS.bg,
        color: TOKENS.text,
        border: `1px solid ${TOKENS.border}`,
        padding: isLandscape ? "36px 44px" : "48px 52px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        fontFamily: 'var(--font-inter), "Inter", sans-serif',
        boxSizing: "border-box",
      }}
    >
      {/* Top Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              fontSize: "13px",
              letterSpacing: "0.14em",
              color: TOKENS.textDim,
              fontFamily: 'var(--font-jetbrains-mono), "JetBrains Mono", monospace',
            }}
          >
            <span
              style={{
                width: "9px",
                height: "9px",
                borderRadius: "999px",
                backgroundColor: TOKENS.signal,
                display: "inline-block",
              }}
            />
            <span>GHOSTTRAIL</span>
          </div>
          <div
            style={{
              marginTop: "8px",
              fontSize: isLandscape ? "38px" : "44px",
              fontWeight: 600,
              fontFamily: 'var(--font-jetbrains-mono), "JetBrains Mono", monospace',
              color: TOKENS.text,
              lineHeight: 1.1,
            }}
          >
            {domain}
          </div>
        </div>

        {topPills.length > 0 && (
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "flex-end", maxWidth: "420px" }}>
            {topPills.map((label) => (
              <span
                key={label}
                style={{
                  border: `1px solid ${TOKENS.border}`,
                  backgroundColor: TOKENS.surface,
                  borderRadius: "999px",
                  padding: "5px 12px",
                  fontSize: "13px",
                  color: TOKENS.text,
                }}
              >
                {label}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Center: THEN -> NOW */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: isLandscape ? "18px" : "28px",
          backgroundColor: TOKENS.surface,
          border: `1px solid ${TOKENS.border}`,
          borderRadius: "12px",
          padding: isLandscape ? "24px 28px" : "32px",
        }}
      >
        <div
          style={{
            display: "flex",
            flexDirection: isLandscape ? "row" : "column",
            alignItems: "center",
            justifyContent: "space-between",
            gap: isLandscape ? "24px" : "28px",
          }}
        >
          {/* THEN */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: "12px" }}>
              <span
                style={{
                  fontSize: "26px",
                  fontWeight: 600,
                  color: TOKENS.relic,
                  fontFamily: 'var(--font-jetbrains-mono), "JetBrains Mono", monospace',
                }}
              >
                {firstYear ?? "—"}
              </span>
              <span style={{ fontSize: "15px", color: TOKENS.textDim }}>
                {n0 !== null ? `${formatNumber(n0)} subdomains` : "—"}
              </span>
            </div>
            {certs?.nodes && (
              <MiniGraphSvg
                nodes={certs.nodes}
                positions={positions}
                maxYear={firstYear}
                width={miniW}
                height={miniH}
                accentColor={TOKENS.relic}
              />
            )}
          </div>

          <div
            style={{
              fontSize: "30px",
              color: TOKENS.signal,
              fontFamily: 'var(--font-jetbrains-mono), "JetBrains Mono", monospace',
            }}
          >
            {isLandscape ? "→" : "↓"}
          </div>

          {/* NOW */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: "12px" }}>
              <span
                style={{
                  fontSize: "26px",
                  fontWeight: 600,
                  color: TOKENS.signal,
                  fontFamily: 'var(--font-jetbrains-mono), "JetBrains Mono", monospace',
                }}
              >
                {selectedYear}
              </span>
              <span style={{ fontSize: "15px", color: TOKENS.textDim }}>
                {n1 !== null ? `${formatNumber(n1)} subdomains` : "—"}
              </span>
            </div>
            {certs?.nodes && (
              <MiniGraphSvg
                nodes={certs.nodes}
                positions={positions}
                maxYear={selectedYear}
                width={miniW}
                height={miniH}
                accentColor={TOKENS.signal}
              />
            )}
          </div>
        </div>

        <div
          style={{
            textAlign: "center",
            fontSize: isLandscape ? "20px" : "24px",
            fontWeight: 500,
            fontFamily: 'var(--font-jetbrains-mono), "JetBrains Mono", monospace',
            color: TOKENS.text,
          }}
        >
          {n0 !== null && n1 !== null
            ? `${formatNumber(n0)} subdomains → ${formatNumber(n1)} subdomains`
            : `Archived trace · ${firstYear ?? "—"} → ${selectedYear}`}
        </div>
      </div>

      {/* Stacked Bucket Bar + Footer */}
      <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
        {hasCerts && (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <span style={{ color: TOKENS.textDim, fontSize: "11px" }}>
              Loaded hostnames by group in {selectedYear}
              {certs?.omitted.count ? " · some names omitted from this result" : ""}
            </span>
            <div
              style={{
                display: "flex",
                height: "10px",
                width: "100%",
                overflow: "hidden",
                borderRadius: "999px",
                backgroundColor: TOKENS.surface2,
              }}
            >
              {NON_ROOT_BUCKETS.map((b) => {
                const count = selectedBucketCounts[b.key as NonRootBucket];
                const pct = (count / bucketTotal) * 100;
                if (pct <= 0) return null;
                return (
                  <div
                    key={b.key}
                    style={{
                      width: `${pct}%`,
                      backgroundColor: BUCKET_COLORS[b.key],
                      opacity: b.key === "ghost" ? 0.55 : 1,
                    }}
                  />
                );
              })}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", fontSize: "12px", color: TOKENS.textDim }}>
              {NON_ROOT_BUCKETS.map((b) => {
                const count = certs?.summary.by_bucket[b.key as NonRootBucket] ?? 0;
                const pct = Math.round((count / bucketTotal) * 100);
                return (
                  <span key={b.key} style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <span
                      style={{
                        width: "8px",
                        height: "8px",
                        borderRadius: "999px",
                        backgroundColor: BUCKET_COLORS[b.key],
                        display: "inline-block",
                      }}
                    />
                    <span>
                      {b.label} {pct}%
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: "13px",
            color: TOKENS.textDim,
            fontFamily: 'var(--font-jetbrains-mono), "JetBrains Mono", monospace',
          }}
        >
          <span>{getSiteHost()} · passive public data</span>
          <span>{formatIsoDate(new Date().toISOString())}</span>
        </div>
      </div>
    </div>
  );
}
