import type { Bucket, CertNode, CertsResponse, Snapshot, TimelineResponse } from "./types";

export interface ResolvedSnapshot {
  snapshot: Snapshot | null;
  isFuture: boolean;
}

export function snapshotForYear(
  snapshots: Snapshot[],
  year: number | null,
): ResolvedSnapshot {
  if (!snapshots.length || year === null) {
    return { snapshot: null, isFuture: false };
  }
  const sorted = [...snapshots].sort((a, b) => a.year - b.year);
  let best: Snapshot | null = null;
  for (const snap of sorted) {
    if (snap.year <= year) {
      best = snap;
    } else {
      break;
    }
  }
  if (best) {
    return { snapshot: best, isFuture: false };
  }
  return { snapshot: sorted[0], isFuture: true };
}

export function visibleNodes(
  nodes: CertNode[],
  year: number | null,
  bucketFilter: Record<Bucket, boolean>,
): CertNode[] {
  if (year === null) return nodes.filter((n) => n.bucket === "root");
  return nodes.filter((n) => {
    if (n.bucket === "root") return true;
    return n.first_seen_year <= year && (bucketFilter[n.bucket] ?? true);
  });
}

export function countAtYear(certs: CertsResponse | undefined, year: number | null): number {
  if (!certs || year === null) return 0;
  const cum = certs.summary.cumulative_by_year;
  if (cum.length > 0) {
    const exact = cum.find((c) => c.year === year);
    if (exact) return exact.count;
    if (year < cum[0].year) return 0;
    return cum[cum.length - 1].count;
  }
  return certs.nodes.filter((n) => n.bucket !== "root" && n.first_seen_year <= year).length;
}

export function newInYear(certs: CertsResponse | undefined, year: number | null): number {
  if (!certs || year === null) return 0;
  const cum = certs.summary.cumulative_by_year;
  if (cum.length > 0) {
    const idx = cum.findIndex((c) => c.year === year);
    if (idx === -1) return 0;
    const prev = idx > 0 ? cum[idx - 1].count : 0;
    return Math.max(0, cum[idx].count - prev);
  }
  return certs.nodes.filter((n) => n.bucket !== "root" && n.first_seen_year === year).length;
}

export function computeYearRange(
  certs: CertsResponse | undefined,
  timeline: TimelineResponse | undefined,
): { minYear: number; maxYear: number } | null {
  const cFirst = certs?.years.first ?? null;
  const tFirst = timeline?.years.first ?? null;
  const candidates = [cFirst, tFirst].filter((y): y is number => y !== null);
  if (candidates.length === 0) return null;
  const minYear = Math.min(...candidates);
  const maxYear = Math.max(
    certs?.years.last ?? new Date().getUTCFullYear(),
    timeline?.years.last ?? new Date().getUTCFullYear(),
    minYear,
  );
  return { minYear, maxYear };
}
