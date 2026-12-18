"use client";

import { NON_ROOT_BUCKETS } from "@/lib/colors";
import type { Bucket, CertNode } from "@/lib/types";

interface GraphLegendProps {
  nodes: CertNode[];
  year: number | null;
  bucketFilter: Record<Bucket, boolean>;
  onToggleBucket: (bucket: Bucket) => void;
}

export function GraphLegend({ nodes, year, bucketFilter, onToggleBucket }: GraphLegendProps) {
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
    if (year !== null && node.first_seen_year <= year) counts[node.bucket] += 1;
  }

  return (
    <div aria-label="Filter footprint categories" className="flex flex-wrap items-center gap-2">
      {NON_ROOT_BUCKETS.map((meta) => {
        const active = bucketFilter[meta.key] ?? true;
        return (
          <button
            key={meta.key}
            type="button"
            onClick={() => onToggleBucket(meta.key)}
            aria-pressed={active}
            className={`inline-flex items-center gap-1.5 border-b py-1 text-xs transition-colors ${active ? "border-[var(--signal)] text-[var(--text)]" : "border-transparent text-[var(--text-dim)] opacity-65 hover:opacity-100"}`}
          >
            <span>{meta.label}</span>
            <span className="font-mono text-[var(--text-dim)]">{counts[meta.key]}</span>
          </button>
        );
      })}
    </div>
  );
}
