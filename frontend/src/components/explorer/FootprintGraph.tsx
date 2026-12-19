"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { BUCKET_COLORS, NON_ROOT_BUCKETS, TOKENS } from "@/lib/colors";
import { formatNumber } from "@/lib/format";
import { countAtYear, newInYear, visibleNodes } from "@/lib/year";
import { useResizeObserver } from "@/hooks/useResizeObserver";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import type { Bucket, CertNode, CertsResponse, NonRootBucket } from "@/lib/types";
import { NodeTable } from "./NodeTable";
import { GraphLegend } from "./GraphLegend";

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

interface PositionedNode {
  node: CertNode;
  x: number;
  y: number;
  radius: number;
  angle: number;
  hubX: number;
  hubY: number;
}

interface ClusterHub {
  key: NonRootBucket;
  title: string;
  x: number;
  y: number;
  angle: number;
  count: number;
  color: string;
}

const CLUSTER_CONFIG: Record<NonRootBucket, { title: string; angleDeg: number }> = {
  customer: { title: "Public-facing", angleDeg: -145 },
  infra: { title: "Infrastructure", angleDeg: -35 },
  internal: { title: "Internal & staging", angleDeg: 30 },
  ghost: { title: "Ghost / Legacy", angleDeg: 145 },
  other: { title: "Unclassified", angleDeg: 90 },
};

function statusText(node: CertNode): string {
  if (node.resolves === true) return "DNS resolves";
  if (node.resolves === false) return "No DNS answer";
  return "DNS unknown";
}

function originText(node: CertNode): string {
  if (node.evidence_origin === "descendant_inferred") return "Inferred from subdomains";
  if (node.evidence_origin === "none") return "No direct certificate";
  if (node.evidence_origin === "direct") return "Direct CT evidence";
  return "Provenance unavailable";
}

/**
 * Deterministic Obsidian Brain layout: places the root at (0,0), creates five
 * anatomical category lobes around it, and lays nodes onto concentric arcs so
 * nothing jitters or requires continuous physics simulation.
 */
function computeObsidianBrainLayout(
  nodes: CertNode[],
  root: CertNode | null,
  focusBucket: NonRootBucket | null,
  compact: boolean,
): { positioned: PositionedNode[]; hubs: ClusterHub[]; nodeById: Map<string, PositionedNode> } {
  const positioned: PositionedNode[] = [];
  const nodeById = new Map<string, PositionedNode>();
  const hubs: ClusterHub[] = [];

  if (root) {
    const rootPos: PositionedNode = {
      node: root,
      x: 0,
      y: 0,
      radius: compact ? 9 : 11,
      angle: 0,
      hubX: 0,
      hubY: 0,
    };
    positioned.push(rootPos);
    nodeById.set(root.id, rootPos);
  }

  const byBucket = new Map<NonRootBucket, CertNode[]>();
  for (const meta of NON_ROOT_BUCKETS) byBucket.set(meta.key, []);
  for (const n of nodes) {
    if (n.bucket === "root") continue;
    byBucket.get(n.bucket)?.push(n);
  }

  const hubRadius = compact ? 74 : 92;
  const baseRing = compact ? 115 : 140;
  const ringStep = compact ? 28 : 34;

  for (const meta of NON_ROOT_BUCKETS) {
    const cfg = CLUSTER_CONFIG[meta.key];
    const bucketNodes = (byBucket.get(meta.key) ?? []).sort(
      (a, b) => b.cert_count - a.cert_count || a.fqdn.localeCompare(b.fqdn),
    );
    if (focusBucket && focusBucket !== meta.key) continue;

    const centerAngle = (cfg.angleDeg * Math.PI) / 180;
    const hubX = Math.cos(centerAngle) * hubRadius;
    const hubY = Math.sin(centerAngle) * hubRadius;
    hubs.push({
      key: meta.key,
      title: cfg.title,
      x: hubX,
      y: hubY,
      angle: centerAngle,
      count: bucketNodes.length,
      color: BUCKET_COLORS[meta.key],
    });

    if (bucketNodes.length === 0) continue;

    const maxSpread = focusBucket ? Math.PI * 1.15 : 0.92;
    let index = 0;
    let ring = 0;
    while (index < bucketNodes.length) {
      const ringRadius = baseRing + ring * ringStep;
      const arcCapacity = Math.max(4, Math.floor((ringRadius * maxSpread) / 26));
      const slice = bucketNodes.slice(index, index + arcCapacity);
      const countInRing = slice.length;

      for (let i = 0; i < countInRing; i++) {
        const frac = countInRing === 1 ? 0 : i / (countInRing - 1) - 0.5;
        const theta = centerAngle + frac * maxSpread;
        const x = Math.cos(theta) * ringRadius;
        const y = Math.sin(theta) * ringRadius;
        const node = slice[i];
        const radius = Math.min(7.5, Math.max(3.2, 2.8 + Math.log2(node.cert_count + 1) * 0.95));
        const pNode: PositionedNode = { node, x, y, radius, angle: theta, hubX, hubY };
        positioned.push(pNode);
        nodeById.set(node.id, pNode);
      }

      index += countInRing;
      ring += 1;
    }
  }

  return { positioned, hubs, nodeById };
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
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { width, height } = useResizeObserver(wrapRef);
  const reducedMotion = useReducedMotion();

  const [focusBucket, setFocusBucket] = useState<NonRootBucket | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; moved: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const nodesAtYear = useMemo(
    () => visibleNodes(certs.nodes, year, bucketFilter),
    [certs.nodes, year, bucketFilter],
  );
  const root = certs.nodes.find((node) => node.bucket === "root") ?? null;

  const layout = useMemo(
    () => computeObsidianBrainLayout(nodesAtYear, root, focusBucket, compact),
    [nodesAtYear, root, focusBucket, compact],
  );

  // Sync frozen map positions cleanly if ShareCard or callers consume them
  useEffect(() => {
    if (!onPositionsFrozen) return;
    const map: FrozenPositionMap = {};
    for (const p of layout.positioned) {
      map[p.node.id] = { x: p.x, y: p.y };
    }
    onPositionsFrozen(map);
  }, [layout.positioned, onPositionsFrozen]);

  const totalCount = countAtYear(certs, year);
  const yearlyNew = newInYear(certs, year);
  const shownCount = nodesAtYear.filter((node) => node.bucket !== "root").length;
  const isSparse = shownCount > 0 && shownCount < 4;

  const hoveredItem = useMemo(
    () => (hoverNodeId ? layout.nodeById.get(hoverNodeId) ?? null : null),
    [hoverNodeId, layout.nodeById],
  );

  // Draw deterministic Obsidian Brain onto HTML5 Canvas
  useEffect(() => {
    if (view === "table" && !compact) return;
    const canvas = canvasRef.current;
    if (!canvas || width <= 0 || height <= 0) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = width * 0.5 + pan.x;
    const cy = height * 0.5 + pan.y;
    const baseFit = Math.min(width, height) / (compact ? 420 : 520);
    const scale = Math.max(0.45, Math.min(3.5, baseFit * zoom));

    ctx.clearRect(0, 0, width, height);

    // Subtle concentric obsidian depth rings
    ctx.save();
    ctx.translate(cx, cy);
    for (const ringR of [92, 140, 208, 276]) {
      ctx.beginPath();
      ctx.arc(0, 0, ringR * scale, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(155, 165, 178, 0.08)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    const activeFocusId = hoverNodeId || selectedNodeId;

    // 1. Draw root -> cluster hubs curved neural trunks
    for (const hub of layout.hubs) {
      if (hub.count === 0) continue;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      const ctrlX = hub.x * 0.45 - hub.y * 0.14;
      const ctrlY = hub.y * 0.45 + hub.x * 0.14;
      ctx.quadraticCurveTo(ctrlX * scale, ctrlY * scale, hub.x * scale, hub.y * scale);
      ctx.strokeStyle =
        focusBucket === hub.key ? `${hub.color}66` : "rgba(148, 163, 184, 0.18)";
      ctx.lineWidth = focusBucket === hub.key ? 1.5 : 1;
      ctx.stroke();
    }

    // 2. Draw neural links from hub (or parent node) -> subdomain nodes
    for (const item of layout.positioned) {
      if (item.node.bucket === "root") continue;
      const parentItem =
        item.node.parent && item.node.parent !== root?.id
          ? layout.nodeById.get(item.node.parent)
          : null;
      const sx = parentItem ? parentItem.x : item.hubX;
      const sy = parentItem ? parentItem.y : item.hubY;
      const isHighlighted =
        activeFocusId === item.node.id ||
        (parentItem && activeFocusId === parentItem.node.id);
      const nodeColor = BUCKET_COLORS[item.node.bucket];

      ctx.beginPath();
      ctx.moveTo(sx * scale, sy * scale);
      const mx = (sx + item.x) * 0.5 - (item.y - sy) * 0.12;
      const my = (sy + item.y) * 0.5 + (item.x - sx) * 0.12;
      ctx.quadraticCurveTo(mx * scale, my * scale, item.x * scale, item.y * scale);
      ctx.strokeStyle = isHighlighted
        ? `${nodeColor}CC`
        : item.node.bucket === "ghost"
          ? "rgba(196, 181, 253, 0.14)"
          : "rgba(148, 163, 184, 0.14)";
      ctx.lineWidth = isHighlighted ? 1.5 : 0.7;
      ctx.stroke();
    }

    // 3. Draw cluster hub markers
    for (const hub of layout.hubs) {
      if (hub.count === 0) continue;
      ctx.beginPath();
      ctx.arc(hub.x * scale, hub.y * scale, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#090B0F";
      ctx.fill();
      ctx.strokeStyle = hub.color;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      if (!compact) {
        ctx.font = '500 10px "JetBrains Mono", ui-monospace, monospace';
        ctx.fillStyle = TOKENS.textDim;
        ctx.textAlign = hub.x >= 0 ? "left" : "right";
        const offsetX = hub.x >= 0 ? 9 : -9;
        ctx.fillText(`${hub.title} (${hub.count})`, hub.x * scale + offsetX, hub.y * scale + 3);
      }
    }

    // 4. Draw nodes
    const labelBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [];
    for (const item of layout.positioned) {
      const { node, x, y, radius } = item;
      const px = x * scale;
      const py = y * scale;
      const isRoot = node.bucket === "root";
      const isGhost = node.bucket === "ghost";
      const isSelected = selectedNodeId === node.id;
      const isHovered = hoverNodeId === node.id;
      const color = BUCKET_COLORS[node.bucket];

      // Ghost / descendant_inferred dashed outer ring
      if (isGhost || (isRoot && node.evidence_origin === "descendant_inferred")) {
        ctx.save();
        ctx.setLineDash([2.5, 2.5]);
        ctx.beginPath();
        ctx.arc(px, py, radius + 3.5, 0, Math.PI * 2);
        ctx.strokeStyle = isGhost ? "rgba(196, 181, 253, 0.65)" : "rgba(214, 178, 122, 0.75)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }

      if (isSelected || isHovered) {
        ctx.beginPath();
        ctx.arc(px, py, radius + 5, 0, Math.PI * 2);
        ctx.strokeStyle = TOKENS.signal;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.globalAlpha = isGhost ? 0.55 : 0.94;
      ctx.fill();
      ctx.globalAlpha = 1;

      if (isRoot) {
        ctx.beginPath();
        ctx.arc(px, py, radius + 2, 0, Math.PI * 2);
        ctx.strokeStyle = TOKENS.signal;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Labels with collision suppression
      const wantLabel =
        isRoot ||
        isSelected ||
        isHovered ||
        (showLabels === "all" && !compact) ||
        (showLabels === "auto" && !compact && (node.cert_count >= 5 || layout.positioned.length <= 24));

      if (wantLabel) {
        const text = isRoot
          ? node.fqdn
          : showIssuers && node.issuers[0] && (isSelected || isHovered)
            ? `${node.label} (${node.issuers[0]})`
            : node.label;
        ctx.font = isRoot
          ? '600 11px "JetBrains Mono", ui-monospace, monospace'
          : '400 10px "JetBrains Mono", ui-monospace, monospace';
        const metrics = ctx.measureText(text);
        const tw = metrics.width;
        const lx = px + radius + 6;
        const ly = py + 3;
        const box = { x1: lx - 2, y1: ly - 10, x2: lx + tw + 4, y2: ly + 3 };

        const overlaps =
          !isRoot &&
          !isSelected &&
          !isHovered &&
          labelBoxes.some(
            (b) => !(box.x2 < b.x1 || box.x1 > b.x2 || box.y2 < b.y1 || box.y1 > b.y2),
          );

        if (!overlaps) {
          labelBoxes.push(box);
          ctx.textAlign = "left";
          ctx.fillStyle = isRoot || isSelected || isHovered ? TOKENS.text : TOKENS.textDim;
          ctx.fillText(text, lx, ly);
        }
      }
    }

    ctx.restore();
  }, [
    layout,
    width,
    height,
    zoom,
    pan,
    selectedNodeId,
    hoverNodeId,
    focusBucket,
    showLabels,
    showIssuers,
    compact,
    view,
    root?.id,
    reducedMotion,
  ]);

  function findHitNode(clientX: number, clientY: number): PositionedNode | null {
    const canvas = canvasRef.current;
    if (!canvas || width <= 0 || height <= 0) return null;
    const rect = canvas.getBoundingClientRect();
    const cx = width * 0.5 + pan.x;
    const cy = height * 0.5 + pan.y;
    const baseFit = Math.min(width, height) / (compact ? 420 : 520);
    const scale = Math.max(0.45, Math.min(3.5, baseFit * zoom));

    const worldX = (clientX - rect.left - cx) / scale;
    const worldY = (clientY - rect.top - cy) / scale;

    let closest: PositionedNode | null = null;
    let minD2 = (16 / scale) * (16 / scale);
    for (const p of layout.positioned) {
      const dx = p.x - worldX;
      const dy = p.y - worldY;
      const d2 = dx * dx + dy * dy;
      if (d2 <= minD2) {
        minD2 = d2;
        closest = p;
      }
    }
    return closest;
  }

  function resetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setFocusBucket(null);
  }

  return (
    <div className="flex h-full min-h-0 w-full flex-col bg-[var(--surface)]">
      <div className="border-b border-[var(--border)] px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--text-dim)]">
              Obsidian Brain · Public footprint
            </p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <span className="font-mono text-2xl font-semibold tracking-tight text-[var(--text)]">
                {formatNumber(totalCount)}
              </span>
              <span className="text-sm text-[var(--text-dim)]">
                subdomains observed by {year ?? "—"}
              </span>
              {yearlyNew > 0 && (
                <span className="text-xs text-[var(--signal)]">
                  +{formatNumber(yearlyNew)} first seen this year
                </span>
              )}
            </div>
            {certs.omitted.count > 0 && (
              <p className="mt-1 text-xs text-[var(--text-dim)]">
                Showing {formatNumber(shownCount)} loaded names. {formatNumber(certs.omitted.count)} additional names are omitted from this response.
              </p>
            )}
            {isSparse && (
              <p className="mt-1 text-xs text-[var(--relic)]">
                Sparse public certificate records for {year ?? "this period"}; only directly observed entries are drawn.
              </p>
            )}
          </div>

          {!compact && (
            <div role="tablist" aria-label="Footprint display" className="inline-flex border-b border-[var(--border)]">
              <button
                type="button"
                role="tab"
                aria-selected={view === "graph"}
                onClick={() => onSetView("graph")}
                className={`px-3 py-2 text-sm whitespace-nowrap ${view === "graph" ? "border-b-2 border-[var(--signal)] text-[var(--text)]" : "text-[var(--text-dim)] hover:text-[var(--text)]"}`}
              >
                Obsidian Brain
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "table"}
                onClick={() => onSetView("table")}
                className={`px-3 py-2 text-sm whitespace-nowrap ${view === "table" ? "border-b-2 border-[var(--signal)] text-[var(--text)]" : "text-[var(--text-dim)] hover:text-[var(--text)]"}`}
              >
                Table
              </button>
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
                Issuers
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
        <div className="relative flex min-h-0 flex-1 flex-col bg-[#030305]">
          <div
            ref={wrapRef}
            className="relative min-h-[260px] flex-1 overflow-hidden select-none"
          >
            <canvas
              ref={canvasRef}
              aria-label={`Obsidian Brain footprint visualization for ${certs.domain.display}`}
              className="block h-full w-full cursor-grab active:cursor-grabbing"
              onPointerDown={(e) => {
                dragRef.current = {
                  active: true,
                  moved: false,
                  startX: e.clientX,
                  startY: e.clientY,
                  origX: pan.x,
                  origY: pan.y,
                };
              }}
              onPointerMove={(e) => {
                if (dragRef.current.active) {
                  const dx = e.clientX - dragRef.current.startX;
                  const dy = e.clientY - dragRef.current.startY;
                  if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
                    dragRef.current.moved = true;
                  }
                  setPan({ x: dragRef.current.origX + dx, y: dragRef.current.origY + dy });
                  return;
                }
                const hit = findHitNode(e.clientX, e.clientY);
                onHoverNode(hit?.node.id ?? null);
              }}
              onPointerUp={(e) => {
                const wasDrag = dragRef.current.moved;
                dragRef.current.active = false;
                if (!wasDrag) {
                  const hit = findHitNode(e.clientX, e.clientY);
                  if (hit) onSelectNode(hit.node.id);
                }
              }}
              onPointerLeave={() => {
                dragRef.current.active = false;
                onHoverNode(null);
              }}
              onWheel={(e) => {
                if (compact) return;
                e.preventDefault();
                const delta = e.deltaY < 0 ? 1.12 : 0.9;
                setZoom((z) => Math.max(0.55, Math.min(3.2, Number((z * delta).toFixed(2)))));
              }}
            />

            {/* Cluster focus & canvas controls */}
            {!compact && (
              <div className="absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-1.5">
                {focusBucket && (
                  <button
                    type="button"
                    onClick={() => setFocusBucket(null)}
                    className="rounded-md border border-[var(--signal)]/50 bg-[var(--surface)]/90 px-2.5 py-1.5 text-xs text-[var(--signal)]"
                  >
                    Show all clusters
                  </button>
                )}
                {!focusBucket &&
                  layout.hubs
                    .filter((h) => h.count > 0)
                    .map((h) => (
                      <button
                        key={h.key}
                        type="button"
                        onClick={() => setFocusBucket(h.key)}
                        className="hidden sm:inline-flex rounded-md border border-[var(--border)] bg-[var(--surface)]/85 px-2 py-1 text-[11px] text-[var(--text-dim)] hover:text-[var(--text)]"
                      >
                        Focus {h.title}
                      </button>
                    ))}
              </div>
            )}

            <div className="absolute bottom-3 right-3 z-10 flex items-center gap-1">
              <button
                type="button"
                aria-label="Zoom in Obsidian Brain"
                onClick={() => setZoom((z) => Math.min(3.2, Number((z * 1.2).toFixed(2))))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)]/90 text-[var(--text-dim)] hover:text-[var(--text)]"
              >
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Zoom out Obsidian Brain"
                onClick={() => setZoom((z) => Math.max(0.55, Number((z * 0.85).toFixed(2))))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)]/90 text-[var(--text-dim)] hover:text-[var(--text)]"
              >
                <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Reset Obsidian Brain view"
                onClick={resetView}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)]/90 text-[var(--text-dim)] hover:text-[var(--text)]"
              >
                {focusBucket ? (
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Hover preview card */}
            {hoveredItem && (
              <div
                role="status"
                className="pointer-events-none absolute left-3 top-3 z-10 max-w-xs rounded-md border border-[var(--border)] bg-[var(--surface)]/95 px-3 py-2 text-xs"
              >
                <p className="truncate font-mono font-medium text-[var(--text)]">
                  {hoveredItem.node.fqdn}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-dim)]">
                  {hoveredItem.node.first_seen_year} · {statusText(hoveredItem.node)} · {originText(hoveredItem.node)}
                </p>
              </div>
            )}
          </div>

          {/* Accessible quick-tap strip below brain for keyboard / mobile fallback */}
          {!compact && root && (
            <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs text-[var(--text-dim)]">
              <button
                type="button"
                onClick={() => onSelectNode(root.id)}
                className="truncate text-left font-mono text-[var(--text)] underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--signal)]"
              >
                Origin: {root.fqdn}
              </button>
              <button
                type="button"
                onClick={() => onSetView("table")}
                className="shrink-0 text-[var(--signal)] underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--signal)]"
              >
                Open full table ({formatNumber(nodesAtYear.length)})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
