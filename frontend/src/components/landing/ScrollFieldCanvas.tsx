"use client";

import { useEffect, useRef } from "react";

const TARGET_NAMES = ["origin", "drift", "clusters", "archive", "horizon", "hourglass"] as const;

const BEAT_SPANS = [
  { id: "trace", label: "First sight", start: 0.0, end: 0.18 },
  { id: "records", label: "Certificate drift", start: 0.18, end: 0.34 },
  { id: "how-it-works", label: "Obsidian clusters", start: 0.34, end: 0.54 },
  { id: "obsidian-brain", label: "Archive halo", start: 0.54, end: 0.72 },
  { id: "limits", label: "Redirect horizon", start: 0.72, end: 0.86 },
  { id: "closing", label: "Ember hourglass", start: 0.86, end: 1.0 },
];

function createRng(initialSeed: number) {
  let a = initialSeed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildFormationArrays(texSize: number, seed: number): Float32Array[] {
  const count = texSize * texSize;
  const rand = createRng(seed);
  const arrays = TARGET_NAMES.map(() => new Float32Array(count * 4));

  /* 12 spheres for Obsidian Brain cluster beat: 1 central root + 11 outer satellites */
  const cellCenters: [number, number, number, number][] = [[0.24, 0.02, 0, 0.38]];
  for (let c = 0; c < 11; c++) {
    const a = (c / 11) * Math.PI * 2 + 0.25;
    const rad = 1.25 + Math.sin(c * 2.1) * 0.24;
    cellCenters.push([
      0.24 + Math.cos(a) * rad * 1.05,
      Math.sin(a) * rad * 0.66,
      Math.sin(c * 1.7) * 0.5,
      0.16 + (c % 3) * 0.032,
    ]);
  }

  for (let i = 0; i < count; i++) {
    const idx = i * 4;
    const u1 = rand();
    const u2 = rand();
    const u3 = rand();
    const u4 = rand();
    const noiseVal = Math.sin(u1 * 12.9898 + u2 * 78.233) * 43758.5453;
    const delaySeed = Math.abs(noiseVal - Math.floor(noiseVal)) * 0.65;

    const isFarDust = u4 < 0.16;
    const isMidDust = u4 >= 0.16 && u4 < 0.36;

    /* 0: Origin — offset right/upper-center comet core + diagonal tail so left hero copy reads cleanly */
    if (isFarDust || isMidDust) {
      arrays[0][idx] = (u1 - 0.5) * 6.4;
      arrays[0][idx + 1] = (u2 - 0.5) * 4.0;
      arrays[0][idx + 2] = (u3 - 0.5) * 3.0 - 0.35;
    } else if (u1 < 0.2) {
      const rr = Math.pow(u2, 0.95) * 0.52;
      const th = u3 * Math.PI * 2;
      const ph = Math.acos(2 * rand() - 1);
      arrays[0][idx] = 0.58 + rr * Math.sin(ph) * Math.cos(th);
      arrays[0][idx + 1] = 0.32 + rr * Math.sin(ph) * Math.sin(th) * 0.85;
      arrays[0][idx + 2] = rr * Math.cos(ph);
    } else {
      const t = Math.pow(u2, 0.9);
      const archX = 0.58 - t * 1.95 - Math.sin(t * 2.5) * 0.18;
      const archY = 0.34 - Math.sin(t * 2.4) * 0.48 + (u3 - 0.5) * 0.22;
      const spread = 0.22 + t * 0.58;
      arrays[0][idx] = archX + (u3 - 0.5) * spread;
      arrays[0][idx + 1] = archY + (rand() - 0.5) * spread * 0.82;
      arrays[0][idx + 2] = (rand() - 0.5) * spread;
    }
    arrays[0][idx + 3] = delaySeed;

    /* 1: Certificate Drift — sweeping indigo/violet curve */
    if (isFarDust) {
      arrays[1][idx] = (u1 - 0.5) * 6.4;
      arrays[1][idx + 1] = (u2 - 0.5) * 4.0;
      arrays[1][idx + 2] = (u3 - 0.5) * 2.6;
    } else {
      const t = u1;
      const hookX = -1.25 + t * 2.65;
      const hookY = 0.65 * Math.cos(t * 3.1) - 0.14 * Math.sin(t * 5.0);
      const thick = 0.14 + Math.sin(t * Math.PI) * 0.26;
      arrays[1][idx] = hookX + (u2 - 0.5) * thick;
      arrays[1][idx + 1] = hookY + (u3 - 0.5) * thick;
      arrays[1][idx + 2] = Math.sin(t * 4.0) * 0.5 + (rand() - 0.5) * 0.28;
    }
    arrays[1][idx + 3] = delaySeed;

    /* 2: Obsidian Brain Clusters — 11 spheres orbiting central root */
    if (isFarDust) {
      arrays[2][idx] = (u1 - 0.5) * 6.2;
      arrays[2][idx + 1] = (u2 - 0.5) * 3.8;
      arrays[2][idx + 2] = (u3 - 0.5) * 2.4;
    } else {
      const cellIdx = i % cellCenters.length;
      const [cx, cy, cz, cr] = cellCenters[cellIdx];
      const rad = cr * (0.45 + Math.pow(u1, 0.45) * 0.65);
      const th = u2 * Math.PI * 2;
      const ph = Math.acos(2 * u3 - 1);
      arrays[2][idx] = cx + rad * Math.sin(ph) * Math.cos(th);
      arrays[2][idx + 1] = cy + rad * Math.sin(ph) * Math.sin(th);
      arrays[2][idx + 2] = cz + rad * Math.cos(ph);
    }
    arrays[2][idx + 3] = delaySeed;

    /* 3: Archive Halo — hollow tilted teal torus/ring */
    if (isFarDust) {
      arrays[3][idx] = (u1 - 0.5) * 6.8;
      arrays[3][idx + 1] = (u2 - 0.5) * 4.2;
      arrays[3][idx + 2] = (u3 - 0.5) * 2.8;
    } else {
      const ang = u1 * Math.PI * 2;
      const majorR = 1.02 + (u2 < 0.35 ? 0.02 : (u2 - 0.35) * 0.4);
      const minorR = u2 < 0.35 ? 0.045 : 0.16 + Math.pow(u3, 1.5) * 0.22;
      const tubeAng = rand() * Math.PI * 2;
      const lx = (majorR + Math.cos(tubeAng) * minorR) * Math.cos(ang);
      const ly = (majorR + Math.cos(tubeAng) * minorR) * Math.sin(ang);
      const lz = Math.sin(tubeAng) * minorR;
      arrays[3][idx] = lx * 0.96 + 0.18;
      arrays[3][idx + 1] = ly * 0.88 - lz * 0.32 + 0.06;
      arrays[3][idx + 2] = ly * 0.32 + lz * 0.88;
    }
    arrays[3][idx + 3] = delaySeed;

    /* 4: Redirect Horizon — loosened wide drifting filaments */
    const cAng = u1 * Math.PI * 2;
    const cRad = 1.48 + Math.pow(u2, 0.72) * 1.38;
    arrays[4][idx] = Math.cos(cAng) * cRad + (u3 - 0.5) * 0.65;
    arrays[4][idx + 1] = Math.sin(cAng) * cRad * 0.74 + (rand() - 0.5) * 0.55;
    arrays[4][idx + 2] = (u3 - 0.5) * 2.0;
    arrays[4][idx + 3] = delaySeed;

    /* 5: Ember Hourglass — dual vertical cones meeting at bright pinch waist */
    if (isFarDust) {
      arrays[5][idx] = (u1 - 0.5) * 6.4;
      arrays[5][idx + 1] = (u2 - 0.5) * 4.0;
      arrays[5][idx + 2] = (u3 - 0.5) * 2.4;
    } else {
      const sign = i % 2 === 0 ? 1 : -1;
      const v = Math.pow(u1, 0.82);
      const coneR = 0.045 + Math.pow(v, 1.35) * 1.42;
      const th = u2 * Math.PI * 2;
      const shellMix = u3 < 0.55 ? 0.88 + u3 * 0.2 : u3;
      arrays[5][idx] = Math.cos(th) * coneR * shellMix + 0.24;
      arrays[5][idx + 1] = sign * (0.018 + v * 1.18);
      arrays[5][idx + 2] = Math.sin(th) * coneR * shellMix * 0.65;
    }
    arrays[5][idx + 3] = delaySeed;
  }

  return arrays;
}

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function createProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

function perspectiveMatrix(fovRad: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / Math.max(0.01, aspect), 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function resolveScoreState(p: number) {
  let beatIndex = 0;
  for (let i = 0; i < BEAT_SPANS.length; i++) {
    const b = BEAT_SPANS[i];
    if (p >= b.start && (p < b.end || i === BEAT_SPANS.length - 1)) {
      beatIndex = i;
      break;
    }
  }
  const beat = BEAT_SPANS[beatIndex];
  const span = Math.max(0.01, beat.end - beat.start);
  const localT = Math.max(0, Math.min(1, (p - beat.start) / span));
  const nextIndex = Math.min(BEAT_SPANS.length - 1, beatIndex + 1);
  let pairA = beatIndex;
  let pairB = beatIndex;
  let morphT = 1.0;

  if (beatIndex > 0 && localT < 0.25) {
    pairA = beatIndex - 1;
    pairB = beatIndex;
    morphT = 0.55 + (localT / 0.25) * 0.45;
  } else if (beatIndex < BEAT_SPANS.length - 1 && localT > 0.75) {
    pairA = beatIndex;
    pairB = nextIndex;
    morphT = ((localT - 0.75) / 0.25) * 0.55;
  }

  const beatPosFloat = beatIndex + (pairB > beatIndex ? morphT : pairA < beatIndex ? -(1 - morphT) : 0);
  return { beatIndex, pairA, pairB, morphT, beatPosFloat };
}

export function ScrollFieldCanvas() {
  const glCanvasRef = useRef<HTMLCanvasElement>(null);
  const ribbonCanvasRef = useRef<HTMLCanvasElement>(null);
  const progressThumbRef = useRef<HTMLDivElement>(null);
  const railTrackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const glCanvas = glCanvasRef.current;
    const ribbonCanvas = ribbonCanvasRef.current;
    if (!glCanvas || !ribbonCanvas) return;

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const isPortrait = () => window.innerWidth < 768;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    /* Determine scaled particle texture size (~80k-140k desktop, /3 mobile) */
    const areaRatio = Math.min(1, (dpr * window.innerWidth * window.innerHeight) / (2 * 1280 * 720));
    let targetCount = Math.round(45000 + areaRatio * 95000);
    if (isPortrait()) targetCount = Math.round(targetCount / 3);
    targetCount = Math.max(12000, Math.min(144400, targetCount));
    const texSize = Math.ceil(Math.sqrt(targetCount));
    const particleCount = texSize * texSize;
    const formations = buildFormationArrays(texSize, 20261219);

    /* Try WebGL2 GPGPU float ping-pong path; gracefully fall back to Canvas2D if unavailable */
    const gl = glCanvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      powerPreference: "high-performance",
    });

    const canFloat = Boolean(gl && gl.getExtension("EXT_color_buffer_float"));
    const canHalf = Boolean(gl && gl.getExtension("EXT_color_buffer_half_float"));
    const maxVTex = gl ? Number(gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) || 0) : 0;
    const useWebGL2 = Boolean(gl && (canFloat || canHalf) && maxVTex > 0);

    let targetP = 0;
    let smoothP = 0;
    let ptrNdcX = 0;
    let ptrNdcY = 0;
    let ptrParallaxX = 0;
    let ptrParallaxY = 0;
    let ptrActive = 0;
    let introTime = reducedMotion ? 4.0 : 0;
    let introDone = reducedMotion;
    let visible = true;
    let rafId = 0;

    if (introDone) {
      ribbonCanvas.style.opacity = "0";
    }

    /* Intro flow-field ribbons canvas (2D screen blend overlay dissolving into beat 0) */
    const rCtx = ribbonCanvas.getContext("2d");
    const rRand = createRng(77123);
    const ribbons = Array.from({ length: isPortrait() ? 90 : 210 }, (_, i) => {
      const band = i % 3;
      return {
        x: band === 0 ? 0.15 + rRand() * 0.3 : band === 1 ? 0.55 + rRand() * 0.35 : rRand(),
        y: band === 0 ? rRand() * 0.55 : band === 1 ? 0.35 + rRand() * 0.55 : rRand(),
        speed: 0.62 + rRand() * 0.55,
        weight: 0.7 + rRand() * 0.9,
        seed: (rRand() - 0.5) * 0.35,
      };
    });

    function curlFlowAngle(nx: number, ny: number, t: number) {
      const freq = 1.65;
      const a = Math.sin(nx * freq + t * 0.42) * Math.cos(ny * freq - t * 0.28);
      const b = Math.cos(nx * freq * 1.15 - t * 0.35) * Math.sin(ny * freq * 1.1 + t * 0.38);
      return (a - b) * Math.PI * 1.05;
    }

    function resizeRibbonCanvas() {
      if (!ribbonCanvas || !rCtx) return;
      const curDpr = Math.min(window.devicePixelRatio || 1, 2);
      ribbonCanvas.width = Math.floor(window.innerWidth * curDpr);
      ribbonCanvas.height = Math.floor(window.innerHeight * curDpr);
      rCtx.setTransform(curDpr, 0, 0, curDpr, 0, 0);
      rCtx.fillStyle = "#030305";
      rCtx.fillRect(0, 0, window.innerWidth, window.innerHeight);
    }
    resizeRibbonCanvas();

    function stepRibbons(dt: number) {
      if (introDone || !rCtx || !ribbonCanvas) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      rCtx.globalCompositeOperation = "source-over";
      rCtx.fillStyle = "rgba(3, 3, 5, 0.065)";
      rCtx.fillRect(0, 0, w, h);

      let rr = 48;
      let gg = 185;
      let bb = 238;
      if (introTime >= 1.1 && introTime < 2.1) {
        const k = introTime - 1.1;
        rr = Math.round(48 + k * (155 - 48));
        gg = Math.round(185 + k * (107 - 185));
        bb = Math.round(238 + k * (217 - 238));
      } else if (introTime >= 2.1) {
        const k = Math.min(1, (introTime - 2.1) / 1.1);
        rr = Math.round(155 + k * (235 - 155));
        gg = Math.round(107 + k * (75 - 107));
        bb = Math.round(217 + k * (92 - 217));
      }

      const fadeOut = introTime > 2.65 ? Math.max(0, 1 - (introTime - 2.65) / 0.8) : 1;
      rCtx.globalCompositeOperation = "lighter";
      rCtx.lineCap = "round";

      for (let i = 0; i < ribbons.length; i++) {
        const rb = ribbons[i];
        const px = rb.x * w;
        const py = rb.y * h;
        const ang = curlFlowAngle(rb.x, rb.y, introTime * 0.8 + rb.seed);
        const step = (0.0065 + dt * 0.22) * rb.speed;
        rb.x += Math.cos(ang) * step;
        rb.y += Math.sin(ang) * step;
        if (rb.x < -0.05 || rb.x > 1.05 || rb.y < -0.05 || rb.y > 1.05) {
          rb.x = rRand();
          rb.y = rRand();
          continue;
        }
        rCtx.beginPath();
        rCtx.strokeStyle = `rgba(${rr}, ${gg}, ${bb}, ${(0.24 * fadeOut).toFixed(3)})`;
        rCtx.lineWidth = rb.weight;
        rCtx.moveTo(px, py);
        rCtx.lineTo(rb.x * w, rb.y * h);
        rCtx.stroke();
      }
      rCtx.globalCompositeOperation = "source-over";

      if (introTime >= 2.9) {
        ribbonCanvas.style.opacity = fadeOut.toFixed(3);
      }
      if (introTime >= 3.45) {
        introDone = true;
        ribbonCanvas.style.opacity = "0";
      }
    }

    function updateProgressThumb(p: number) {
      const thumb = progressThumbRef.current;
      const track = railTrackRef.current;
      if (!thumb || !track) return;
      const maxTravel = Math.max(24, track.clientHeight - thumb.clientHeight);
      thumb.style.transform = `translateY(${(p * maxTravel).toFixed(1)}px)`;
    }

    function readScrollProgress() {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      targetP = Math.max(0, Math.min(1, window.scrollY / maxScroll));
    }

    /* WebGL2 resources (cleaned up in return) */
    let cleanupWebGL: (() => void) | null = null;
    let renderWebGLStep: ((dt: number, elapsed: number) => void) | null = null;

    if (useWebGL2 && gl) {
      const simProg = createProgram(
        gl,
        `#version 300 es
        in vec2 aQuad;
        out vec2 vUv;
        void main() {
          vUv = aQuad * 0.5 + 0.5;
          gl_Position = vec4(aQuad, 0.0, 1.0);
        }`,
        `#version 300 es
        precision highp float;
        in vec2 vUv;
        uniform sampler2D uTexCurrent;
        uniform sampler2D uTargetA;
        uniform sampler2D uTargetB;
        uniform float uMorphT;
        uniform float uTime;
        uniform float uDt;
        uniform vec2 uPointer;
        uniform float uPointerActive;
        uniform float uBeatIndex;
        uniform float uReducedMotion;
        out vec4 fragColor;

        void main() {
          vec4 cur = texture(uTexCurrent, vUv);
          vec4 a = texture(uTargetA, vUv);
          vec4 b = texture(uTargetB, vUv);

          float d = a.w;
          float t = clamp(uMorphT, 0.0, 1.0);
          float blend = mix(smoothstep(d, d + 0.35, t), t, uReducedMotion);
          vec3 goal = mix(a.xyz, b.xyz, blend);

          float speedScale = mix(1.0, 0.25, uReducedMotion);
          float phase = d * 18.0 + uTime * 0.85 * speedScale;
          goal += vec3(sin(phase), cos(phase * 1.13), sin(phase * 0.77)) * 0.016;

          if (uBeatIndex > 4.6) {
            float waistWeight = clamp((uBeatIndex - 4.6) / 0.4, 0.0, 1.0);
            float flowOffset = fract(d * 3.0 + uTime * 0.22 * speedScale) - 0.5;
            goal.y += flowOffset * 0.08 * waistWeight * sign(goal.y + 0.0001);
          }

          vec3 pos = cur.xyz;
          float relax = 1.0 - exp(-uDt * 4.5);
          pos = mix(pos, goal, relax);

          if (uPointerActive > 0.01 && uReducedMotion < 0.5) {
            vec2 delta = pos.xy - uPointer;
            float dist = length(delta);
            float radius = 0.68;
            if (dist < radius && dist > 0.001) {
              float strength = 1.0 - dist / radius;
              strength = strength * strength * uPointerActive;
              vec2 perp = vec2(-delta.y, delta.x) / dist;
              vec2 push = delta / dist;
              pos.xy += (perp * 0.04 + push * 0.016) * strength;
              pos.z += strength * 0.04;
            }
          }

          float motionSpeed = clamp(length(goal - cur.xyz) * 3.5, 0.0, 1.0);
          fragColor = vec4(pos, motionSpeed);
        }`,
      );

      const drawProg = createProgram(
        gl,
        `#version 300 es
        in vec2 aSimUv;
        in float aLayer;
        uniform sampler2D uSimTex;
        uniform mat4 uProj;
        uniform vec3 uCamPos;
        uniform float uCamRoll;
        uniform float uDpr;
        uniform vec2 uParallax;
        uniform float uPortraitScale;
        out float vSpeed;
        out float vDist;
        out float vLayer;

        void main() {
          vec4 sim = texture(uSimTex, aSimUv);
          vec3 worldPos = sim.xyz;
          worldPos.xy *= uPortraitScale;

          float pGain = aLayer < 0.5 ? 0.04 : (aLayer < 1.5 ? 0.08 : 0.14);
          worldPos.xy += uParallax * pGain;

          vec3 rel = worldPos - uCamPos;
          float c = cos(uCamRoll);
          float s = sin(uCamRoll);
          vec3 viewPos = vec3(rel.x * c - rel.y * s, rel.x * s + rel.y * c, rel.z);

          gl_Position = uProj * vec4(viewPos, 1.0);
          float baseSize = aLayer < 0.5 ? 1.8 : (aLayer < 1.5 ? 2.3 : 2.75);
          gl_PointSize = clamp(baseSize * uDpr * (4.6 / max(1.2, -viewPos.z)), 1.2, 8.0);
          vSpeed = sim.w;
          vDist = length(sim.xy);
          vLayer = aLayer;
        }`,
        `#version 300 es
        precision highp float;
        in float vSpeed;
        in float vDist;
        in float vLayer;
        uniform float uBeatPos;
        uniform float uIntroAlpha;
        out vec4 fragColor;

        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float r = length(c);
          if (r > 0.5) discard;
          float soft = 1.0 - smoothstep(0.05, 0.5, r);

          vec3 cVoidCore = vec3(0.133, 0.827, 0.933);
          vec3 cDust = vec3(0.294, 0.498, 0.525);
          vec3 cIndigo = vec3(0.357, 0.357, 0.839);
          vec3 cViolet = vec3(0.608, 0.420, 0.851);
          vec3 cCell = vec3(0.435, 0.561, 0.710);
          vec3 cTeal = vec3(0.184, 0.659, 0.604);
          vec3 cEmber = vec3(0.950, 0.353, 0.145);
          vec3 cEmberCore = vec3(0.980, 0.702, 0.361);

          vec3 c0 = mix(cVoidCore, cDust, smoothstep(0.25, 1.35, vDist));
          vec3 c1 = mix(cIndigo, cViolet, clamp(vDist * 0.65, 0.0, 1.0));
          vec3 c2 = cCell;
          vec3 c3 = mix(cVoidCore, cTeal, smoothstep(0.75, 1.45, vDist));
          vec3 c4 = mix(cTeal, cDust * 0.45, smoothstep(1.1, 2.3, vDist));
          vec3 c5 = mix(cEmberCore, cEmber, smoothstep(0.15, 0.85, vDist));

          vec3 col = c0;
          if (uBeatPos < 1.0) col = mix(c0, c1, uBeatPos);
          else if (uBeatPos < 2.0) col = mix(c1, c2, uBeatPos - 1.0);
          else if (uBeatPos < 3.0) col = mix(c2, c3, uBeatPos - 2.0);
          else if (uBeatPos < 4.0) col = mix(c3, c4, uBeatPos - 3.0);
          else col = mix(c4, c5, clamp(uBeatPos - 4.0, 0.0, 1.0));

          float bright = 0.48 + vSpeed * 0.48 + (vLayer > 1.5 ? 0.1 : -0.14);
          float alpha = soft * (vLayer < 0.5 ? 0.19 : 0.32) * clamp(bright, 0.3, 1.05) * uIntroAlpha;
          fragColor = vec4(col * clamp(bright, 0.4, 1.05), alpha);
        }`,
      );

      if (simProg && drawProg) {
        const internalFormat = canFloat ? gl.RGBA32F : gl.RGBA16F;
        const texType = canFloat ? gl.FLOAT : gl.HALF_FLOAT;

        const targetTextures = formations.map((arr) => {
          const t = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, t);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          if (canFloat) {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, texSize, texSize, 0, gl.RGBA, gl.FLOAT, arr);
          } else {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, texSize, texSize, 0, gl.RGBA, gl.FLOAT, arr);
          }
          return t;
        });

        const simTexPair = [gl.createTexture(), gl.createTexture()];
        const simFboPair = [gl.createFramebuffer(), gl.createFramebuffer()];

        simTexPair.forEach((tex, idx) => {
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.texImage2D(
            gl.TEXTURE_2D,
            0,
            internalFormat,
            texSize,
            texSize,
            0,
            gl.RGBA,
            texType,
            canFloat ? formations[0] : null,
          );
          gl.bindFramebuffer(gl.FRAMEBUFFER, simFboPair[idx]);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
        });
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);

        /* Quad VAO for GPGPU FBO ping-pong */
        const quadVao = gl.createVertexArray();
        const quadBuf = gl.createBuffer();
        gl.bindVertexArray(quadVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const aQuad = gl.getAttribLocation(simProg, "aQuad");
        gl.enableVertexAttribArray(aQuad);
        gl.vertexAttribPointer(aQuad, 2, gl.FLOAT, false, 0, 0);

        /* Points VAO holding UV + depth layer */
        const ptVao = gl.createVertexArray();
        const uvBuf = gl.createBuffer();
        const layerBuf = gl.createBuffer();
        const uvs = new Float32Array(particleCount * 2);
        const layers = new Float32Array(particleCount);
        const lRand = createRng(9988);
        for (let i = 0; i < particleCount; i++) {
          uvs[i * 2] = ((i % texSize) + 0.5) / texSize;
          uvs[i * 2 + 1] = (Math.floor(i / texSize) + 0.5) / texSize;
          const lr = lRand();
          layers[i] = lr < 0.16 ? 0 : lr < 0.38 ? 1 : 2;
        }
        gl.bindVertexArray(ptVao);
        gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
        gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);
        const aSimUv = gl.getAttribLocation(drawProg, "aSimUv");
        if (aSimUv >= 0) {
          gl.enableVertexAttribArray(aSimUv);
          gl.vertexAttribPointer(aSimUv, 2, gl.FLOAT, false, 0, 0);
        }

        gl.bindBuffer(gl.ARRAY_BUFFER, layerBuf);
        gl.bufferData(gl.ARRAY_BUFFER, layers, gl.STATIC_DRAW);
        const aLayer = gl.getAttribLocation(drawProg, "aLayer");
        if (aLayer >= 0) {
          gl.enableVertexAttribArray(aLayer);
          gl.vertexAttribPointer(aLayer, 1, gl.FLOAT, false, 0, 0);
        }
        gl.bindVertexArray(null);

        /* Seed HalfFloat FBO via initial pass if needed */
        if (!canFloat) {
          gl.useProgram(simProg);
          gl.bindVertexArray(quadVao);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, targetTextures[0]);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, targetTextures[0]);
          gl.activeTexture(gl.TEXTURE2);
          gl.bindTexture(gl.TEXTURE_2D, targetTextures[0]);
          gl.uniform1i(gl.getUniformLocation(simProg, "uTexCurrent"), 0);
          gl.uniform1i(gl.getUniformLocation(simProg, "uTargetA"), 1);
          gl.uniform1i(gl.getUniformLocation(simProg, "uTargetB"), 2);
          gl.uniform1f(gl.getUniformLocation(simProg, "uMorphT"), 1);
          gl.uniform1f(gl.getUniformLocation(simProg, "uDt"), 10);
          simFboPair.forEach((fbo) => {
            gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
            gl.viewport(0, 0, texSize, texSize);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          });
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        }

        let ping = 0;

        renderWebGLStep = (dt: number, elapsed: number) => {
          const curDpr = Math.min(window.devicePixelRatio || 1, 2);
          const w = Math.floor(window.innerWidth * curDpr);
          const h = Math.floor(window.innerHeight * curDpr);
          if (glCanvas.width !== w || glCanvas.height !== h) {
            glCanvas.width = w;
            glCanvas.height = h;
          }

          const score = resolveScoreState(smoothP);
          let camZ = 4.7;
          let camX = 0;
          let roll = 0;
          if (smoothP < 0.18) {
            camZ = 4.85 - (smoothP / 0.18) * 0.65;
          } else if (smoothP < 0.34) {
            const k = (smoothP - 0.18) / 0.16;
            camZ = 4.2;
            roll = -0.05 + k * 0.11;
          } else if (smoothP < 0.54) {
            const k = (smoothP - 0.34) / 0.2;
            camZ = 4.2 - k * 1.1;
            roll = 0.06 * (1 - k);
          } else if (smoothP < 0.72) {
            const k = (smoothP - 0.54) / 0.18;
            camZ = 3.1 + k * 1.28;
          } else if (smoothP < 0.86) {
            const k = (smoothP - 0.72) / 0.14;
            camZ = 4.38;
            camX = k * 0.26;
          } else {
            const k = (smoothP - 0.86) / 0.14;
            camZ = 4.38 - k * 0.1 + (reducedMotion ? 0 : Math.sin(elapsed * 0.6) * 0.04);
            camX = 0.26 * (1 - Math.min(1, k * 2.2));
          }

          const aspect = window.innerWidth / Math.max(1, window.innerHeight);
          const halfH = Math.tan((44 * Math.PI) / 360) * camZ;
          const ptrWorldX = ptrNdcX * halfH * aspect + camX;
          const ptrWorldY = ptrNdcY * halfH;

          const writeIdx = 1 - ping;
          gl.disable(gl.BLEND);
          gl.useProgram(simProg);
          gl.bindFramebuffer(gl.FRAMEBUFFER, simFboPair[writeIdx]);
          gl.viewport(0, 0, texSize, texSize);

          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, simTexPair[ping]);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, targetTextures[score.pairA]);
          gl.activeTexture(gl.TEXTURE2);
          gl.bindTexture(gl.TEXTURE_2D, targetTextures[score.pairB]);

          gl.uniform1i(gl.getUniformLocation(simProg, "uTexCurrent"), 0);
          gl.uniform1i(gl.getUniformLocation(simProg, "uTargetA"), 1);
          gl.uniform1i(gl.getUniformLocation(simProg, "uTargetB"), 2);
          gl.uniform1f(gl.getUniformLocation(simProg, "uMorphT"), score.morphT);
          gl.uniform1f(gl.getUniformLocation(simProg, "uTime"), elapsed);
          gl.uniform1f(gl.getUniformLocation(simProg, "uDt"), dt);
          gl.uniform2f(gl.getUniformLocation(simProg, "uPointer"), ptrWorldX, ptrWorldY);
          gl.uniform1f(gl.getUniformLocation(simProg, "uPointerActive"), ptrActive);
          gl.uniform1f(gl.getUniformLocation(simProg, "uBeatIndex"), score.beatPosFloat);
          gl.uniform1f(gl.getUniformLocation(simProg, "uReducedMotion"), reducedMotion ? 1.0 : 0.0);

          gl.bindVertexArray(quadVao);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.viewport(0, 0, w, h);
          gl.clearColor(0.012, 0.012, 0.02, 1.0);
          gl.clear(gl.COLOR_BUFFER_BIT);

          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          gl.useProgram(drawProg);

          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, simTexPair[writeIdx]);
          gl.uniform1i(gl.getUniformLocation(drawProg, "uSimTex"), 0);
          gl.uniformMatrix4fv(
            gl.getUniformLocation(drawProg, "uProj"),
            false,
            perspectiveMatrix((44 * Math.PI) / 180, aspect, 0.1, 40),
          );
          gl.uniform3f(gl.getUniformLocation(drawProg, "uCamPos"), camX, 0, camZ);
          gl.uniform1f(gl.getUniformLocation(drawProg, "uCamRoll"), reducedMotion ? 0 : roll);
          gl.uniform1f(gl.getUniformLocation(drawProg, "uDpr"), curDpr);
          gl.uniform2f(gl.getUniformLocation(drawProg, "uParallax"), ptrParallaxX, ptrParallaxY);
          gl.uniform1f(gl.getUniformLocation(drawProg, "uPortraitScale"), isPortrait() ? 0.62 : 1.0);
          gl.uniform1f(gl.getUniformLocation(drawProg, "uBeatPos"), score.beatPosFloat);
          const introAlpha = reducedMotion ? 1.0 : Math.min(1, 0.35 + Math.max(0, introTime) / 2.4);
          gl.uniform1f(gl.getUniformLocation(drawProg, "uIntroAlpha"), introAlpha);

          gl.bindVertexArray(ptVao);
          gl.drawArrays(gl.POINTS, 0, particleCount);
          gl.bindVertexArray(null);

          ping = writeIdx;
        };

        cleanupWebGL = () => {
          targetTextures.forEach((t) => gl.deleteTexture(t));
          simTexPair.forEach((t) => gl.deleteTexture(t));
          simFboPair.forEach((f) => gl.deleteFramebuffer(f));
          gl.deleteBuffer(quadBuf);
          gl.deleteBuffer(uvBuf);
          gl.deleteBuffer(layerBuf);
          gl.deleteVertexArray(quadVao);
          gl.deleteVertexArray(ptVao);
          gl.deleteProgram(simProg);
          gl.deleteProgram(drawProg);
        };
      }
    }

    /* 2D Canvas CPU fallback if WebGL2/float FBO is missing */
    const fallbackCtx = !renderWebGLStep ? glCanvas.getContext("2d") : null;
    const FALLBACK_COLORS: [number, number, number][] = [
      [34, 211, 238],
      [155, 107, 217],
      [111, 143, 181],
      [47, 168, 154],
      [75, 127, 134],
      [255, 90, 31],
    ];
    const fallbackPoints = !renderWebGLStep ? Math.min(1200, particleCount) : 0;

    function renderFallback(elapsed: number) {
      if (!fallbackCtx || !glCanvas) return;
      const curDpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (glCanvas.width !== Math.floor(w * curDpr) || glCanvas.height !== Math.floor(h * curDpr)) {
        glCanvas.width = Math.floor(w * curDpr);
        glCanvas.height = Math.floor(h * curDpr);
        fallbackCtx.setTransform(curDpr, 0, 0, curDpr, 0, 0);
      }
      fallbackCtx.fillStyle = "#030305";
      fallbackCtx.fillRect(0, 0, w, h);

      const score = resolveScoreState(smoothP);
      const arrA = formations[score.pairA];
      const arrB = formations[score.pairB];
      const cA = FALLBACK_COLORS[score.pairA];
      const cB = FALLBACK_COLORS[score.pairB];
      const cr = Math.round(cA[0] + (cB[0] - cA[0]) * score.morphT);
      const cg = Math.round(cA[1] + (cB[1] - cA[1]) * score.morphT);
      const cb = Math.round(cA[2] + (cB[2] - cA[2]) * score.morphT);
      const scale = Math.min(w, h) * 0.32;

      fallbackCtx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, 0.42)`;
      for (let i = 0; i < fallbackPoints; i++) {
        const idx = i * 4;
        const d = arrA[idx + 3];
        const sm = reducedMotion ? score.morphT : Math.max(0, Math.min(1, (score.morphT - d) / 0.35));
        const blend = sm * sm * (3 - 2 * sm);
        const wx = arrA[idx] + (arrB[idx] - arrA[idx]) * blend;
        const wy = arrA[idx + 1] + (arrB[idx + 1] - arrA[idx + 1]) * blend;
        const drift = reducedMotion ? 0 : Math.sin(elapsed * 0.5 + d * 12) * 4;
        const sx = w * 0.5 + wx * scale + ptrParallaxX * 22 + drift;
        const sy = h * 0.5 - wy * scale + ptrParallaxY * 18;
        fallbackCtx.fillRect(sx, sy, 1.8, 1.8);
      }
    }

    let lastNow = performance.now();
    const startNow = lastNow;

    function tick(now: number) {
      if (!visible || document.hidden) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      const elapsed = (now - startNow) / 1000;

      if (!introDone) {
        introTime += dt;
        stepRibbons(dt);
      }

      if (reducedMotion) {
        smoothP = targetP;
      } else {
        smoothP += (targetP - smoothP) * 0.075;
        ptrParallaxX += (ptrNdcX - ptrParallaxX) * 0.08;
        ptrParallaxY += (ptrNdcY - ptrParallaxY) * 0.08;
        ptrActive *= 0.96;
      }

      updateProgressThumb(smoothP);

      if (renderWebGLStep) {
        renderWebGLStep(dt, elapsed);
      } else {
        renderFallback(elapsed);
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    }

    function ensureRunning() {
      if (reducedMotion) {
        smoothP = targetP;
        updateProgressThumb(smoothP);
        if (renderWebGLStep) renderWebGLStep(0.016, 0);
        else renderFallback(0);
        return;
      }
      if (!rafId && visible && !document.hidden) {
        lastNow = performance.now();
        rafId = requestAnimationFrame(tick);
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
    observer?.observe(glCanvas);

    function onScroll() {
      readScrollProgress();
      if (reducedMotion) ensureRunning();
    }

    function onPointerMove(e: PointerEvent) {
      if (reducedMotion) return;
      ptrNdcX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      ptrNdcY = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
      ptrActive = 1.0;
    }

    function onPointerLeave() {
      ptrActive = 0;
    }

    function onVisibilityChange() {
      if (!document.hidden) ensureRunning();
    }

    function onResize() {
      resizeRibbonCanvas();
      if (reducedMotion) ensureRunning();
    }

    readScrollProgress();
    ensureRunning();

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      cleanupWebGL?.();
    };
  }, []);

  return (
    <>
      <canvas
        ref={glCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 h-full w-full"
      />
      <canvas
        ref={ribbonCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] h-full w-full mix-blend-screen transition-opacity duration-700"
      />
      <div
        ref={railTrackRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-[14vh] right-2.5 z-20 hidden h-[72vh] w-[2px] bg-[#f2efe9]/10 md:block"
      >
        <div
          ref={progressThumbRef}
          className="h-7 w-[2px] bg-[#f2efe9]/75 will-change-transform"
        />
      </div>
    </>
  );
}
