# GhostTrail — Design System & Figma MCP Integration Rules

> **Core Aesthetic Principle:** *The past is warm (`#D6B27A` Relic). The present is cool (`#22D3EE` Signal). The vanished leaves a ghost (`#C4B5FD`).*

This document governs how Figma designs, variables, and components map into the GhostTrail codebase via the Figma MCP server (`figma_figma`), aligning with `AGENTS.md`, `GhostTrail_PRD_v2.md`, and `/design-system`.

---

## 1. Token Definitions

### Source of Truth
1. **CSS Custom Properties & Tailwind `@theme`:** `frontend/src/app/globals.css`
2. **Canvas / SVG / Edge OG Mirror:** `frontend/src/lib/colors.ts` (must stay 1:1 with `globals.css` for HTML5 Canvas, inline SVG share cards, Recharts, and Edge `ImageResponse`)

### Token Structure (`frontend/src/app/globals.css`)
```css
:root {
  color-scheme: dark;

  /* Core Neutrals */
  --bg: #07080C;
  --surface: #0E1117;
  --surface-2: #151A23;
  --border: #232A36;
  --text: #E6E9EF;
  --text-dim: #9AA4B5;

  /* Primary Brand Signals */
  --signal: #22D3EE;   /* Present, live, interactive, primary actions, playhead, root glow */
  --relic: #D6B27A;    /* Past, archived, Wayback, snapshot dates, earlier timeline */

  /* Feedback */
  --danger: #F87171;
  --warn: #FBBF24;

  /* Graph Category Buckets */
  --bucket-root: #FFFFFF;
  --bucket-customer: #4ADE80;
  --bucket-internal: #FB923C;
  --bucket-infra: #60A5FA;
  --bucket-ghost: #C4B5FD;    /* Reserved EXCLUSIVELY for Ghost / Legacy nodes */
  --bucket-other: #94A3B8;

  /* Graph Links & Floating Glass */
  --link-color: rgba(148, 163, 184, 0.18);
  --link-width: 0.6px;
  --glass-bg: rgba(14, 17, 23, 0.70);
  --glass-blur: 12px;

  /* Shape */
  --radius-panel: 12px;
  --radius-input: 10px;
  --radius-control: 8px;
  --radius-pill: 999px;

  /* Motion */
  --ease-enter: cubic-bezier(0.16, 1, 0.3, 1);
  --ease-state: cubic-bezier(0.4, 0, 0.2, 1);
  --dur-hover: 150ms;
  --dur-tooltip: 140ms;
  --dur-panel: 220ms;
  --dur-crossfade: 250ms;
  --dur-counter: 400ms;
  --dur-node-appear: 700ms;
  --dur-scroll: 350ms;
}
```

### Token Transformation & Figma Variable Mapping
- No external token build step (no Style Dictionary / Theo). Tokens in `:root` are mapped directly into Tailwind v4 utility tokens via `@theme` in `frontend/src/app/globals.css` and mirrored in TypeScript constants (`TOKENS`, `BUCKET_COLORS`, `NON_ROOT_BUCKETS`, `CATEGORY_COLOR_VARS`) in `frontend/src/lib/colors.ts`.
- **Mandatory Figma-to-Code Rules:**
  - Never hardcode hex values in `frontend/src/components/**` or `frontend/src/app/**`. Always map Figma variables to `var(--token)` (DOM/Tailwind) or `TOKENS.*` / `BUCKET_COLORS.*` (Canvas/SVG/Satori OG).
  - **Violet (`#C4B5FD`)** is reserved exclusively for `Ghost / Legacy` nodes (45–55% opacity, dashed outer ring). Never map Figma violet fills/gradients to buttons, badges, or Rival Compare series.
  - Rival Compare (`CompareShell`, `RaceBars`, `RaceChart`, `HeadToHead`, `CompareShareCard`) pairs **Signal (`#22D3EE`)** for Domain A and **Relic (`#D6B27A`)** for Domain B.
  - Dark mode only (`color-scheme: dark`).

---

## 2. Component Library

### Component Inventory & Architecture
All components are React 19 functional components in `frontend/src/components/`, split into shared primitives (`ui/`) and domain modules (`search/`, `explorer/`, `compare/`, `share/`, `landing/`):

- **Shared Primitives (`frontend/src/components/ui/`):**
  - `Button.tsx`: `forwardRef` button with variants `primary | secondary | ghost | danger` and sizes `sm | md | lg` (`min-h-9`, `min-h-11`, `min-h-12`).
  - `Chip.tsx`: Renders a `<span>` for static chips (`tone: neutral | signal | relic | warn | danger`) or a `<button aria-pressed>` when `onClick` is supplied.
  - `StatusBadge.tsx`: Monospace pill mapping `alive | redirected | gone | blocked | error | unchecked` to semantic token pairs.
  - `Tooltip.tsx`: Focus + hover accessible tooltip (`role="tooltip"`, `--dur-tooltip`).
  - `Skeleton.tsx`: Pulse placeholder (`animate-pulse`) on `--surface-2` + `--border`.
  - `Toast.tsx`: Status live region (`role="status"`, `aria-live="polite"`).
  - `Banner.tsx`: Error/warn/relic/info alert (`role="alert"` on error) with optional `retryAfterS` and `Retry` button.
- **Domain Components:**
  - `search/SearchBar.tsx`, `search/ExampleChips.tsx`
  - `explorer/ExplorerShell.tsx`, `explorer/StackPills.tsx`, `explorer/TimePreview.tsx`, `explorer/FootprintGraph.tsx`, `explorer/GraphLegend.tsx`, `explorer/NodeTable.tsx`, `explorer/TimelineBar.tsx`, `explorer/NodeDrawer.tsx`, `explorer/Graveyard.tsx`, `explorer/GraveyardEntry.tsx`
  - `compare/CompareShell.tsx`, `compare/RaceBars.tsx`, `compare/RaceChart.tsx`, `compare/HeadToHead.tsx`
  - `share/ShareCard.tsx`, `share/CompareShareCard.tsx`, `share/ShareModal.tsx`
- **Documentation & Testing:** No Storybook instance; component behavior and accessibility contracts are verified via Vitest + Testing Library (`frontend/tests/*.test.{ts,tsx}`) and Playwright E2E (`frontend/e2e/ghosttrail.spec.ts`).

### Component Pattern Example (`frontend/src/components/ui/Button.tsx`)
```tsx
const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    "bg-[var(--signal)] text-[var(--bg)] font-medium hover:brightness-110 border border-transparent",
  secondary:
    "bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border)] hover:border-[var(--signal)]/50",
  ghost:
    "bg-transparent text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] border border-transparent",
  danger:
    "bg-[var(--danger)]/15 text-[var(--danger)] border border-[var(--danger)]/40 hover:bg-[var(--danger)]/25",
};
```

---

## 3. Frameworks & Libraries

Defined in `frontend/package.json` and `frontend/tsconfig.json`:
- **Framework:** Next.js `^15.2.0` (App Router, `strict: true` TypeScript `^5.7.3`) + React `^19.0.0`
- **Styling:** Tailwind CSS v4 (`^4.0.9`) via `@tailwindcss/postcss`
- **Data & State:** `@tanstack/react-query` `^5.66.0` (server state, parallel queries, 5m `staleTime`), `zustand` `^5.0.3` (`explorerStore.ts`, `compareStore.ts`)
- **Visualization & Export (Lazy-loaded):**
  - `react-force-graph-2d` `^1.26.0` via `next/dynamic(..., { ssr: false })` in `FootprintGraph.tsx`
  - `recharts` `^2.15.1` via `next/dynamic(..., { ssr: false })` in `CompareShell.tsx`
  - `html-to-image` `^1.11.13` via dynamic `import("html-to-image")` in `frontend/src/lib/share.ts`
  - `d3-force` `^3.0.0` for headless SVG mini-graph layout fallback in `ShareCard.tsx`
- **Testing:** Vitest `^3.0.7` (`jsdom`), `@testing-library/react` `^16.2.0`, Playwright `^1.50.1`

---

## 4. Asset Management

- **Fonts:** Loaded via `next/font/google` in `frontend/src/app/layout.tsx` (`Inter` as `--font-inter`, `JetBrains_Mono` as `--font-jetbrains-mono`, `display: "swap"`).
- **Vector / Dynamic Graphics:** All UI graphics, graph canvases (`FootprintGraph`, `AmbientDots`), mini-graphs (`ShareCard`), and charts (`RaceChart`, `CompareShareCard`) are rendered programmatically in Canvas 2D or inline SVG using `TOKENS` / `BUCKET_COLORS`.
- **Share & Open Graph Images:**
  - Client PNG export (`ShareCard`, `CompareShareCard`) renders self-contained HTML/SVG off-screen (`position: fixed; left: -10000px; top: 0`) at `pixelRatio: 2` — **never** embeds cross-origin Wayback screenshots to avoid canvas tainting.
  - Social cards (`app/d/[domain]/opengraph-image.tsx`, `app/compare/opengraph-image.tsx`) generate `1200×630` PNGs via Edge `ImageResponse` with cache-only `/api/summary` calls (`2.5s` timeout) and `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400`.
- **Archived Webpages:** Rendered inside dual sandboxed iframes (`sandbox="allow-same-origin"`, `referrerPolicy="no-referrer"`, `loading="lazy"`) in `TimePreview.tsx`.

---

## 5. Icon System

- **Library:** `lucide-react` (`^0.475.0`) — no local SVG sprite directory or custom icon font.
- **Usage Convention:** Import named PascalCase icons directly (`Search`, `Share2`, `ArrowLeftRight`, `Clock`, `ExternalLink`, `ZoomIn`, `ZoomOut`, `Maximize2`, `RotateCcw`, `Network`, `Table2`, `Play`, `Pause`, `ChevronLeft`, `ChevronRight`, `Copy`, `Check`, `Download`, `Link2`, `X`, `AlertTriangle`, `Info`, `RefreshCw`, `Shield`, `ArrowUpDown`, `MousePointerClick`).
- **Accessibility:** Decorative icons inside labeled buttons/links always include `aria-hidden="true"`. Icon-only buttons always carry an explicit `aria-label` and `>= 44px` touch target on mobile (`min-h-11` / `h-11 w-11` below `lg`).

---

## 6. Styling Approach

- **Methodology:** Tailwind CSS v4 utility classes referencing CSS variables (`bg-[var(--surface)]`, `border-[var(--border)]`, `text-[var(--signal)]`, `text-[var(--relic)]`) combined with targeted utility classes in `globals.css` (`.graph-vignette`, `.floating-glass`, `.gt-slider`).
- **Prohibitions & Surface Hierarchy:**
  - Use `--bg` (`#07080C`) for canvas/app ground, `--surface` (`#0E1117`) for primary panels, `--surface-2` (`#151A23`) for nested controls/headers, and `--border` (`#232A36`) for 1px structural hairlines.
  - `.floating-glass` (`rgba(14, 17, 23, 0.70)` + `12px` blur) is permitted **only** on floating controls layered over `FootprintGraph`.
  - No neon panel outlines, purple gradients, drop-shadow bloat, or decorative SaaS card grids.
- **Responsive Design & Reduced Motion:**
  - Mobile-first breakpoints (`sm`, `lg: 1024px`).
  - Explorer splits `42%` `TimePreview` / `58%` `FootprintGraph` at `min(70vh, 640px)` on `lg+`, stacking with a sticky `TimelineBar` and `bottom-sheet` `NodeDrawer` below `1024px`.
  - `@media (prefers-reduced-motion: reduce)` in `globals.css` + `useReducedMotion()` hook disable ambient dots, autoplay, node appear rings, counter tweens, crossfades, and ghost flicker.

---

## 7. Project Structure

```text
GhostTrail/
├─ AGENTS.md                         # Design-locked agent rules
├─ GhostTrail_PRD_v2.md              # Functional & backend spec
├─ docs/
│  ├─ ARCHITECTURE.md                # Full-stack topology & security guarantees
│  ├─ ASSUMPTIONS.md                 # Decisions beyond §18
│  ├─ DESIGN_SYSTEM.md               # This Figma MCP & design system rules doc
│  └─ QA.md                          # Verification & release checklist
├─ backend/                          # FastAPI + Python 3.11+/3.12 API
└─ frontend/
   ├─ next.config.ts                 # CSP (frame-src web.archive.org) & security headers
   ├─ src/
   │  ├─ app/                        # Next.js App Router routes (/, /about, /compare, /d/[domain], OG)
   │  ├─ components/                 # Feature-grouped UI (ui, search, landing, explorer, compare, share)
   │  ├─ hooks/                      # useScan, usePlayback, useResizeObserver, useReducedMotion
   │  ├─ lib/                        # api, colors, domain, format, share, types, year
   │  └─ store/                      # explorerStore, compareStore (Zustand)
   ├─ tests/                         # Vitest + Testing Library unit tests
   └─ e2e/                           # Playwright E2E specs (Chromium + WebKit)
```

---

## 8. Figma MCP Integration Checklist

When integrating a Figma design via `figma_figma`:
1. Call `create_session` for the target `fileKey`, then load `/figma-design-to-code` before `get_design_context`, `get_screenshot`, and `get_variable_defs`.
2. Map all incoming Figma colors/radii/type styles to existing tokens in `frontend/src/app/globals.css` and `frontend/src/lib/colors.ts` — reject unapproved purple/neon accents or light-mode overrides.
3. Reuse existing primitives in `frontend/src/components/ui/` (`Button`, `Chip`, `StatusBadge`, `Banner`, `Tooltip`, `Skeleton`) and `lucide-react` icons instead of emitting raw SVG icon dumps or one-off button styles.
4. Keep `/` free of `react-force-graph-2d` and `recharts` imports so landing First Load JS stays well under the `150 kB` budget.
