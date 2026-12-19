"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, RotateCcw, Search, ZoomIn, ZoomOut } from "lucide-react";
import { BUCKET_COLORS, NON_ROOT_BUCKETS, TOKENS } from "@/lib/colors";
import { formatNumber } from "@/lib/format";
import { countAtYear, newInYear, visibleNodes } from "@/lib/year";
import { useResizeObserver } from "@/hooks/useResizeObserver";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import type { Bucket, CertNode, CertsResponse, NonRootBucket } from "@/lib/types";
import { NodeTable } from "./NodeTable";
import { GraphLegend } from "./GraphLegend";
import {
  OdometerNumber,
  ScanlineFrame,
  setDynamicCursorContext,
} from "@/components/ui/MotionPrimitives";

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
  depth: number;
  childCount: number;
  parentId: string | null;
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
  customer: { title: "Public-facing", angleDeg: -135 },
  infra: { title: "Infrastructure", angleDeg: -38 },
  internal: { title: "Internal & staging", angleDeg: 28 },
  ghost: { title: "Ghost / Legacy", angleDeg: 145 },
  other: { title: "Unclassified", angleDeg: 88 },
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
 * Hierarchic Obsidian Brain layout:
 * - Root (@) anchors center with double reticle.
 * - Depth 1 direct children sit along their category hub orbit.
 * - Depth 2+ descendants branch radially outward along their parent's azimuth so
 *   structural inheritance (root -> parent -> child) and proximity are immediately legible.
 * - Node radius scales by log2(cert_count + 1) + direct descendant count.
 */
function computeHierarchicObsidianLayout(
  nodes: CertNode[],
  root: CertNode | null,
  focusBucket: NonRootBucket | null,
  compact: boolean,
): { positioned: PositionedNode[]; hubs: ClusterHub[]; nodeById: Map<string, PositionedNode> } {
  const positioned: PositionedNode[] = [];
  const nodeById = new Map<string, PositionedNode>();
  const hubs: ClusterHub[] = [];

  const presentIds = new Set(nodes.map((n) => n.id));
  const childrenMap = new Map<string, CertNode[]>();
  for (const n of nodes) {
    if (n.bucket === "root") continue;
    const pid = n.parent && presentIds.has(n.parent) ? n.parent : root?.id ?? "__root__";
    const list = childrenMap.get(pid);
    if (list) list.push(n);
    else childrenMap.set(pid, [n]);
  }

  if (root) {
    const rootPos: PositionedNode = {
      node: root,
      x: 0,
      y: 0,
      radius: compact ? 11 : 15,
      angle: 0,
      depth: 0,
      childCount: (childrenMap.get(root.id) ?? []).length,
      parentId: null,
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

  const hubRadius = compact ? 62 : 76;
  const ring1Base = compact ? 116 : 154;
  const ringStep = compact ? 42 : 56;

  for (const meta of NON_ROOT_BUCKETS) {
    const cfg = CLUSTER_CONFIG[meta.key];
    const bucketNodes = byBucket.get(meta.key) ?? [];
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

    /* Separate top-level hosts inside bucket vs deeper descendants whose parent is also in nodes */
    const rootChildren: CertNode[] = [];
    const deeperNodes: CertNode[] = [];
    const bucketIds = new Set(bucketNodes.map((n) => n.id));
    for (const n of bucketNodes) {
      if (n.parent && n.parent !== root?.id && (bucketIds.has(n.parent) || presentIds.has(n.parent))) {
        deeperNodes.push(n);
      } else {
        rootChildren.push(n);
      }
    }

    rootChildren.sort((a, b) => b.cert_count - a.cert_count || a.fqdn.localeCompare(b.fqdn));
    const maxSpread = focusBucket ? Math.PI * 1.15 : 0.88;
    let index = 0;
    let ring = 0;

    while (index < rootChildren.length) {
      const ringRadius = ring1Base + ring * 34;
      const capacity = Math.max(4, Math.floor((ringRadius * maxSpread) / 28));
      const slice = rootChildren.slice(index, index + capacity);
      for (let i = 0; i < slice.length; i++) {
        const frac = slice.length === 1 ? 0 : i / (slice.length - 1) - 0.5;
        const theta = centerAngle + frac * maxSpread;
        const node = slice[i];
        const childCount = (childrenMap.get(node.id) ?? []).length;
        const radius = Math.min(
          13.5,
          Math.max(4.4, 3.8 + Math.log2(node.cert_count + 1) * 1.25 + Math.min(2.4, childCount * 0.45)),
        );
        const pNode: PositionedNode = {
          node,
          x: Math.cos(theta) * ringRadius,
          y: Math.sin(theta) * ringRadius,
          radius,
          angle: theta,
          depth: 1 + ring,
          childCount,
          parentId: root?.id ?? null,
          hubX,
          hubY,
        };
        positioned.push(pNode);
        nodeById.set(node.id, pNode);
      }
      index += slice.length;
      ring += 1;
    }

    /* Multi-pass placement for deeper descendants outward from their actual parent node */
    const unplaced = [...deeperNodes].sort(
      (a, b) => a.fqdn.split(".").length - b.fqdn.split(".").length || b.cert_count - a.cert_count,
    );
    const siblingOffsets = new Map<string, number>();

    for (const node of unplaced) {
      const parentPos = node.parent ? nodeById.get(node.parent) : null;
      const baseAngle = parentPos ? parentPos.angle : centerAngle;
      const baseDist = parentPos ? Math.hypot(parentPos.x, parentPos.y) : ring1Base;
      const siblingIdx = siblingOffsets.get(node.parent ?? meta.key) ?? 0;
      siblingOffsets.set(node.parent ?? meta.key, siblingIdx + 1);

      const totalSibs = (node.parent ? childrenMap.get(node.parent)?.length : 1) ?? 1;
      const fanSpan = Math.min(0.46, Math.max(0.14, totalSibs * 0.08));
      const frac = totalSibs <= 1 ? 0 : (siblingIdx / (totalSibs - 1)) - 0.5;
      const theta = baseAngle + frac * fanSpan;
      const outR = baseDist + ringStep + (siblingIdx % 2) * 14;
      const childCount = (childrenMap.get(node.id) ?? []).length;
      const radius = Math.min(
        11,
        Math.max(4.0, 3.6 + Math.log2(node.cert_count + 1) * 1.1 + Math.min(2, childCount * 0.35)),
      );
      const pNode: PositionedNode = {
        node,
        x: Math.cos(theta) * outR,
        y: Math.sin(theta) * outR,
        radius,
        angle: theta,
        depth: (parentPos?.depth ?? 1) + 1,
        childCount,
        parentId: parentPos?.node.id ?? root?.id ?? null,
        hubX,
        hubY,
      };
      positioned.push(pNode);
      nodeById.set(node.id, pNode);
    }
  }

  return { positioned, hubs, nodeById };
}

function createGraphiteGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (typeof document === "undefined") return null;
  const tile = document.createElement("canvas");
  tile.width = 96;
  tile.height = 96;
  const tctx = tile.getContext("2d");
  if (!tctx) return null;
  const img = tctx.createImageData(96, 96);
  let seed = 424242;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = seed & 255;
    if (v > 188) {
      img.data[i] = 220;
      img.data[i + 1] = 226;
      img.data[i + 2] = 236;
      img.data[i + 3] = 10;
    }
  }
  tctx.putImageData(img, 0, 0);
  return ctx.createPattern(tile, "repeat");
}

function createHatchPattern(ctx: CanvasRenderingContext2D, color: string): CanvasPattern | null {
  if (typeof document === "undefined") return null;
  const tile = document.createElement("canvas");
  tile.width = 6;
  tile.height = 6;
  const tctx = tile.getContext("2d");
  if (!tctx) return null;
  tctx.strokeStyle = color;
  tctx.lineWidth = 1;
  tctx.beginPath();
  tctx.moveTo(0, 6);
  tctx.lineTo(6, 0);
  tctx.stroke();
  return ctx.createPattern(tile, "repeat");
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
  const [hostQuery, setHostQuery] = useState("");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const animatedCamRef = useRef({ zoom: 1, x: 0, y: 0 });

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const nodesAtYear = useMemo(() => {
    const base = visibleNodes(certs.nodes, year, bucketFilter);
    const q = hostQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter((n) => n.bucket === "root" || n.fqdn.toLowerCase().includes(q));
  }, [certs.nodes, year, bucketFilter, hostQuery]);

  const root = certs.nodes.find((node) => node.bucket === "root") ?? null;

  const layout = useMemo(
    () => computeHierarchicObsidianLayout(nodesAtYear, root, focusBucket, compact),
    [nodesAtYear, root, focusBucket, compact],
  );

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

  const activeFocusId = hoverNodeId || selectedNodeId;
  const activeLineageIds = useMemo(() => {
    const set = new Set<string>();
    if (!activeFocusId) return set;
    let cur = layout.nodeById.get(activeFocusId);
    let safety = 0;
    while (cur && safety < 16) {
      set.add(cur.node.id);
      cur = cur.parentId ? layout.nodeById.get(cur.parentId) : undefined;
      safety++;
    }
    for (const p of layout.positioned) {
      if (p.parentId === activeFocusId) {
        set.add(p.node.id);
      }
    }
    return set;
  }, [activeFocusId, layout]);

  const hoveredItem = useMemo(
    () => (hoverNodeId ? layout.nodeById.get(hoverNodeId) ?? null : null),
    [hoverNodeId, layout.nodeById],
  );

  function focusCluster(hubKey: NonRootBucket) {
    if (focusBucket === hubKey) {
      setFocusBucket(null);
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const hub = layout.hubs.find((h) => h.key === hubKey);
    setFocusBucket(hubKey);
    if (hub) {
      setZoom(1.28);
      setPan({ x: -hub.x * 0.48, y: -hub.y * 0.48 });
    }
  }

  /* Main Obsidian Brain Canvas render loop (supports damped camera lerp + xmcp pulse signal along active lineage) */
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

    const grainPattern = createGraphiteGrainPattern(ctx);
    const stagingPattern = createHatchPattern(ctx, TOKENS.relic);

    let rafId = 0;
    const startNow = performance.now();

    function drawFrame(now: number) {
      if (!ctx || !canvas) return;
      const elapsed = (now - startNow) * 0.001;

      const cam = animatedCamRef.current;
      if (reducedMotion || dragRef.current.active) {
        cam.zoom = zoom;
        cam.x = pan.x;
        cam.y = pan.y;
      } else {
        cam.zoom += (zoom - cam.zoom) * 0.16;
        cam.x += (pan.x - cam.x) * 0.16;
        cam.y += (pan.y - cam.y) * 0.16;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      /* 1. Speckled graphite pattern backdrop */
      if (grainPattern) {
        ctx.fillStyle = grainPattern;
        ctx.fillRect(0, 0, width, height);
      }

      const cx = width * 0.5 + cam.x;
      const cy = height * 0.5 + cam.y;
      const baseFit = Math.min(width, height) / (compact ? 420 : 540);
      const scale = Math.max(0.45, Math.min(3.5, baseFit * cam.zoom));

      ctx.save();
      ctx.translate(cx, cy);

      /* 2. Radial halftone coordinate dots & semantic orbit rings */
      if (!compact) {
        const dotStep = 26;
        const maxDotR = Math.min(width, height) * 0.48;
        for (let gx = -12; gx <= 12; gx++) {
          for (let gy = -8; gy <= 8; gy++) {
            const dx = gx * dotStep;
            const dy = gy * dotStep;
            const dist = Math.hypot(dx, dy);
            if (dist > maxDotR) continue;
            const alpha = (1 - dist / maxDotR) * 0.16;
            ctx.fillStyle = `rgba(242, 239, 233, ${alpha.toFixed(3)})`;
            ctx.fillRect(dx, dy, 1, 1);
          }
        }
      }

      for (const [ringR, ringLabel] of [
        [76, "CATEGORIES"],
        [154, "DIRECT SUBDOMAINS"],
        [214, "DEEP BRANCHES"],
      ] as [number, string][]) {
        ctx.beginPath();
        ctx.arc(0, 0, ringR * scale, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(155, 165, 178, 0.09)";
        ctx.lineWidth = 1;
        ctx.stroke();
        if (!compact && cam.zoom >= 0.85) {
          ctx.font = '400 8.5px "JetBrains Mono", ui-monospace, monospace';
          ctx.fillStyle = "rgba(155, 165, 178, 0.34)";
          ctx.textAlign = "center";
          ctx.fillText(ringLabel, 0, -ringR * scale - 4);
        }
      }

      /* 3. Root -> Category Hubs links */
      for (const hub of layout.hubs) {
        if (hub.count === 0) continue;
        const dimmed = Boolean(activeFocusId) && !layout.positioned.some(
          (p) => p.node.bucket === hub.key && activeLineageIds.has(p.node.id),
        );
        ctx.beginPath();
        ctx.moveTo(0, 0);
        const ctrlX = hub.x * 0.45 - hub.y * 0.12;
        const ctrlY = hub.y * 0.45 + hub.x * 0.12;
        ctx.quadraticCurveTo(ctrlX * scale, ctrlY * scale, hub.x * scale, hub.y * scale);
        ctx.strokeStyle = focusBucket === hub.key ? `${hub.color}77` : "rgba(148, 163, 184, 0.2)";
        ctx.globalAlpha = dimmed ? 0.16 : 1;
        ctx.lineWidth = focusBucket === hub.key ? 1.6 : 1;
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      /* 4. Hierarchic Parent -> Child edges + xmcp animated packet signal on active lineage */
      for (const item of layout.positioned) {
        if (item.node.bucket === "root") continue;
        const parentItem =
          item.parentId && item.parentId !== root?.id ? layout.nodeById.get(item.parentId) : null;
        const sx = parentItem ? parentItem.x : item.hubX;
        const sy = parentItem ? parentItem.y : item.hubY;
        const inLineage =
          Boolean(activeFocusId) &&
          activeLineageIds.has(item.node.id) &&
          (!parentItem || activeLineageIds.has(parentItem.node.id));
        const dimmed = Boolean(activeFocusId) && !inLineage;
        const nodeColor = BUCKET_COLORS[item.node.bucket];

        const x0 = sx * scale;
        const y0 = sy * scale;
        const x1 = item.x * scale;
        const y1 = item.y * scale;
        const mx = (x0 + x1) * 0.5 - (y1 - y0) * 0.1;
        const my = (y0 + y1) * 0.5 + (x1 - x0) * 0.1;

        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(mx, my, x1, y1);
        ctx.strokeStyle = inLineage
          ? nodeColor
          : item.node.bucket === "ghost"
            ? "rgba(196, 181, 253, 0.2)"
            : "rgba(148, 163, 184, 0.17)";
        ctx.globalAlpha = dimmed ? 0.15 : inLineage ? 0.92 : 0.78;
        ctx.lineWidth = inLineage ? 1.6 : 0.8;
        ctx.stroke();

        /* Active branch animated pixel packet pulse */
        if (inLineage && !reducedMotion) {
          const pulseT = (elapsed * 0.75 + item.depth * 0.2) % 1;
          const u = 1 - pulseT;
          const px = u * u * x0 + 2 * u * pulseT * mx + pulseT * pulseT * x1;
          const py = u * u * y0 + 2 * u * pulseT * my + pulseT * pulseT * y1;
          ctx.fillStyle = "#f2efe9";
          ctx.globalAlpha = 0.95;
          ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
        }
        ctx.globalAlpha = 1;
      }

      /* 5. Category Hub Markers + Collision-Tracked Labels */
      const labelBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [];
      for (const hub of layout.hubs) {
        if (hub.count === 0) continue;
        const hx = hub.x * scale;
        const hy = hub.y * scale;
        ctx.beginPath();
        ctx.arc(hx, hy, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = "#090b0f";
        ctx.fill();
        ctx.strokeStyle = hub.color;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        if (!compact) {
          const text = `${hub.title} (${hub.count})`;
          ctx.font = '500 9.5px "JetBrains Mono", ui-monospace, monospace';
          const tw = ctx.measureText(text).width;
          const placeAbove = hub.y <= 0;
          const lx = hx + (hub.x >= 0 ? 8 : -8);
          const ly = hy + (placeAbove ? -9 : 14);
          const box =
            hub.x >= 0
              ? { x1: lx - 2, y1: ly - 10, x2: lx + tw + 2, y2: ly + 3 }
              : { x1: lx - tw - 2, y1: ly - 10, x2: lx + 2, y2: ly + 3 };
          labelBoxes.push(box);
          ctx.fillStyle = "rgba(155, 165, 178, 0.88)";
          ctx.textAlign = hub.x >= 0 ? "left" : "right";
          ctx.fillText(text, lx, ly);
        }
      }

      /* 6. Textured Semantic Nodes */
      for (const item of layout.positioned) {
        const { node, x, y, radius } = item;
        const px = x * scale;
        const py = y * scale;
        const isRoot = node.bucket === "root";
        const isGhost = node.bucket === "ghost";
        const isInfra = node.bucket === "infra";
        const isInternal = node.bucket === "internal";
        const isSelected = selectedNodeId === node.id;
        const isHovered = hoverNodeId === node.id;
        const isNewInYear = year !== null && node.first_seen_year === year && !isRoot;
        const inLineage = !activeFocusId || activeLineageIds.has(node.id);
        const color = BUCKET_COLORS[node.bucket];

        ctx.globalAlpha = inLineage ? 1 : 0.18;

        if (isGhost) {
          /* Pixel-dissolve stipple texture + dashed perimeter for non-resolving DNS hosts */
          ctx.save();
          ctx.setLineDash([2.5, 2.5]);
          ctx.beginPath();
          ctx.arc(px, py, radius + 3, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(196, 181, 253, 0.72)";
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = color;
          for (let q = 0; q < 4; q++) {
            const ang = (q / 4) * Math.PI * 2 + 0.4;
            const d = radius * 0.45;
            ctx.fillRect(px + Math.cos(ang) * d - 1, py + Math.sin(ang) * d - 1, 2, 2);
          }
        } else if (isInfra) {
          /* Wireframe hexagonal emblem for infra/API nodes */
          ctx.beginPath();
          for (let s = 0; s < 6; s++) {
            const a = (s / 6) * Math.PI * 2 - Math.PI / 6;
            const hx = px + Math.cos(a) * radius;
            const hy = py + Math.sin(a) * radius;
            if (s === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fillStyle = "#090b0f";
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.6;
          ctx.stroke();
          ctx.fillStyle = color;
          ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
        } else if (isInternal) {
          /* Halftone hatched node fill for internal/staging names */
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.fillStyle = stagingPattern || color;
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
          if (isRoot) {
            ctx.beginPath();
            ctx.arc(px, py, radius + 4.5, 0, Math.PI * 2);
            ctx.strokeStyle = TOKENS.signal;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }

        /* First-seen-in-selected-year cyan pixel corners */
        if (isNewInYear || isSelected || isHovered) {
          const b = radius + 6;
          const leg = 3.5;
          ctx.strokeStyle = isSelected || isHovered ? "#f2efe9" : TOKENS.signal;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(px - b, py - b + leg);
          ctx.lineTo(px - b, py - b);
          ctx.lineTo(px - b + leg, py - b);
          ctx.moveTo(px + b - leg, py - b);
          ctx.lineTo(px + b, py - b);
          ctx.lineTo(px + b, py - b + leg);
          ctx.moveTo(px - b, py + b - leg);
          ctx.lineTo(px - b, py + b);
          ctx.lineTo(px - b + leg, py + b);
          ctx.moveTo(px + b - leg, py + b);
          ctx.lineTo(px + b, py + b);
          ctx.lineTo(px + b, py + b - leg);
          ctx.stroke();
        }

        /* Zoom LOD collision-suppressed labels */
        const lodEligible =
          isRoot ||
          isSelected ||
          isHovered ||
          (activeFocusId && inLineage) ||
          (showLabels === "all" && !compact) ||
          (showLabels === "auto" &&
            !compact &&
            (cam.zoom >= 1.35 || item.childCount > 0 || node.cert_count >= 4 || layout.positioned.length <= 28));

        if (lodEligible) {
          const text = isRoot
            ? node.fqdn
            : showIssuers && node.issuers[0] && (isSelected || isHovered)
              ? `${node.label} (${node.issuers[0]})`
              : node.label;
          ctx.font = isRoot
            ? '600 11px "JetBrains Mono", ui-monospace, monospace'
            : '400 10px "JetBrains Mono", ui-monospace, monospace';
          const tw = ctx.measureText(text).width;
          const lx = px + radius + 7;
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
        ctx.globalAlpha = 1;
      }

      ctx.restore();

      const cameraSettling =
        !reducedMotion &&
        (Math.abs(zoom - cam.zoom) > 0.002 || Math.abs(pan.x - cam.x) > 0.25 || Math.abs(pan.y - cam.y) > 0.25);
      const needsPulse = !reducedMotion && Boolean(activeFocusId);

      if (cameraSettling || needsPulse) {
        rafId = requestAnimationFrame(drawFrame);
      } else {
        rafId = 0;
      }
    }

    rafId = requestAnimationFrame(drawFrame);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    layout,
    width,
    height,
    zoom,
    pan,
    year,
    selectedNodeId,
    hoverNodeId,
    activeFocusId,
    activeLineageIds,
    focusBucket,
    showLabels,
    showIssuers,
    compact,
    view,
    root?.id,
    reducedMotion,
  ]);

  function screenToWorld(clientX: number, clientY: number): { worldX: number; worldY: number; scale: number } | null {
    const canvas = canvasRef.current;
    if (!canvas || width <= 0 || height <= 0) return null;
    const rect = canvas.getBoundingClientRect();
    const cam = animatedCamRef.current;
    const cx = width * 0.5 + cam.x;
    const cy = height * 0.5 + cam.y;
    const baseFit = Math.min(width, height) / (compact ? 420 : 540);
    const scale = Math.max(0.45, Math.min(3.5, baseFit * cam.zoom));
    return {
      worldX: (clientX - rect.left - cx) / scale,
      worldY: (clientY - rect.top - cy) / scale,
      scale,
    };
  }

  function findHitNode(clientX: number, clientY: number): PositionedNode | null {
    const coords = screenToWorld(clientX, clientY);
    if (!coords) return null;
    const { worldX, worldY, scale } = coords;

    let closest: PositionedNode | null = null;
    let minD2 = (18 / scale) * (18 / scale);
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

  function findHitHub(clientX: number, clientY: number): ClusterHub | null {
    const coords = screenToWorld(clientX, clientY);
    if (!coords) return null;
    const { worldX, worldY, scale } = coords;
    const hitR2 = (18 / scale) * (18 / scale);
    for (const h of layout.hubs) {
      if (h.count === 0) continue;
      const dx = h.x - worldX;
      const dy = h.y - worldY;
      if (dx * dx + dy * dy <= hitR2) return h;
    }
    return null;
  }

  function resetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setFocusBucket(null);
    setHostQuery("");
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
              <span className="text-2xl font-semibold tracking-tight text-[var(--text)]">
                <OdometerNumber value={totalCount} />
              </span>
              <span className="text-sm text-[var(--text-dim)]">
                subdomains observed by {year ?? "—"}
              </span>
              {yearlyNew > 0 && (
                <span className="font-mono text-xs text-[var(--signal)]">
                  +{formatNumber(yearlyNew)} new in {year}
                </span>
              )}
            </div>
            {certs.omitted.count > 0 && (
              <p className="mt-1 text-xs text-[var(--text-dim)]">
                Showing {formatNumber(shownCount)} loaded names. {formatNumber(certs.omitted.count)}{" "}
                additional names omitted.
              </p>
            )}
            {isSparse && (
              <p className="mt-1 text-xs text-[var(--relic)]">
                Sparse public certificate records for {year ?? "this period"}; directly observed
                entries shown cleanly.
              </p>
            )}
          </div>

          {!compact && (
            <div
              role="tablist"
              aria-label="Footprint display"
              className="inline-flex border-b border-[var(--border)]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={view === "graph"}
                onClick={() => onSetView("graph")}
                className={`px-3 py-2 text-sm whitespace-nowrap ${
                  view === "graph"
                    ? "border-b-2 border-[var(--signal)] text-[var(--text)]"
                    : "text-[var(--text-dim)] hover:text-[var(--text)]"
                }`}
              >
                Obsidian Brain
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "table"}
                onClick={() => onSetView("table")}
                className={`px-3 py-2 text-sm whitespace-nowrap ${
                  view === "table"
                    ? "border-b-2 border-[var(--signal)] text-[var(--text)]"
                    : "text-[var(--text-dim)] hover:text-[var(--text)]"
                }`}
              >
                Table
              </button>
            </div>
          )}
        </div>

        {view === "graph" && !compact && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
            <GraphLegend
              nodes={certs.nodes}
              year={year}
              bucketFilter={bucketFilter}
              onToggleBucket={(bucket) => {
                onToggleBucket(bucket);
                if (bucket !== "root" && bucketFilter[bucket]) {
                  if (focusBucket === bucket) setFocusBucket(null);
                }
              }}
            />

            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-dim)]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-[var(--text-dim)]" />
                <input
                  type="text"
                  value={hostQuery}
                  onChange={(e) => setHostQuery(e.target.value)}
                  placeholder="Filter hosts…"
                  aria-label="Filter subdomains in Obsidian Brain"
                  className="h-7.5 w-36 rounded-md border border-[var(--border)] bg-[var(--bg)] pl-7 pr-2 font-mono text-[11px] text-[var(--text)] placeholder:text-[var(--text-dim)]/60 focus:border-[var(--signal)] focus:outline-none"
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={showIssuers}
                  onChange={(event) => onSetShowIssuers(event.target.checked)}
                  className="accent-[var(--signal)]"
                />
                Issuers
              </label>

              <select
                aria-label="Node label visibility"
                value={showLabels}
                onChange={(event) =>
                  onSetShowLabels(event.target.value as "auto" | "all" | "none")
                }
                className="h-7.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--text)]"
              >
                <option value="auto">Labels: Auto</option>
                <option value="all">Labels: All</option>
                <option value="none">Labels: Minimal</option>
              </select>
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
          <ScanlineFrame
            tone="cyan"
            active={Boolean(hoverNodeId || selectedNodeId)}
            height={7}
            className="relative z-10"
          />

          <div
            ref={wrapRef}
            className="relative min-h-[280px] flex-1 overflow-hidden select-none"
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
                if (hit) {
                  setDynamicCursorContext(`INSPECT ${hit.node.label}`);
                } else {
                  const hub = findHitHub(e.clientX, e.clientY);
                  setDynamicCursorContext(hub ? `FOCUS ${hub.title}` : "DRAG / SCROLL ZOOM");
                }
              }}
              onPointerUp={(e) => {
                const wasDrag = dragRef.current.moved;
                dragRef.current.active = false;
                if (!wasDrag) {
                  const hit = findHitNode(e.clientX, e.clientY);
                  if (hit) {
                    onSelectNode(hit.node.id);
                    return;
                  }
                  const hub = findHitHub(e.clientX, e.clientY);
                  if (hub) {
                    focusCluster(hub.key);
                  }
                }
              }}
              onPointerLeave={() => {
                dragRef.current.active = false;
                onHoverNode(null);
                setDynamicCursorContext(null);
              }}
              onWheel={(e) => {
                if (compact) return;
                e.preventDefault();
                const delta = e.deltaY < 0 ? 1.12 : 0.9;
                setZoom((z) => Math.max(0.55, Math.min(3.2, Number((z * delta).toFixed(2)))));
              }}
            />

            {/* Compact reset action only when focused on a single cluster */}
            {!compact && focusBucket && (
              <div className="absolute bottom-3 left-3 z-10 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => resetView()}
                  className="rounded-md border border-[var(--signal)]/50 bg-[var(--surface)]/92 px-2.5 py-1 font-mono text-[11px] text-[var(--signal)]"
                >
                  Show all sectors
                </button>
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

            {hoveredItem && (
              <div
                role="status"
                className="pointer-events-none absolute left-3 top-3 z-10 max-w-xs rounded-md border border-[var(--border)] bg-[var(--surface)]/95 px-3 py-2 text-xs backdrop-blur-sm"
              >
                <p className="truncate font-mono font-medium text-[var(--text)]">
                  {hoveredItem.node.fqdn}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-dim)]">
                  {hoveredItem.node.first_seen_year} · {hoveredItem.node.cert_count} certs ·{" "}
                  {statusText(hoveredItem.node)}
                </p>
                <p className="mt-0.5 font-mono text-[10px] text-[var(--signal)]">
                  {hoveredItem.parentId ? `via ${hoveredItem.parentId}` : originText(hoveredItem.node)}
                </p>
              </div>
            )}
          </div>

          <ScanlineFrame
            tone="neutral"
            active={false}
            height={6}
            className="relative z-10"
          />

          {!compact && root && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs text-[var(--text-dim)]">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectNode(root.id)}
                  className="truncate text-left font-mono text-[var(--text)] underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--signal)]"
                >
                  Origin: {root.fqdn}
                </button>
                <span className="hidden md:inline text-[11px] text-[var(--text-dim)]">
                  Size = cert volume · Orbit = parent depth · Click any node to trace lineage
                </span>
              </div>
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
