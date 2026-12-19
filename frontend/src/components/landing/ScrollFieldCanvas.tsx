"use client";

import { useEffect, useRef } from "react";

const PARTICLE_COUNT = 640;

interface Particle {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  x3: number;
  y3: number;
  x4: number;
  y4: number;
  size: number;
  seed: number;
}

function createRng(initialSeed: number) {
  let s = initialSeed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

const KEYFRAMES = [0.0, 0.22, 0.45, 0.68, 0.88, 1.0];
const STATE_INDEX = [0, 1, 2, 3, 4, 0];
const PALETTE: [number, number, number][] = [
  [225, 45, 75],   // 0: Crimson origin
  [196, 181, 253], // 1: Violet historical transition
  [186, 230, 253], // 2: Blue-white infrastructure clusters
  [34, 211, 238],  // 3: Cyan network stream
  [45, 212, 191],  // 4: Teal recovered continuity
];

export function ScrollFieldCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const rand = createRng(90210);
    const clusterCenters = Array.from({ length: 7 }, () => ({
      cx: (rand() - 0.5) * 0.72,
      cy: (rand() - 0.5) * 0.58,
    }));

    const particles: Particle[] = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const t = rand();
      const angle = rand() * Math.PI * 2;
      // 0: Crimson origin torus/ring offset cleanly around right/center focal field
      const radius0 = 0.16 + Math.pow(t, 0.85) * 0.24;
      const x0 = 0.14 + Math.cos(angle) * radius0;
      const y0 = Math.sin(angle) * radius0 * 0.85;

      // 1: Violet historical wave
      const wx = (rand() - 0.5) * 1.15;
      const wy = Math.sin(wx * 4.5 + rand() * 0.7) * 0.22 + (rand() - 0.5) * 0.18;

      // 2: Blue-white Obsidian Brain clusters
      const cluster = clusterCenters[i % clusterCenters.length];
      const ca = rand() * Math.PI * 2;
      const cr = Math.pow(rand(), 0.5) * 0.11;
      const x2 = cluster.cx + Math.cos(ca) * cr;
      const y2 = cluster.cy + Math.sin(ca) * cr;

      // 3: Cyan diagonal sweep
      const d = (rand() - 0.5) * 1.25;
      const spread = (rand() - 0.5) * 0.22;
      const x3 = d * 0.85 - spread * 0.4;
      const y3 = -d * 0.38 + spread * 0.8 + Math.sin(d * 5) * 0.08;

      // 4: Teal coherent core
      const coreR = Math.pow(rand(), 0.65) * 0.28;
      const coreA = rand() * Math.PI * 2 + coreR * 4;
      const x4 = Math.cos(coreA) * coreR;
      const y4 = Math.sin(coreA) * coreR * 0.78;

      particles.push({
        x0,
        y0,
        x1: wx,
        y1: wy,
        x2,
        y2,
        x3,
        y3,
        x4,
        y4,
        size: 0.9 + rand() * 1.5,
        seed: rand() * Math.PI * 2,
      });
    }

    let width = 0;
    let height = 0;
    let dpr = 1;
    let targetProgress = 0;
    let smoothProgress = 0;
    let pointerX = 0;
    let pointerY = 0;
    let smoothPtrX = 0;
    let smoothPtrY = 0;
    let visible = true;
    let rafId = 0;

    function resize() {
      if (!canvas) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function updateProgress() {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      targetProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    }

    function sampleState(p: number) {
      let seg = 0;
      for (let i = 0; i < KEYFRAMES.length - 1; i++) {
        if (p >= KEYFRAMES[i]) seg = i;
      }
      const next = Math.min(KEYFRAMES.length - 1, seg + 1);
      const span = Math.max(0.0001, KEYFRAMES[next] - KEYFRAMES[seg]);
      const local = Math.min(1, Math.max(0, (p - KEYFRAMES[seg]) / span));
      const eased = local * local * (3 - 2 * local);
      return { from: STATE_INDEX[seg], to: STATE_INDEX[next], t: eased };
    }

    function getCoord(p: Particle, idx: number): [number, number] {
      if (idx === 0) return [p.x0, p.y0];
      if (idx === 1) return [p.x1, p.y1];
      if (idx === 2) return [p.x2, p.y2];
      if (idx === 3) return [p.x3, p.y3];
      return [p.x4, p.y4];
    }

    function renderFrame(timeSec: number) {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      const { from, to, t } = sampleState(smoothProgress);
      const cA = PALETTE[from];
      const cB = PALETTE[to];
      const r = Math.round(lerp(cA[0], cB[0], t));
      const g = Math.round(lerp(cA[1], cB[1], t));
      const b = Math.round(lerp(cA[2], cB[2], t));

      const scale = Math.min(width, height);
      const cx = width * 0.5 + smoothPtrX * 18;
      const cy = height * 0.5 + smoothPtrY * 14;

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.42)`;
      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        const [ax, ay] = getCoord(pt, from);
        const [bx, by] = getCoord(pt, to);
        const nx = lerp(ax, bx, t);
        const ny = lerp(ay, by, t);
        const driftX = reducedMotion ? 0 : Math.sin(timeSec * 0.45 + pt.seed) * 0.008;
        const driftY = reducedMotion ? 0 : Math.cos(timeSec * 0.4 + pt.seed * 1.3) * 0.008;
        const px = cx + (nx + driftX) * scale;
        const py = cy + (ny + driftY) * scale;
        ctx.fillRect(px, py, pt.size, pt.size);
      }
    }

    const start = performance.now();
    function loop(now: number) {
      if (!visible || document.hidden) {
        rafId = 0;
        return;
      }
      smoothProgress += (targetProgress - smoothProgress) * 0.08;
      smoothPtrX += (pointerX - smoothPtrX) * 0.06;
      smoothPtrY += (pointerY - smoothPtrY) * 0.06;
      renderFrame((now - start) * 0.001);
      rafId = requestAnimationFrame(loop);
    }

    function ensureRunning() {
      if (reducedMotion) {
        smoothProgress = targetProgress;
        renderFrame(0);
        return;
      }
      if (!rafId && visible && !document.hidden) {
        rafId = requestAnimationFrame(loop);
      }
    }

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              visible = entries[0]?.isIntersecting ?? true;
              if (visible) ensureRunning();
            },
            { threshold: 0.01 },
          )
        : null;
    observer?.observe(canvas);

    function onVisibilityChange() {
      if (!document.hidden) ensureRunning();
    }

    function onScroll() {
      updateProgress();
      if (reducedMotion) {
        smoothProgress = targetProgress;
        renderFrame(0);
      }
    }

    function onMouseMove(e: MouseEvent) {
      pointerX = e.clientX / Math.max(1, width) - 0.5;
      pointerY = e.clientY / Math.max(1, height) - 0.5;
    }

    resize();
    updateProgress();
    ensureRunning();

    window.addEventListener("resize", resize);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full opacity-75"
    />
  );
}
