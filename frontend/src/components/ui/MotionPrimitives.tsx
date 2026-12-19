"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";

/* ============================================================================
   ThinkingOrb — epov.online Fibonacci-stippled sphere + xmcp pixel orbital ticks
   ============================================================================ */

interface ThinkingOrbProps {
  size?: number;
  label?: string;
  sublabel?: string;
  tone?: "cyan" | "amber" | "neutral";
  compact?: boolean;
}

export function ThinkingOrb({
  size = 112,
  label,
  sublabel,
  tone = "cyan",
  compact = false,
}: ThinkingOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(size * dpr);
    canvas.height = Math.floor(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pointCount = compact ? 76 : 168;
    const pts: { x: number; y: number; z: number }[] = [];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < pointCount; i++) {
      const y = 1 - (i / (pointCount - 1)) * 2;
      const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = goldenAngle * i;
      pts.push({
        x: Math.cos(theta) * radiusAtY,
        y,
        z: Math.sin(theta) * radiusAtY,
      });
    }

    const rgb =
      tone === "amber"
        ? [214, 178, 122]
        : tone === "neutral"
          ? [226, 232, 240]
          : [34, 211, 238];

    let rafId = 0;
    const t0 = performance.now();

    function draw(now: number) {
      if (!ctx) return;
      const elapsed = reducedMotion ? 0.8 : (now - t0) * 0.001;
      ctx.clearRect(0, 0, size, size);

      const cx = size * 0.5;
      const cy = size * 0.5;
      const sphereR = size * 0.34;
      const rotY = elapsed * 0.85;
      const rotX = Math.sin(elapsed * 0.5) * 0.32;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      /* Outer ASCII/pixel orbital ring */
      const outerR = size * 0.45;
      const tickCount = compact ? 16 : 28;
      for (let i = 0; i < tickCount; i++) {
        const a = (i / tickCount) * Math.PI * 2 + (reducedMotion ? 0 : -elapsed * 0.35);
        const pulse = (Math.sin(elapsed * 3.2 + i * 0.6) + 1) * 0.5;
        const px = cx + Math.cos(a) * outerR;
        const py = cy + Math.sin(a) * outerR;
        ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(0.12 + pulse * 0.32).toFixed(2)})`;
        ctx.fillRect(Math.round(px), Math.round(py), 1.5, 1.5);
      }

      /* Fibonacci stipple sphere */
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const x1 = p.x * cosY - p.z * sinY;
        const z1 = p.x * sinY + p.z * cosY;
        const y2 = p.y * cosX - z1 * sinX;
        const z2 = p.y * sinX + z1 * cosX;

        const depth = (z2 + 1) * 0.5;
        const sx = cx + x1 * sphereR;
        const sy = cy + y2 * sphereR;
        const dotSize = compact ? 1.3 : 1.55;
        const alpha = 0.14 + depth * 0.78;
        ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(2)})`;
        ctx.fillRect(Math.round(sx), Math.round(sy), dotSize, dotSize);
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    }

    draw(performance.now());
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [size, tone, compact, reducedMotion]);

  return (
    <div className="inline-flex flex-col items-center gap-2 select-none">
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{ width: size, height: size }}
        className="block"
      />
      {(label || sublabel) && (
        <div className="text-center">
          {label && (
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--text)]">
              {label}
            </p>
          )}
          {sublabel && (
            <p className="mt-1 font-mono text-[11px] text-[var(--text-dim)]">{sublabel}</p>
          )}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   ScanlineFrame — xmcp.dev horizontal stippled/pixel scanline streak border
   ============================================================================ */

interface ScanlineFrameProps {
  tone?: "cyan" | "amber" | "violet" | "neutral";
  active?: boolean;
  height?: number;
  className?: string;
}

export function ScanlineFrame({
  tone = "neutral",
  active = true,
  height = 10,
  className = "",
}: ScanlineFrameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext("2d");
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    let rafId = 0;
    const t0 = performance.now();
    const rgb =
      tone === "cyan"
        ? [34, 211, 238]
        : tone === "amber"
          ? [214, 178, 122]
          : tone === "violet"
            ? [196, 181, 253]
            : [148, 163, 184];

    function render(now: number) {
      if (!canvas || !ctx) return;
      const w = canvas.clientWidth || 320;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, height);

      const t = reducedMotion || !active ? 0.5 : (now - t0) * 0.001;
      const cols = Math.floor(w / 4);
      const rows = Math.max(2, Math.floor(height / 3));

      for (let r = 0; r < rows; r++) {
        const y = r * 3 + 1;
        const rowShift = (r % 2 === 0 ? 1 : -1) * t * (16 + r * 6);
        for (let c = 0; c < cols; c++) {
          const x = c * 4;
          const edgeFade = Math.sin((c / Math.max(1, cols - 1)) * Math.PI);
          const wave = Math.sin((x + rowShift) * 0.032 + r * 1.9) * Math.cos((x - rowShift) * 0.017);
          const density = wave * 0.5 + 0.5;
          if (density < 0.42) continue;
          const alpha = (density - 0.42) * 0.72 * (0.35 + edgeFade * 0.65);
          ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(2)})`;
          ctx.fillRect(x, y, 2, 1);
        }
      }

      if (!reducedMotion && active) {
        rafId = requestAnimationFrame(render);
      }
    }

    render(performance.now());
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => render(performance.now()))
        : null;
    ro?.observe(canvas);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [tone, active, height, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ height }}
      className={`block w-full pointer-events-none ${className}`}
    />
  );
}

/* ============================================================================
   OdometerNumber — avix.framer-style vertical digit roll with tabular numerals
   ============================================================================ */

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

export function OdometerNumber({
  value,
  className = "",
}: {
  value: number | string;
  className?: string;
}) {
  const reducedMotion = useReducedMotion();
  const formatted = useMemo(() => {
    if (typeof value === "number" && Number.isFinite(value)) {
      return new Intl.NumberFormat("en-US").format(value);
    }
    return String(value);
  }, [value]);

  if (reducedMotion) {
    return <span className={`font-mono tabular-nums ${className}`}>{formatted}</span>;
  }

  return (
    <span
      className={`inline-flex items-baseline font-mono tabular-nums leading-none ${className}`}
      aria-label={formatted}
    >
      {formatted.split("").map((ch, idx) => {
        if (ch < "0" || ch > "9") {
          return (
            <span key={`sep-${idx}`} aria-hidden="true" className="inline-block">
              {ch}
            </span>
          );
        }
        const digit = Number(ch);
        return (
          <span
            key={`col-${idx}`}
            aria-hidden="true"
            className="relative inline-block h-[1em] overflow-hidden align-baseline"
          >
            <span
              className="flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateY(-${digit * 10}%)` }}
            >
              {DIGITS.map((d) => (
                <span key={d} className="block h-[1em] leading-none">
                  {d}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/* ============================================================================
   ContextCursor — "Cursor With Context" floating indicator on fine pointers
   ============================================================================ */

const CURSOR_EVENT = "gt:cursor-context";

export function setDynamicCursorContext(label: string | null) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<string | null>(CURSOR_EVENT, { detail: label }));
}

export function ContextCursor() {
  const reducedMotion = useReducedMotion();
  const badgeRef = useRef<HTMLDivElement>(null);
  const [label, setLabel] = useState<string | null>(null);
  const dynamicRef = useRef<string | null>(null);
  const posRef = useRef({ x: -120, y: -120, tx: -120, ty: -120 });

  useEffect(() => {
    if (reducedMotion || typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const isCoarse = window.matchMedia("(pointer: coarse)").matches;
    if (isCoarse) return;

    let rafId = 0;

    function syncLabel(next: string | null) {
      setLabel((prev) => (prev === next ? prev : next));
    }

    function onPointerMove(e: PointerEvent) {
      posRef.current.tx = e.clientX;
      posRef.current.ty = e.clientY;
      if (dynamicRef.current) {
        syncLabel(dynamicRef.current);
        return;
      }
      const target = e.target as Element | null;
      const el = target?.closest?.("[data-cursor-context]");
      const ctxLabel = el?.getAttribute("data-cursor-context") ?? null;
      syncLabel(ctxLabel);
    }

    function onPointerLeave() {
      dynamicRef.current = null;
      syncLabel(null);
    }

    function onCustomContext(e: Event) {
      const detail = (e as CustomEvent<string | null>).detail;
      dynamicRef.current = detail;
      syncLabel(detail);
    }

    function loop() {
      const p = posRef.current;
      p.x += (p.tx - p.x) * 0.24;
      p.y += (p.ty - p.y) * 0.24;
      if (badgeRef.current) {
        badgeRef.current.style.transform = `translate3d(${Math.round(p.x + 14)}px, ${Math.round(p.y + 14)}px, 0)`;
      }
      rafId = requestAnimationFrame(loop);
    }

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);
    window.addEventListener(CURSOR_EVENT, onCustomContext);
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onPointerLeave);
      window.removeEventListener(CURSOR_EVENT, onCustomContext);
    };
  }, [reducedMotion]);

  if (reducedMotion || !label) return null;

  return (
    <div
      ref={badgeRef}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[70] hidden select-none items-center gap-1.5 rounded-[4px] border border-[var(--border)] bg-[var(--surface)]/95 px-2 py-1 font-mono text-[10px] tracking-[0.1em] uppercase text-[var(--text)] shadow-lg backdrop-blur-sm md:inline-flex"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-[var(--signal)]" />
      <span>{label}</span>
    </div>
  );
}
