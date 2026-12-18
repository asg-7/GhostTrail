"use client";

import { useMemo, useState } from "react";
import { formatNumber } from "@/lib/format";
import { countAtYear, newInYear, visibleNodes } from "@/lib/year";
import type { Bucket, CertNode, CertsResponse, NonRootBucket } from "@/lib/types";
import { NodeTable } from "./NodeTable";
import { GraphLegend } from "./GraphLegend";

interface FootprintGraphProps {
  certs: CertsResponse;
  year: number | null;
  selectedNodeId: string | null;
  hoverNodeId: string | null;
  bucketFilter: Record<Bucket, boolean>;
  showIssuers: boolean;
  showLabels: "auto" | "all" | "none";
  view: "graph" | "table";
  compact?: boolean;
  onSelectNode: (id: string | null) => void;
  onHoverNode: (id: string | null) => void;
  onToggleBucket: (bucket: Bucket) => void;
  onSetShowIssuers: (show: boolean) => void;
  onSetShowLabels: (mode: "auto" | "all" | "none") => void;
  onSetView: (view: "graph" | "table") => void;
}

const GROUPS: { key: NonRootBucket; title: string; description: string }[] = [
  { key: "customer", title: "Public-facing", description: "Hosts that appear to serve the public product or website." },
  { key: "internal", title: "Internal & staging", description: "Names that suggest development, test or internal environments." },
  { key: "infra", title: "Infrastructure", description: "API, mail, CDN and operational hostnames." },
  { key: "ghost", title: "No longer resolving", description: "Past certificate names with no current public DNS answer." },
  { key: "other", title: "Unclassified", description: "Names that do not fit the current keyword categories." },
];

function statusLabel(node: CertNode): string {
  if (node.resolves === true) return "DNS resolves";
  if (node.resolves === false) return "No DNS answer";
  return "DNS unknown";
}

export function FootprintGraph({
  certs,
  year,
  selectedNodeId,
  hoverNodeId,
  bucketFilter,
  showIssuers,
  showLabels,
  view,
  compact = false,
  onSelectNode,
  onHoverNode,
  onToggleBucket,
  onSetShowIssuers,
  onSetShowLabels,
  onSetView,
}: FootprintGraphProps) {
  const [expandedGroups, setExpandedGroups] = useState<Set<NonRootBucket>>(new Set());
  const nodesAtYear = useMemo(
    () => visibleNodes(certs.nodes, year, bucketFilter),
    [certs.nodes, year, bucketFilter],
  );
  const root = certs.nodes.find((node) => node.bucket === "root") ?? null;
  const children = useMemo(
    () =>
      GROUPS.map((group) => ({
        ...group,
        nodes: nodesAtYear
          .filter((node) => node.bucket === group.key)
          .sort((a, b) => a.fqdn.localeCompare(b.fqdn)),
      })),
    [nodesAtYear],
  );

  const totalCount = countAtYear(certs, year);
  const yearlyNew = newInYear(certs, year);
  const shownCount = nodesAtYear.filter((node) => node.bucket !== "root").length;

  function toggleExpanded(key: NonRootBucket) {
    setExpandedGroups((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-[var(--surface)]">
      <div className="border-b border-[var(--border)] px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-[var(--text-dim)]">
              Public footprint
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="font-mono text-2xl font-semibold tracking-tight text-[var(--text)]">
                {formatNumber(totalCount)}
              </span>
              <span className="text-sm text-[var(--text-dim)]">
                subdomains observed by {year ?? "—"}
              </span>
              {yearlyNew > 0 && (
                <span className="text-xs text-[var(--signal)]">+{formatNumber(yearlyNew)} first seen this year</span>
              )}
            </div>
            {certs.omitted.count > 0 && (
              <p className="mt-1 text-xs text-[var(--text-dim)]">
                Showing {formatNumber(shownCount)} loaded names. {formatNumber(certs.omitted.count)} additional names are omitted from this response.
              </p>
            )}
          </div>

          {!compact && (
            <div className="flex flex-wrap items-center gap-3">
              <div role="tablist" aria-label="Footprint display" className="inline-flex border-b border-[var(--border)]">
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "graph"}
                  onClick={() => onSetView("graph")}
                  className={`px-3 py-2 text-sm ${view === "graph" ? "border-b-2 border-[var(--signal)] text-[var(--text)]" : "text-[var(--text-dim)] hover:text-[var(--text)]"}`}
                >
                  Groups
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "table"}
                  onClick={() => onSetView("table")}
                  className={`px-3 py-2 text-sm ${view === "table" ? "border-b-2 border-[var(--signal)] text-[var(--text)]" : "text-[var(--text-dim)] hover:text-[var(--text)]"}`}
                >
                  Table
                </button>
              </div>
            </div>
          )}
        </div>
        {view === "graph" && !compact && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <GraphLegend
              nodes={certs.nodes}
              year={year}
              bucketFilter={bucketFilter}
              onToggleBucket={onToggleBucket}
            />
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-dim)]">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={showIssuers}
                  onChange={(event) => onSetShowIssuers(event.target.checked)}
                  className="accent-[var(--signal)]"
                />
                Show certificate issuers
              </label>
              <label className="inline-flex items-center gap-2">
                Labels
                <select
                  aria-label="Node label visibility"
                  value={showLabels}
                  onChange={(event) => onSetShowLabels(event.target.value as "auto" | "all" | "none")}
                  className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--text)]"
                >
                  <option value="auto">Auto</option>
                  <option value="all">All</option>
                  <option value="none">Minimal</option>
                </select>
              </label>
            </div>
          </div>
        )}
      </div>

      {view === "table" && !compact ? (
        <div className="min-h-0 flex-1 overflow-hidden">
          <NodeTable
            nodes={nodesAtYear}
            selectedNodeId={selectedNodeId}
            onSelectNode={(id) => onSelectNode(id)}
          />
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto px-4 py-4 sm:px-5">
          {root && (
            <div className="mb-5 border-b border-[var(--border)] pb-4">
              <button
                type="button"
                onClick={() => onSelectNode(root.id)}
                className={`flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors ${selectedNodeId === root.id ? "border-[var(--signal)] bg-[var(--signal)]/5" : "border-[var(--border)] bg-[var(--bg)] hover:border-[var(--text-dim)]"}`}
              >
                <span className="min-w-0">
                  <span className="block text-[10px] uppercase tracking-[0.14em] text-[var(--text-dim)]">Root domain</span>
                  <span className="mt-1 block truncate font-mono text-sm font-semibold text-[var(--text)]">{root.fqdn}</span>
                </span>
                <span className="text-xs text-[var(--text-dim)]">Open root details</span>
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-x-8 gap-y-6 xl:grid-cols-2">
            {children.map((group) => {
              const expanded = expandedGroups.has(group.key);
              const limit = compact ? 5 : 8;
              const list = expanded ? group.nodes : group.nodes.slice(0, limit);
              return (
                <section key={group.key} className="min-w-0">
                  <div className="flex items-baseline justify-between gap-3 border-b border-[var(--border)] pb-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[var(--text)]">{group.title}</h3>
                      {!compact && (
                        <p className="mt-1 text-xs text-[var(--text-dim)]">{group.description}</p>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-xs text-[var(--text-dim)]">{group.nodes.length}</span>
                  </div>

                  {group.nodes.length === 0 ? (
                    <p className="py-3 text-xs text-[var(--text-dim)]">No names in this group for the selected year.</p>
                  ) : (
                    <div className="divide-y divide-[var(--border)]/70">
                      {list.map((node) => {
                        const selected = selectedNodeId === node.id;
                        const hovered = hoverNodeId === node.id;
                        return (
                          <button
                            key={node.id}
                            type="button"
                            onClick={() => onSelectNode(node.id)}
                            onMouseEnter={() => onHoverNode(node.id)}
                            onMouseLeave={() => onHoverNode(null)}
                            onFocus={() => onHoverNode(node.id)}
                            onBlur={() => onHoverNode(null)}
                            className={`group flex w-full min-w-0 items-center justify-between gap-3 py-2.5 text-left transition-colors ${selected || hovered ? "text-[var(--signal)]" : "text-[var(--text)]"}`}
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-mono text-xs sm:text-sm">{node.fqdn}</span>
                              {showIssuers && node.issuers.length > 0 && (
                                <span className="mt-1 block truncate text-[10px] text-[var(--text-dim)]">
                                  Issuer: {node.issuers[0]}
                                </span>
                              )}
                              {showLabels !== "none" && !compact && (
                                <span className="mt-1 block text-[10px] text-[var(--text-dim)]">
                                  {statusLabel(node)}
                                </span>
                              )}
                            </span>
                            <span className="shrink-0 text-right">
                              <span className="block font-mono text-xs text-[var(--text-dim)]">{node.first_seen_year}</span>
                              <span className="mt-1 block text-[10px] text-[var(--text-dim)]">{node.cert_count} cert{node.cert_count === 1 ? "" : "s"}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {group.nodes.length > limit && (
                    <button
                      type="button"
                      onClick={() => toggleExpanded(group.key)}
                      className="mt-2 text-xs text-[var(--signal)] underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--signal)]"
                    >
                      {expanded ? "Show fewer" : `Show all ${group.nodes.length}`}
                    </button>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
