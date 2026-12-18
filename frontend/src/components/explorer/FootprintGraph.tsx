"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Maximize2,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Network,
  Table2,
} from "lucide-react";
import type {
  ForceGraphMethods,
  ForceGraphProps,
  LinkObject,
  NodeObject,
} from "react-force-graph-2d";
import { BUCKET_COLORS, TOKENS } from "@/lib/colors";
import { formatNumber } from "@/lib/format";
import { countAtYear, newInYear, visibleNodes } from "@/lib/year";
import type { Bucket, CertNode, CertsResponse } from "@/lib/types";
import { useResizeObserver } from "@/hooks/useResizeObserver";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { Chip } from "@/components/ui/Chip";
import { Tooltip } from "@/components/ui/Tooltip";
import { GraphLegend } from "./GraphLegend";
import { NodeTable } from "./NodeTable";

type TypedForceGraph = React.ComponentType<
  ForceGraphProps<NodeObject<GraphNodeDatum>, LinkObject<GraphNodeDatum, GraphLinkDatum>> & {
    ref?: React.MutableRefObject<
      | ForceGraphMethods<NodeObject<GraphNodeDatum>, LinkObject<GraphNodeDatum, GraphLinkDatum>>
      | undefined
    >;
  }
>;

const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), {
  ssr: false,
}) as TypedForceGraph;

export interface GraphNodeDatum extends CertNode {
  x?: number;
  y?: number;
  fx?: number;
  fy?: number;
  isIssuerHub?: boolean;
}

interface GraphLinkDatum {
  source: string | GraphNodeDatum;
  target: string | GraphNodeDatum;
}

export type FrozenPositionMap = Record<string, { x: number; y: number }>;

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
  onPositionsFrozen?: (positions: FrozenPositionMap) => void;
}

function nodeRadius(node: GraphNodeDatum): number {
  if (node.isIssuerHub) return 5;
  if (node.bucket === "root") return 11;
  return 3 + Math.min(6, Math.log2(node.cert_count + 1));
}

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) | 0;
  }
  return Math.abs(h) % 1000;
}

function useAnimatedCounter(target: number, disabled: boolean): number {
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);

  useEffect(() => {
    if (disabled) {
      currentRef.current = target;
      setDisplay(target);
      return;
    }
    const startVal = currentRef.current;
    if (startVal === target) return;
    const startTime = performance.now();
    const duration = 400;
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const val = Math.round(startVal + (target - startVal) * eased);
      currentRef.current = val;
      setDisplay(val);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, disabled]);

  return display;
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
  onPositionsFrozen,
}: FootprintGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<ForceGraphMethods<NodeObject<GraphNodeDatum>, LinkObject<GraphNodeDatum, GraphLinkDatum>> | undefined>(undefined);
  const size = useResizeObserver(containerRef);
  const reducedMotion = useReducedMotion();

  const appearAtRef = useRef<Map<string, number>>(new Map());
  const prevVisibleIdsRef = useRef<Set<string>>(new Set());
  const prevYearRef = useRef<number | null>(year);

  const totalCountAtYear = countAtYear(certs, year);
  const deltaInYear = newInYear(certs, year);
  const animatedCount = useAnimatedCounter(totalCountAtYear, reducedMotion);

  // Build static graphData ONCE per certs payload (or showIssuers toggle)
  const graphData = useMemo(() => {
    const nodes: GraphNodeDatum[] = certs.nodes.map((n) => ({ ...n }));
    const links: GraphLinkDatum[] = [];

    for (const n of certs.nodes) {
      if (n.parent) {
        links.push({ source: n.parent, target: n.id });
      }
    }

    if (showIssuers) {
      const topSet = new Set(certs.summary.top_issuers.map((i) => i.name));
      const issuerHubs = [...certs.summary.top_issuers.map((i) => i.name)];
      let needsOther = false;
      for (const n of certs.nodes) {
        if (n.bucket === "root") continue;
        const primary = n.issuers[0];
        if (!primary || !topSet.has(primary)) {
          needsOther = true;
          break;
        }
      }
      if (needsOther) issuerHubs.push("other");

      for (const iss of issuerHubs) {
        nodes.push({
          id: `issuer:${iss}`,
          fqdn: `issuer:${iss}`,
          label: iss === "other" ? "Other CA" : iss,
          parent: null,
          bucket: "other",
          first_seen: certs.nodes[0]?.first_seen ?? "2013-01-01",
          first_seen_year: certs.years.first ?? 2013,
          last_not_after: certs.nodes[0]?.last_not_after ?? "2026-01-01",
          cert_count: 1,
          issuers: [],
          resolves: null,
          status: "unknown",
          first_cert_id: null,
          has_wildcard_cert: false,
          isIssuerHub: true,
        });
      }

      for (const n of certs.nodes) {
        if (n.bucket === "root") continue;
        const primary = n.issuers[0];
        const hubName = primary && topSet.has(primary) ? primary : "other";
        links.push({ source: `issuer:${hubName}`, target: n.id });
      }
    }

    return { nodes, links };
  }, [certs, showIssuers]);

  // Configure force physics on mount / graphData change
  useEffect(() => {
    const fg = fgRef.current;
    if (!fg) return;
    const chargeForce = fg.d3Force("charge") as
      | { strength?: (fn: (n: GraphNodeDatum) => number) => void }
      | undefined;
    chargeForce?.strength?.((n: GraphNodeDatum) => (n.bucket === "root" ? -220 : -45));

    const linkForce = fg.d3Force("link") as
      | { distance?: (fn: (l: GraphLinkDatum) => number) => void }
      | undefined;
    linkForce?.distance?.((l: GraphLinkDatum) => {
      const src = typeof l.source === "string" ? l.source : l.source.id;
      return src === certs.domain.host ? 60 : 34;
    });
  }, [graphData, certs.domain.host, view]);

  // Track appear animations when year advances cleanly
  const visibleList = useMemo(
    () => visibleNodes(certs.nodes, year, bucketFilter),
    [certs.nodes, year, bucketFilter],
  );

  useEffect(() => {
    const prevYear = prevYearRef.current;
    const jumpSize = prevYear !== null && year !== null ? Math.abs(year - prevYear) : 99;
    const currentSet = new Set(visibleList.map((n) => n.id));
    const now = performance.now();

    if (!reducedMotion && jumpSize <= 3) {
      for (const id of currentSet) {
        if (!prevVisibleIdsRef.current.has(id)) {
          appearAtRef.current.set(id, now);
        }
      }
    }
    prevVisibleIdsRef.current = currentSet;
    prevYearRef.current = year;
  }, [visibleList, year, reducedMotion]);

  const isNodeVisible = useCallback(
    (nodeObj: NodeObject<GraphNodeDatum>) => {
      const n = nodeObj as GraphNodeDatum;
      if (n.isIssuerHub) return showIssuers;
      if (n.bucket === "root") return true;
      if (year === null) return false;
      return n.first_seen_year <= year && (bucketFilter[n.bucket] ?? true);
    },
    [year, bucketFilter, showIssuers],
  );

  const isLinkVisible = useCallback(
    (linkObj: LinkObject<GraphNodeDatum, GraphLinkDatum>) => {
      const src = typeof linkObj.source === "object" ? linkObj.source : undefined;
      const tgt = typeof linkObj.target === "object" ? linkObj.target : undefined;
      if (!src || !tgt) return false;
      return isNodeVisible(src) && isNodeVisible(tgt);
    },
    [isNodeVisible],
  );

  // Connected set for hover highlight
  const hoveredNeighbors = useMemo(() => {
    if (!hoverNodeId) return null;
    const set = new Set<string>([hoverNodeId]);
    for (const l of graphData.links) {
      const s = typeof l.source === "string" ? l.source : l.source.id;
      const t = typeof l.target === "string" ? l.target : l.target.id;
      if (s === hoverNodeId) set.add(t);
      if (t === hoverNodeId) set.add(s);
    }
    return set;
  }, [hoverNodeId, graphData.links]);

  const freezePositions = useCallback(() => {
    const posMap: FrozenPositionMap = {};
    for (const n of graphData.nodes) {
      if (typeof n.x === "number" && typeof n.y === "number") {
        n.fx = n.x;
        n.fy = n.y;
        posMap[n.id] = { x: n.x, y: n.y };
      }
    }
    onPositionsFrozen?.(posMap);
  }, [graphData.nodes, onPositionsFrozen]);

  const handleRelayout = useCallback(() => {
    for (const n of graphData.nodes) {
      n.fx = undefined;
      n.fy = undefined;
    }
    fgRef.current?.d3ReheatSimulation();
  }, [graphData.nodes]);

  const visibleCount = visibleList.length;

  const paintNode = useCallback(
    (nodeObj: NodeObject<GraphNodeDatum>, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const node = nodeObj as GraphNodeDatum;
      const x = node.x ?? 0;
      const y = node.y ?? 0;
      const baseR = nodeRadius(node);
      const now = performance.now();

      // Appear animation (700ms ease-out)
      let scale = 1;
      const appearAt = appearAtRef.current.get(node.id);
      if (appearAt !== undefined && !reducedMotion) {
        const elapsed = now - appearAt;
        if (elapsed < 700) {
          const p = Math.max(0, Math.min(1, elapsed / 700));
          const eased = 1 - Math.pow(1 - p, 3);
          scale = eased;
          const ringR = baseR + 18 * eased;
          ctx.save();
          ctx.beginPath();
          ctx.arc(x, y, ringR, 0, Math.PI * 2);
          ctx.strokeStyle = BUCKET_COLORS[node.bucket];
          ctx.globalAlpha = (1 - eased) * 0.6;
          ctx.lineWidth = 1.2 / globalScale;
          ctx.stroke();
          ctx.restore();
        } else {
          appearAtRef.current.delete(node.id);
        }
      }

      const r = baseR * scale;

      ctx.save();

      // Issuer hub hollow diamond
      if (node.isIssuerHub) {
        ctx.beginPath();
        ctx.moveTo(x, y - r);
        ctx.lineTo(x + r, y);
        ctx.lineTo(x, y + r);
        ctx.lineTo(x - r, y);
        ctx.closePath();
        ctx.strokeStyle = TOKENS.issuerColor;
        ctx.lineWidth = 1.4 / globalScale;
        ctx.stroke();
        ctx.restore();
        return;
      }

      const dimmedByHover = hoveredNeighbors !== null && !hoveredNeighbors.has(node.id);
      let alpha = dimmedByHover ? 0.2 : 1;

      if (node.bucket === "ghost") {
        const pulse = reducedMotion
          ? 0.48
          : 0.45 + 0.1 * Math.sin(now / 700 + hashId(node.id));
        alpha = dimmedByHover ? 0.18 : pulse;
      }

      ctx.globalAlpha = alpha;

      // Root subtle cyan outer glow
      if (node.bucket === "root") {
        ctx.shadowColor = TOKENS.signal;
        ctx.shadowBlur = 14;
      }

      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2);
      ctx.fillStyle = BUCKET_COLORS[node.bucket];
      ctx.fill();
      ctx.shadowBlur = 0;

      // Ghost dashed outer ring
      if (node.bucket === "ghost") {
        ctx.beginPath();
        ctx.arc(x, y, r + 2.2, 0, Math.PI * 2);
        ctx.setLineDash([4 / Math.max(0.7, globalScale), 3 / Math.max(0.7, globalScale)]);
        ctx.strokeStyle = BUCKET_COLORS.ghost;
        ctx.lineWidth = 1 / Math.max(0.7, globalScale);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Selected white 2px outline
      if (selectedNodeId === node.id) {
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(x, y, r + 2.5, 0, Math.PI * 2);
        ctx.strokeStyle = BUCKET_COLORS.root;
        ctx.lineWidth = 2 / Math.max(0.7, globalScale);
        ctx.stroke();
      }

      // Labels (scale protected above 400 visible nodes)
      const isPinnedLabel =
        node.bucket === "root" || selectedNodeId === node.id || hoverNodeId === node.id;
      let shouldLabel = false;
      if (showLabels === "none") {
        shouldLabel = isPinnedLabel;
      } else if (visibleCount > 400) {
        shouldLabel = isPinnedLabel;
      } else if (showLabels === "all") {
        shouldLabel = globalScale >= 0.8 || isPinnedLabel;
      } else {
        shouldLabel =
          isPinnedLabel ||
          (baseR >= 7 && globalScale >= 1.2) ||
          globalScale >= 2.8;
      }

      if (shouldLabel && node.label) {
        const fontSize = Math.max(8, 11 / Math.max(0.8, globalScale));
        ctx.globalAlpha = dimmedByHover ? 0.25 : 0.92;
        ctx.font = `500 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = TOKENS.text;
        ctx.fillText(node.label, x, y + r + 3 / Math.max(0.8, globalScale));
      }

      ctx.restore();
    },
    [hoveredNeighbors, selectedNodeId, hoverNodeId, showLabels, visibleCount, reducedMotion],
  );

  const paintPointerArea = useCallback(
    (nodeObj: NodeObject<GraphNodeDatum>, color: string, ctx: CanvasRenderingContext2D) => {
      const node = nodeObj as GraphNodeDatum;
      const r = nodeRadius(node) + 3;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(node.x ?? 0, node.y ?? 0, r, 0, Math.PI * 2);
      ctx.fill();
    },
    [],
  );

  const linkColorFn = useCallback(
    (linkObj: LinkObject<GraphNodeDatum, GraphLinkDatum>) => {
      if (!hoverNodeId) return TOKENS.linkColor;
      const s = typeof linkObj.source === "object" ? linkObj.source.id : String(linkObj.source);
      const t = typeof linkObj.target === "object" ? linkObj.target.id : String(linkObj.target);
      if (s === hoverNodeId || t === hoverNodeId) {
        return "rgba(148, 163, 184, 0.80)";
      }
      return "rgba(148, 163, 184, 0.15)";
    },
    [hoverNodeId],
  );

  return (
    <div ref={containerRef} className="relative flex h-full w-full flex-col overflow-hidden bg-[var(--bg)] graph-vignette">
      {/* Top floating bar: responsive flex so mobile 375px never collides */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1.5">
          <div className="floating-glass pointer-events-auto inline-flex items-baseline gap-2 rounded-[var(--radius-panel)] px-3 py-1.5">
            <span className="font-mono text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text)]">
              {formatNumber(animatedCount)}
            </span>
            <span className="text-xs text-[var(--text-dim)]">
              subdomains in <span className="font-mono text-[var(--signal)]">{year ?? "—"}</span>
            </span>
            {deltaInYear > 0 && (
              <Chip tone="signal">+{formatNumber(deltaInYear)} this year</Chip>
            )}
          </div>
          {certs.omitted.count > 0 && (
            <div className="pointer-events-auto">
              <Tooltip
                content={`Showing top ${certs.nodes.length - 1} subdomains; totals still reflect all ${formatNumber(certs.summary.total_subdomains)} discovered names.`}
              >
                <Chip tone="warn">+{formatNumber(certs.omitted.count)} more subdomains not drawn</Chip>
              </Tooltip>
            </div>
          )}
        </div>

        {/* Top-right floating controls */}
        {!compact && (
          <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
            <div
              role="tablist"
              aria-label="Graph display mode"
              className="floating-glass inline-flex rounded-[var(--radius-control)] p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={view === "graph"}
                onClick={() => onSetView("graph")}
                className={`inline-flex min-h-8 items-center gap-1 rounded-[6px] px-2.5 text-xs cursor-pointer ${
                  view === "graph"
                    ? "bg-[var(--surface-2)] text-[var(--signal)]"
                    : "text-[var(--text-dim)] hover:text-[var(--text)]"
                }`}
              >
                <Network className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Graph</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "table"}
                onClick={() => onSetView("table")}
                className={`inline-flex min-h-8 items-center gap-1 rounded-[6px] px-2.5 text-xs cursor-pointer ${
                  view === "table"
                    ? "bg-[var(--surface-2)] text-[var(--signal)]"
                    : "text-[var(--text-dim)] hover:text-[var(--text)]"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Table</span>
              </button>
            </div>

            {view === "graph" && (
              <div className="floating-glass hidden sm:flex items-center gap-1 rounded-[var(--radius-control)] p-1">
                <button
                  type="button"
                  aria-label="Zoom in"
                  onClick={() => fgRef.current?.zoom((fgRef.current?.zoom() ?? 1) * 1.35, 250)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] cursor-pointer"
                >
                  <ZoomIn className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Zoom out"
                  onClick={() => fgRef.current?.zoom((fgRef.current?.zoom() ?? 1) / 1.35, 250)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] cursor-pointer"
                >
                  <ZoomOut className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Fit graph to view"
                  onClick={() => fgRef.current?.zoomToFit(400, 40)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] cursor-pointer"
                >
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Re-layout graph"
                  onClick={handleRelayout}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>

                <label className="ml-1 inline-flex items-center gap-1.5 px-2 text-xs text-[var(--text-dim)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showIssuers}
                    onChange={(e) => onSetShowIssuers(e.target.checked)}
                    className="accent-[var(--signal)]"
                  />
                  <span>Issuers</span>
                </label>

                <select
                  aria-label="Node label visibility"
                  value={showLabels}
                  onChange={(e) => onSetShowLabels(e.target.value as "auto" | "all" | "none")}
                  className="h-7 rounded-[6px] border border-[var(--border)] bg-[var(--surface-2)] px-1.5 text-xs text-[var(--text)]"
                >
                  <option value="auto">Labels: Auto</option>
                  <option value="all">Labels: All</option>
                  <option value="none">Labels: None</option>
                </select>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Canvas or Accessible Table */}
      {view === "table" && !compact ? (
        <div className="flex-1 pt-16 overflow-hidden">
          <NodeTable
            nodes={visibleList}
            selectedNodeId={selectedNodeId}
            onSelectNode={(id) => onSelectNode(id)}
          />
        </div>
      ) : (
        <div className="flex-1">
          {size.width > 0 && size.height > 0 && (
            <ForceGraph2D
              ref={fgRef}
              width={size.width}
              height={size.height}
              graphData={graphData}
              backgroundColor="rgba(0,0,0,0)"
              d3VelocityDecay={0.35}
              d3AlphaDecay={0.03}
              warmupTicks={120}
              cooldownTicks={250}
              autoPauseRedraw={visibleCount > 400}
              nodeVisibility={isNodeVisible}
              linkVisibility={isLinkVisible}
              nodeCanvasObjectMode={() => "replace"}
              nodeCanvasObject={paintNode}
              nodePointerAreaPaint={paintPointerArea}
              linkColor={linkColorFn}
              linkWidth={0.6}
              linkDirectionalParticles={0}
              onEngineStop={freezePositions}
              onNodeDragEnd={(n) => {
                const node = n as GraphNodeDatum;
                node.fx = node.x;
                node.fy = node.y;
                freezePositions();
              }}
              onNodeClick={(n) => {
                const node = n as GraphNodeDatum;
                if (!node.isIssuerHub && !compact) {
                  onSelectNode(node.id);
                }
              }}
              onNodeHover={(n) => {
                const node = n as GraphNodeDatum | null;
                onHoverNode(node && !node.isIssuerHub ? node.id : null);
              }}
              onBackgroundClick={() => {
                if (!compact) onSelectNode(null);
              }}
              nodeLabel={
                compact
                  ? (n) => `${(n as GraphNodeDatum).fqdn} (${(n as GraphNodeDatum).first_seen_year})`
                  : undefined
              }
            />
          )}
        </div>
      )}

      {/* Bottom-left floating legend */}
      {!compact && view === "graph" && (
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 z-20 flex justify-start">
          <div className="pointer-events-auto">
            <GraphLegend
              nodes={certs.nodes}
              year={year}
              bucketFilter={bucketFilter}
              onToggleBucket={onToggleBucket}
            />
          </div>
        </div>
      )}
    </div>
  );
}
