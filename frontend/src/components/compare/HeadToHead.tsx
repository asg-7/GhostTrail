import type { CertsResponse, HeadersResponse, TimelineResponse } from "@/lib/types";
import { formatNumber } from "@/lib/format";

interface HeadToHeadProps {
  domainA: string;
  domainB: string;
  certsA?: CertsResponse;
  certsB?: CertsResponse;
  timelineA?: TimelineResponse;
  timelineB?: TimelineResponse;
  headersA?: HeadersResponse;
  headersB?: HeadersResponse;
}

function pctBucket(certs: CertsResponse | undefined, key: "customer" | "internal" | "infra" | "ghost"): number | null {
  if (!certs || certs.summary.total_subdomains === 0) return null;
  return Math.round((certs.summary.by_bucket[key] / certs.summary.total_subdomains) * 100);
}

export function HeadToHead({
  domainA,
  domainB,
  certsA,
  certsB,
  timelineA,
  timelineB,
  headersA,
  headersB,
}: HeadToHeadProps) {
  const rows: {
    label: string;
    valA: string;
    valB: string;
    numA?: number | null;
    numB?: number | null;
    higherWins?: boolean;
  }[] = [
    {
      label: "Total subdomains",
      valA: certsA ? formatNumber(certsA.summary.total_subdomains) : "—",
      valB: certsB ? formatNumber(certsB.summary.total_subdomains) : "—",
      numA: certsA?.summary.total_subdomains ?? null,
      numB: certsB?.summary.total_subdomains ?? null,
      higherWins: true,
    },
    {
      label: "First certificate year",
      valA: certsA?.years.first ? String(certsA.years.first) : "—",
      valB: certsB?.years.first ? String(certsB.years.first) : "—",
      numA: certsA?.years.first ?? null,
      numB: certsB?.years.first ?? null,
      higherWins: false,
    },
    {
      label: "Customer-facing %",
      valA: pctBucket(certsA, "customer") !== null ? `${pctBucket(certsA, "customer")}%` : "—",
      valB: pctBucket(certsB, "customer") !== null ? `${pctBucket(certsB, "customer")}%` : "—",
      numA: pctBucket(certsA, "customer"),
      numB: pctBucket(certsB, "customer"),
      higherWins: true,
    },
    {
      label: "Internal / Staging %",
      valA: pctBucket(certsA, "internal") !== null ? `${pctBucket(certsA, "internal")}%` : "—",
      valB: pctBucket(certsB, "internal") !== null ? `${pctBucket(certsB, "internal")}%` : "—",
      numA: pctBucket(certsA, "internal"),
      numB: pctBucket(certsB, "internal"),
      higherWins: true,
    },
    {
      label: "API / Infra / Mail %",
      valA: pctBucket(certsA, "infra") !== null ? `${pctBucket(certsA, "infra")}%` : "—",
      valB: pctBucket(certsB, "infra") !== null ? `${pctBucket(certsB, "infra")}%` : "—",
      numA: pctBucket(certsA, "infra"),
      numB: pctBucket(certsB, "infra"),
      higherWins: true,
    },
    {
      label: "Ghost / Legacy %",
      valA: pctBucket(certsA, "ghost") !== null ? `${pctBucket(certsA, "ghost")}%` : "—",
      valB: pctBucket(certsB, "ghost") !== null ? `${pctBucket(certsB, "ghost")}%` : "—",
      numA: pctBucket(certsA, "ghost"),
      numB: pctBucket(certsB, "ghost"),
      higherWins: true,
    },
    {
      label: "Ghost nodes count",
      valA: certsA ? formatNumber(certsA.summary.by_bucket.ghost) : "—",
      valB: certsB ? formatNumber(certsB.summary.by_bucket.ghost) : "—",
      numA: certsA?.summary.by_bucket.ghost ?? null,
      numB: certsB?.summary.by_bucket.ghost ?? null,
      higherWins: true,
    },
    {
      label: "Top CA",
      valA: certsA?.summary.top_issuers[0]?.name ?? "—",
      valB: certsB?.summary.top_issuers[0]?.name ?? "—",
    },
    {
      label: "CDN / hosting pills",
      valA: headersA?.pills.slice(0, 3).map((p) => p.label).join(", ") || "—",
      valB: headersB?.pills.slice(0, 3).map((p) => p.label).join(", ") || "—",
    },
    {
      label: "Wayback snapshots",
      valA: timelineA ? formatNumber(timelineA.snapshots.length) : "—",
      valB: timelineB ? formatNumber(timelineB.snapshots.length) : "—",
      numA: timelineA?.snapshots.length ?? null,
      numB: timelineB?.snapshots.length ?? null,
      higherWins: true,
    },
    {
      label: "Forgotten pages",
      valA: timelineA ? formatNumber(timelineA.forgotten_pages.length) : "—",
      valB: timelineB ? formatNumber(timelineB.forgotten_pages.length) : "—",
      numA: timelineA?.forgotten_pages.length ?? null,
      numB: timelineB?.forgotten_pages.length ?? null,
      higherWins: true,
    },
    {
      label: "HSTS / CSP present",
      valA: headersA
        ? `${headersA.security_headers.hsts ? "HSTS" : "no HSTS"} · ${headersA.security_headers.csp ? "CSP" : "no CSP"}`
        : "—",
      valB: headersB
        ? `${headersB.security_headers.hsts ? "HSTS" : "no HSTS"} · ${headersB.security_headers.csp ? "CSP" : "no CSP"}`
        : "—",
    },
  ];

  return (
    <section
      aria-label="Head to head comparison"
      className="overflow-x-auto rounded-[var(--radius-panel)] border border-[var(--border)] bg-[var(--surface)]"
    >
      <table className="w-full border-collapse text-left text-xs sm:text-sm">
        <thead>
          <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]">
            <th scope="col" className="px-4 py-2.5 font-medium text-[var(--text-dim)]">
              Metric
            </th>
            <th scope="col" className="px-4 py-2.5 font-mono font-medium text-[var(--signal)]">
              {domainA}
            </th>
            <th scope="col" className="px-4 py-2.5 font-mono font-medium text-[var(--relic)]">
              {domainB}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const canCompare =
              r.numA !== undefined &&
              r.numA !== null &&
              r.numB !== undefined &&
              r.numB !== null &&
              r.numA !== r.numB;
            const highlightA = canCompare
              ? r.higherWins
                ? (r.numA as number) > (r.numB as number)
                : (r.numA as number) < (r.numB as number)
              : false;
            const highlightB = canCompare && !highlightA;

            return (
              <tr key={r.label} className="border-b border-[var(--border)]/60">
                <td className="px-4 py-2.5 text-[var(--text-dim)]">{r.label}</td>
                <td
                  className={`px-4 py-2.5 font-mono ${
                    highlightA
                      ? "bg-[var(--signal)]/8 text-[var(--text)] font-medium"
                      : "text-[var(--text-dim)]"
                  }`}
                >
                  {r.valA}
                </td>
                <td
                  className={`px-4 py-2.5 font-mono ${
                    highlightB
                      ? "bg-[var(--relic)]/8 text-[var(--text)] font-medium"
                      : "text-[var(--text-dim)]"
                  }`}
                >
                  {r.valB}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
