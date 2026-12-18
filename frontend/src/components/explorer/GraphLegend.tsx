"use client";

import { NON_ROOT_BUCKETS } from "@/lib/colors";
import type { Bucket, CertNode } from "@/lib/types";
import { Tooltip } from "@/components/ui/Tooltip";

interface GraphLegendProps {
  nodes: CertNode[];
  year: number | null;
  bucketFilter: Record<Bucket, boolean>;
  onToggleBucket: (bucket: Bucket) => void;
}

export function GraphLegend({
  nodes,
  year,
  bucketFilter,
  onToggleBucket,
}: GraphLegendProps) {
  const counts: Record<Bucket, number> = {
    root: 0,
    customer: 0,
    internal: 0,
    infra: 0,
    ghost: 0,
    other: 0,
  };

  for (const node of nodes) {
    if (node.bucket === "root") continue;
    if (year !== null && node.first_seen_year <= year) {
      counts[node.bucket] += 1;
    }
  }

  return (
    <div
      aria-label="Subdomain categories"
      className="floating-glass flex flex-wrap items-center gap-1.5 rounded-[var(--radius-panel)] p-1.5"
    >
      {NON_ROOT_BUCKETS.map((meta) => {
        const active = bucketFilter[meta.key] ?? true;
        const chipBtn = (
          <button
            type="button"
            onClick={() => onToggleBucket(meta.key)}
            aria-pressed={active}
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-[var(--radius-pill)] border px-2.5 py-0.5 text-xs transition-opacity duration-[var(--dur-hover)] cursor-pointer ${
              active
                ? "border-[var(--border)] bg-[var(--surface-2)] text-[var(--text)] opacity-100"
                : "border-[var(--border)]/60 bg-transparent text-[var(--text-dim)] opacity-45"
            }`}
          >
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{
                backgroundColor: meta.cssVar,
                opacity: meta.key === "ghost" ? 0.5 : 1,
                outline: meta.key === "ghost" ? `1px dashed ${meta.cssVar}` : undefined,
                outlineOffset: meta.key === "ghost" ? "1px" : undefined,
              }}
              aria-hidden="true"
            />
            <span>{meta.label}</span>
            <span className="font-mono text-[var(--text-dim)]">{counts[meta.key]}</span>
          </button>
        );

        return meta.tooltip ? (
          <Tooltip key={meta.key} content={meta.tooltip}>
            {chipBtn}
          </Tooltip>
        ) : (
          <span key={meta.key}>{chipBtn}</span>
        );
      })}
    </div>
  );
}
