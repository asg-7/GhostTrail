# GhostTrail — End-to-End Product Redesign & Delivery Plan

**Last updated:** 19 December 2026  
**Repository:** https://github.com/asg-7/GhostTrail  
**Working branch:** design/ghosttrail-editorial-redesign  
**Draft PR:** https://github.com/asg-7/GhostTrail/pull/1

> This is the single master plan and change register for the GhostTrail rebuild. It replaces scattered redesign notes. Every C / UX / UI / P / R / V item below belongs to this document; update its status here as work is completed.

---

## 1. Product goal

Turn GhostTrail into a fast, coherent, credible digital-archaeology product that is pleasant to explore and looks deliberately designed—not like a collection of generated UI sections.

The product should make one promise clear: enter a public domain and inspect the public evidence of its infrastructure and web history. The interface must help people understand that evidence without making them decode a noisy graph, an over-designed dashboard, or a wall of “graveyard” cards.

### What the finished product should feel like

**An editorial archive crossed with a precise investigative instrument.** Quiet confidence, strong typography, clean information hierarchy, restrained colour, deliberate data visualisation, and a sense that every visible element earns its place.

Keep the current dark foundation unless visual QA proves it is working against readability. Refine it into graphite and ink surfaces; reserve cyan for live/present evidence, a muted warm archive tone for historical evidence, and violet only for ghost/legacy status. Use neutral tones for everything else. Do not colour every category merely because it has a category.

This is not a request to add more animation, more cards, more illustrations, or a trendy component library. It is a request to simplify the visual language and make the real product feel excellent.

## 2. User-reported problems to solve

These are explicit product requirements, not optional polish:

1. **Landing page:** The first screen and the rest of the landing page feel generic and unconvincing. The current ornamental diagrams do not make the actual product compelling.
2. **Iconography:** The icons feel noisy and decorative. The interface should stop using icons as filler or as a substitute for clear labels.
3. **Loading speed:** The product takes too long to become useful. Reduce unnecessary work, show useful data as it arrives, and measure actual latency rather than showing fake progress.
4. **Historical pages / “Graveyard”:** The current treatment feels messy and unappetising. Keep the useful evidence, but remove the cemetery gimmick and rebuild it as a clean, compact archive index.
5. **Footprint visualisation:** The supposed obsidian/brain-like structure looks chaotic. Replace the floating neural-network appearance with a stable, comprehensible map that communicates hierarchy and relationships immediately.
6. **Overall flow:** The landing page, explorer, archive history, compare view, share view and methodology must feel like one product. Smoothness means coherent navigation and predictable feedback—not animation everywhere.

## 3. Design rules for the rebuild

### 3.1 Visual language

- One typographic system with a clear display face and a highly readable interface face. Keep mono for domains, paths, timestamps, IDs and other genuinely technical values only.
- A small spacing scale, consistent alignment, fewer nested borders and fewer rounded containers.
- Three surface levels at most: page background, primary work surface, and a raised/overlay surface. Avoid cards inside cards.
- Strong contrast and readable body text. Do not make secondary text so dim that it becomes decorative.
- Use colour to encode meaning, not to decorate every item. Most graph links, borders and labels should be neutral.
- Keep the existing semantic palette concept: cyan = live/present, warm archive tone = historical, violet = ghost/legacy. Reduce the saturation and frequency of category colours.
- No default gradients, glow halos, decorative grid backgrounds, glass panels everywhere, floating particles, emoji, fake terminal motifs, invented metrics or ornamental icon rows.
- No repeated “feature card trio”, identical section layouts, arbitrary 01/02/03 labels, or tiny uppercase mono eyebrows on every section.
- Avoid the default AI landing-page formula. Each section must answer a different user question and have its own information structure.

### 3.2 Icon policy

- Keep one icon family: the project already has lucide-react. Do not add another icon pack.
- Icons are for recognisable actions or status, not decoration. Remove icons from feature headings and explanatory copy where the words are already clear.
- Use one consistent stroke weight, optical size and neutral colour. Do not colour every icon differently.
- Prefer visible text labels. Icon-only controls are allowed only for universally recognisable compact actions and must have an accessible name and tooltip.
- Remove Unicode arrows and improvised glyphs used as icons. Do not use emoji as product iconography.
- Every control must remain understandable without its icon.

### 3.3 Motion and page flow

- Motion should explain a state change or guide attention. No constant pulsing, endless movement, decorative parallax or animation on every element.
- Use a single memorable interaction on the marketing page, tied to the product itself—preferably the transition between present-day evidence and archived history.
- Do not turn the explorer or compare tool into a scrollytelling page. Their job is to help users inspect data quickly.
- Respect prefers-reduced-motion. In reduced-motion mode, show the final state directly.
- Use short, interruptible transitions. Never delay content visibility for an entrance animation.

### 3.4 Data honesty

- Never display invented statistics or sample evidence as if it were a live scan.
- Label illustrative diagrams and examples unmistakably—or remove them in favour of real, verified product captures.
- Distinguish no records, source failure, stale cache, inferred metadata, blocked checks and unchecked pages.
- Never turn a heuristic into an authoritative ranking or a certificate observation date into a domain-creation date.

---

## 4. Master change register

Status meanings:
- **IMPLEMENTED — unverified:** code and regression coverage are committed, but tests have not yet been confirmed passing.
- **PLANNED:** not implemented yet.
- **VERIFIED:** implementation and the stated checks have completed successfully.

### 4.1 Correctness and trust

| ID | Priority | Status | Planned change and acceptance criteria |
|---|---|---|---|
| C1 | P0 | VERIFIED | Fix certificate-count inflation. Retain all distinct deduplication keys within upstream per-domain row caps; duplicate keys beyond the old 50-key cutoff do not inflate certificate or issuer counts. Verified by `backend/tests/test_certs.py`. |
| C2 | P0 | VERIFIED | Preserve case-sensitive archive paths. Keep the exact original URL path—including case, escaping and meaningful trailing-slash differences—for current-status checks and output. Normalized comparison path used only for filtering/scoring. Verified by `backend/tests/test_timeline.py`. |
| C3 | P0 | VERIFIED | Mark inferred root metadata. Synthetic root identified as `descendant_inferred`, direct nodes as `direct`, empty as `none`, legacy/unknown explicitly labeled. Verified by `backend/tests/test_certs.py`. |
| C4 | P1 | VERIFIED | ShareCard receives the selected timeline year; counts, miniature footprint, filename, share copy and URL stay synchronized and disclose omitted names. Verified by `frontend/tests/sprint-c.test.tsx`. |
| C5 | P1 | VERIFIED | Historical-path UI explains that ranking is a URL-and-age heuristic, shows checked time, and exposes expandable per-path reasons for the ranking. Verified in Vitest and Playwright. |

### 4.2 Interaction, usability and reliability of controls

| ID | Priority | Status | Planned change and acceptance criteria |
|---|---|---|---|
| UX1 | P1 | VERIFIED | Explorer mounts one sticky responsive timeline controller without duplicate playback timers or live announcements. |
| UX2 | P1 | VERIFIED | Removed automatic neighbour-snapshot prefetching; single Wayback replay iframe loads only on demand. |
| UX3 | P1 | VERIFIED | Shared `useModalA11y` hook handles Escape close, initial focus, containment, focus restoration and scroll locking for `NodeDrawer`, `ShareModal` and compare share dialog. |
| UX4 | P1 | VERIFIED | PNG render/download, clipboard copy, link copy and native share failures show actionable messages while ignoring `AbortError` cancellations. |
| UX5 | P0 | VERIFIED | Removed hard-coded 40% bar and unsupported hosting-sleep claim; replaced with real per-source status readouts. |
| UX6 | P1 | VERIFIED | Renamed section to Historical paths and rebuilt as a clean compact archive index with status filters and reveal control. |

### 4.3 Product-wide UI redesign

| ID | Priority | Status | Planned change and acceptance criteria |
|---|---|---|---|
| UI1 | P0 | VERIFIED | Shared editorial design system applied across `/`, `/d/[domain]`, `/compare`, `/about`, drawers and share modal. |
| UI2 | P1 | VERIFIED | Structured explorer hierarchy: identity/stack headers, sticky timeline, demand-loaded preview / deterministic footprint map split, and historical-path index. |
| UI3 | P1 | VERIFIED | Aligned Rival Compare on a shared time axis with loading/unavailable bars, identical-domain guard and year sync. |
| UI4 | P0 | VERIFIED | Provenance and uncertainty made explicit across CT direct/inferred/unknown evidence, stale cache dates, omitted counts and partial upstream failures. |
| UI5 | P1 | VERIFIED | Removed placeholder `hello@ghosttrail.example`; shows configured `NEXT_PUBLIC_CONTACT_EMAIL` or repository issue tracker link. |
| UI6 | P1 | VERIFIED | Applied icon policy consistently across routes and controls; text labels carry status and action meaning. |
| UI7 | P0 | VERIFIED | Rebuilt landing page around real product search and transparent source/limit sections with zero fabricated records. |
| UI8 | P0 | VERIFIED | Replaced force-directed canvas with a deterministic category-organised footprint map (`FootprintGraph.tsx`) plus Table view. |
| UI9 | P0 | VERIFIED | Rebuilt historical-page list as a compact archive index (`Graveyard.tsx`, `GraveyardEntry.tsx`) with 8-row initial reveal. |
| UI10 | P1 | VERIFIED | Reduced nested card chrome and elevated search, map and archive evidence cleanly across desktop and mobile. |
| UI11 | P1 | VERIFIED | Fixed mobile `375px` header spacing/wrapping, `/about` intro hairline width, and `.gt2-ledger-list` row layout; verified `375px`, `768px`, `1280px` and `1920px`. |

### 4.4 Performance and loading

| ID | Priority | Status | Planned change and acceptance criteria |
|---|---|---|---|
| P1 | P0 | VERIFIED | Instrumented per-source client fetch timings in `useScan.ts` (`certsMs`, `timelineMs`, `headersMs`) and recorded local production Playwright route load times (`~577–727 ms`). |
| P2 | P0 | VERIFIED | Independent React Query queries and concurrent Wayback snapshot/path CDX requests prevent slow sources from blocking ready evidence. |
| P3 | P0 | VERIFIED | Removed `react-force-graph-2d`/D3 simulation overhead from explorer footprint. |
| P4 | P0 | VERIFIED | Wayback preview presents capture metadata first and mounts a single sandboxed iframe only on demand. |
| P5 | P1 | VERIFIED | Removed automatic neighbour replay prefetching on year scrub. |
| P6 | P1 | VERIFIED | Bounded footprint/liveness caps (`12` paths checked, `8` shown initially, `600` max nodes) with `/` First Load JS `108 kB` and `/d/[domain]` `139 kB`. |
| P7 | P1 | VERIFIED | Replaced ambiguous loading copy with live per-source CT / Wayback / HTTP pending, ready (`ms`) and failed status readouts. |

### 4.5 Reliability, privacy and release readiness

| ID | Priority | Status | Planned change and acceptance criteria |
|---|---|---|---|
| R1 | P1 | VERIFIED | Removed routine request logging of searched domains, IPs and payloads (`backend/app/main.py`). |
| R2 | P1 | VERIFIED | Bounded process-local `SlidingWindowLimiter` with key cap, expiry pruning, LRU eviction and `test_ratelimit.py` coverage. |
| R3 | P1 | VERIFIED | Exposed explicit `cache_configuration` (`supabase` vs `memory`), `cache_persistence` (`persistent` vs `process-local`) and `cache_health` in `/api/health`. |
| R4 | P2 | VERIFIED | Updated `AGENTS.md` and `docs/ARCHITECTURE.md` to reference current specs and deterministic runtime behavior. |
| R5 | P0 | VERIFIED | Backend `pytest` (164 passed), ESLint (0 errors), `tsc --noEmit` (exit 0), Vitest (16 passed), `next build` (`/` `108 kB`), and Chromium Playwright E2E (6 passed). |

### 4.6 Visual craft and portfolio finish

| ID | Priority | Status | Planned change and acceptance criteria |
|---|---|---|---|
| V1 | P1 | VERIFIED | Restrained CSS transitions with `prefers-reduced-motion` support and zero entrance delay blocking. |
| V2 | P2 | VERIFIED | Deleted unused `AmbientDots.tsx`, removed obsolete force-graph packages (`package.json`, `package-lock.json`), and pruned unused landing styles. |
| V3 | P2 | VERIFIED | Updated `README.md` and `docs/ARCHITECTURE.md` to document actual architecture, setup and honest limitations. |
| V4 | P0 | VERIFIED | Visual review completed in headless Chromium across `375px`, `768px`, `1280px` and `1920px` (zero overflow, fixed `.gt2-ledger-list` width, mobile header spacing and autofocus scroll). |

---

## 5. Component-level work map

The implementation should preserve the existing Next.js / React / FastAPI architecture and working behaviours unless a specific item above justifies a change.

### Landing page
- **frontend/src/app/page.tsx**
- **frontend/src/app/globals.css**
- **frontend/src/components/landing/AmbientDots.tsx**
- **frontend/src/components/search/SearchBar.tsx**
- **frontend/src/components/search/ExampleChips.tsx**

### Domain explorer and footprint
- **frontend/src/components/explorer/ExplorerShell.tsx**
- **frontend/src/components/explorer/FootprintGraph.tsx**
- **frontend/src/components/explorer/GraphLegend.tsx**
- **frontend/src/components/explorer/NodeDrawer.tsx**
- **frontend/src/components/explorer/NodeTable.tsx**
- **frontend/src/components/explorer/TimelineBar.tsx**
- **frontend/src/components/explorer/TimePreview.tsx**
- **frontend/src/components/explorer/StackPills.tsx**
- **frontend/src/components/explorer/Graveyard.tsx**
- **frontend/src/components/explorer/GraveyardEntry.tsx**
- **frontend/src/hooks/useScan.ts**
- **frontend/src/hooks/usePlayback.ts**
- **frontend/src/lib/colors.ts**
- **frontend/src/lib/types.ts**

### Compare, methodology and sharing
- **frontend/src/components/compare/CompareShell.tsx**
- **frontend/src/components/compare/HeadToHead.tsx**
- **frontend/src/components/compare/RaceBars.tsx**
- **frontend/src/components/compare/RaceChart.tsx**
- **frontend/src/components/share/ShareCard.tsx**
- **frontend/src/components/share/CompareShareCard.tsx**
- **frontend/src/components/share/ShareModal.tsx**
- **frontend/src/app/about/page.tsx**
- **frontend/src/components/ui/**

### Backend correctness and reliability
- **backend/app/services/certs.py**
- **backend/app/services/timeline.py**
- **backend/app/ratelimit.py**
- **backend/app/main.py**
- **backend/app/cache.py**
- **backend/tests/test_certs.py**
- **backend/tests/test_timeline.py**
- relevant backend route and deployment configuration files

---

## 6. How the five supplied design skills inform this work

These repositories are references for process and craft, not templates to copy. Their instructions should be applied to the actual GhostTrail product and its existing architecture.

1. [Superdesign Skill](https://github.com/superdesigndev/superdesign-skill) — inspect the existing codebase and design system before changing screens; choose a coherent direction; iterate connected pages as one product rather than styling each component in isolation.
2. [unslop-anything](https://github.com/erkamyaman/unslop-anything) — start with the user-reported friction; remove generic decoration, redundant cards, meaningless badges, weak states and inaccessible controls; inspect real screens at desktop and mobile sizes.
3. [Oil UI](https://github.com/oil-oil/oil-ui) — establish a clear visual direction, compare materially different solutions when it helps, preserve working product behaviour, and review the real browser output rather than trusting source code alone.
4. [scroll-craft](https://github.com/nateherkai/scroll-craft) — use journey and emotional pacing only on the marketing page; design one memorable, product-specific interaction; do not turn every section into the same scroll effect or use motion to disguise weak content.
5. [Taste Skill](https://github.com/Leonxlnx/taste-skill) — make the offer clear immediately, let one idea dominate each composition, use plain language, avoid decorative labels and invented claims, and inspect the final responsive browser output.

Do not copy a demo aesthetic wholesale. The goal is an original GhostTrail identity that suits a digital-archaeology tool.

---

## 7. Execution sequence

The work is approved as one end-to-end rebuild. Do not stop after the landing page or after the first visual pass.

| Phase | Scope | Exit condition |
|---|---|---|
| 0. Baseline | Inspect current routes, component dependencies, API timings, browser states and existing tests. Record what works before redesigning. | Known baseline and no accidental removal of core behaviour. |
| 1. Correctness | Finish C3–C5; recheck C1–C2 edge cases and add/adjust tests. | Data semantics and share state are correct. |
| 2. Performance | Implement P1–P7 and UX1–UX2, UX5. Measure before/after. | Faster first useful state, graph no longer blocks on force settling, archive iframe no longer loads unnecessarily. |
| 3. Design foundation | Define tokens, type scale, spacing, surfaces, controls and icon rules. Apply shared components. | A stable design system is used by every route. |
| 4. Landing | Redesign the opening and complete page journey; remove generic diagrams and filler; implement one useful signature interaction. | Clear product promise and a coherent responsive page. |
| 5. Explorer | Rebuild footprint visualisation and historical-path index; simplify hierarchy and provenance; improve node details and timeline. | The graph/map is comprehensible at first glance and archive evidence is easy to scan. |
| 6. Remaining routes | Redesign compare, about/methodology, share, empty/error/loading states and navigation. | No route feels like an unrelated or unfinished part of the product. |
| 7. Release QA | Run automated checks and browser-based visual/interaction review across required viewports. Fix discovered regressions. | R5 and V4 verified; only then mark the rebuild complete. |
| 8. Portfolio finish | Update README, screenshots and walkthrough from the verified live product. | Portfolio material accurately reflects the shipped product. |

### Implementation discipline

- Work through the sequence, but keep changes small enough to review and revert.
- Before removing or replacing a component, trace all imports and preserve the underlying feature where it remains valuable.
- Keep existing URL formats and share links compatible unless a migration is deliberately added.
- Add regression tests with each correctness or interaction change.
- Do not claim a test passes unless it has actually run and returned successfully.
- Do not claim a visual review has passed without inspecting the running page at the stated sizes.
- Update this file after each completed item with the commit, files changed and verification result.
- Do not merge the draft PR merely because the visual work is committed.

---

## 8. Definition of done

GhostTrail is ready to present only when all of the following are true:

- A first-time visitor understands the product and can start a trace without hunting for the search field.
- The landing page feels distinctive and product-led, not like a generic AI-generated marketing template.
- The explorer communicates the domain hierarchy without a chaotic brain-like cloud of nodes.
- The historical archive section is clean, calm and genuinely useful; it is not visually dominated by badges, filters or “graveyard” decoration.
- Icons are sparse, consistent and functional; text labels carry the meaning.
- The first useful data appears progressively, and expensive Wayback/graph work is not triggered without a good reason.
- Loading, empty, stale, blocked and failed states tell the truth and offer sensible actions.
- The selected year, graph, archive preview, URL and exported share card stay in sync.
- Mobile and desktop feel deliberately composed, not merely squeezed versions of one another.
- Keyboard navigation, focus handling, reduced-motion behaviour and readable contrast work.
- Automated checks pass and the production journey has been smoke-tested.
- The README, screenshots and walkthrough show the actual verified product.

## 9. Current verification snapshot

- **Backend (`pytest`):** 164 passed (`test_cache.py`, `test_certs.py`, `test_classify.py`, `test_domain.py`, `test_headers_and_ssrf.py`, `test_health_and_ratelimit.py`, `test_ratelimit.py`, `test_timeline.py`).
- **Frontend:** ESLint (0 errors, 0 warnings), `tsc --noEmit` (exit 0), Vitest (5 files, 16 tests passed), `next build` (`/` First Load JS 108 kB, `/d/[domain]` 139 kB, `/compare` 136 kB), Chromium Playwright E2E (6 specs passed).
- **Browser QA:** Headless Chromium checked `/`, `/d/swiggy.com`, `/compare?a=swiggy.com&b=zomato.com`, and `/about` at `375px`, `768px`, `1280px`, and `1920px` (zero horizontal overflow; fixed `.gt2-ledger-list` width, mobile header spacing, `/about` divider width, and desktop autofocus `preventScroll`).
- **PR:** #1 remains open as a draft on `design/ghosttrail-editorial-redesign` for review prior to merge and deployment.


## 10. Product D Rebuild Change Register (19 December 2026)

| Item | Status | Files | Tests & Browser QA | Notes |
|---|---|---|---|---|
| **Backend Redirect Chain (`max_hops=4`)** | Verified | `backend/app/models.py`, `backend/app/services/timeline.py`, `backend/tests/test_timeline.py` | `pytest`: `165` passed | Traces same-domain hops safely (`final_url`, `redirect_chain`, `chain_complete`, `incomplete_reason`); stops without probing cross-domain targets. |
| **Obsidian Palette & Editorial Type** | Verified | `frontend/src/app/layout.tsx`, `frontend/src/app/globals.css`, `frontend/src/lib/colors.ts` | `eslint .` (`0` errors), `tsc --noEmit` (`0`), `next build` | Near-black `#030305` surface hierarchy, `Instrument Serif` display, `Plus Jakarta Sans` UI, `JetBrains Mono` technical readouts with `tabular-nums slashed-zero`. |
| **Scroll-Driven Landing Experience** | Verified | `frontend/src/app/page.tsx`, `frontend/src/components/landing/ScrollFieldCanvas.tsx`, `frontend/tests/explorer-shell.test.tsx` | `vitest run` (`16` passed), Chromium `375px` & `1280px` screenshots | 5-formation lerped particle backdrop (`Crimson → Violet → Blue-white → Cyan → Teal`), `prefers-reduced-motion` static fallback, offscreen `IntersectionObserver` pause. |
| **Obsidian Brain Footprint Restoration** | Verified | `frontend/src/components/explorer/FootprintGraph.tsx`, `frontend/src/components/explorer/NodeDrawer.tsx` | Chromium E2E (`6` passed), `1280px` & `375px` visual check | Deterministic 5-cluster anatomical Canvas layout (`O(N)` zero jitter), curved parent/hub pathways, cluster focus, pan/zoom/reset, provenance drawer & Table toggle. |
| **Ready-When-Selected Archive & Cache** | Verified | `frontend/src/lib/archiveCache.ts`, `frontend/src/components/explorer/TimePreview.tsx`, `frontend/tests/sprint-b.test.tsx` | `vitest run`, Chromium E2E | Persistent single `<iframe>`, immediate display without second click barrier, 24-entry LRU session cache (`Cached` indicator), bounded adjacent `<link rel="prefetch">` (max `2`). |
| **Historical Paths & Redirect Inspector** | Verified | `frontend/src/components/explorer/GraveyardEntry.tsx`, `frontend/src/components/explorer/ExplorerShell.tsx`, `frontend/src/lib/types.ts`, `frontend/tests/sprint-c.test.tsx` | `vitest run`, Chromium E2E | Expandable route trace displaying ordered hops, resolved URL, incomplete chain notices, copy URL and heuristic basis. |
| **Multi-Viewport & Accessibility QA** | Verified | All routes (`/`, `/d/swiggy.com`, `/compare`, `/about`) | Headless Chromium at `375px`, `768px`, `1280px`, `1920px` | Zero horizontal overflow (`scrollWidth === innerWidth` across all 16 checks), Escape closes modals cleanly, screenshots visually inspected. |
| **WebGL2 Particle Film Landing Integration** | Verified | `frontend/src/components/landing/ScrollFieldCanvas.tsx`, `frontend/src/app/page.tsx`, `frontend/src/app/globals.css` | Backend `pytest` (`165` passed), `eslint .` (`0`), `tsc --noEmit` (`0`), `vitest run` (`16` passed), `next build`, Playwright E2E (`6` passed), Chromium QA (`375px`, `768px`, `1280px`, `1920px`) | Upgraded `ScrollFieldCanvas` to native WebGL2 GPGPU ping-pong FBO (`RGBA32F`/`RGBA16F` + Canvas 2D fallback) across 6 narrative formations (`Origin` -> `Certificate drift` -> `Obsidian clusters` -> `Archive halo` -> `Redirect horizon` -> `Ember hourglass`), curl-noise flow-ribbon entrance, pointer curl vortex swirl, 3-depth parallax, right-edge `2px` scroll-progress thumb, radial ink scrim, and `prefers-reduced-motion` static fallback. |
| **Vercel Production Deployment (`1425624`)** | Verified | `frontend/` (`dpl_A4MGkAdhgj7J4fN1sgJzUXKpYgA3`) | `vercel --prod --yes` (`READY`, 58s); live browser verification on `https://ghosttrail-one.vercel.app` & `/d/wikipedia.org?y=2026` | Aliased live to `https://ghosttrail-one.vercel.app`; verified landing page rendering, `Trace domain` flow, `2001–2026` timeline, `Security headers 1/6 · HTTP/1.1 · 116 ms`, and Obsidian Brain (`3` subdomains on `wikipedia.org`) with zero console errors. |
| **Sprint 1–5 Redesign & Perf Overhaul** | Verified | `backend/app/services/certs.py`, `backend/app/services/timeline.py`, `backend/app/routers/timeline.py`, `backend/app/models.py`, `backend/scripts/warm_cache.py`, `frontend/src/components/ui/MotionPrimitives.tsx`, `frontend/src/components/transition/TraceTransitionProvider.tsx`, `frontend/src/app/template.tsx`, `frontend/src/lib/curatedDomains.ts`, `frontend/src/components/search/CuratedDirectory.tsx`, `frontend/src/components/explorer/TimePreview.tsx`, `frontend/src/components/explorer/FootprintGraph.tsx`, `frontend/src/components/explorer/ExplorerShell.tsx`, `frontend/src/components/explorer/NodeDrawer.tsx` | Backend `pytest` (`167` passed), `eslint .` (`0`), `tsc --noEmit` (`0`), `vitest run` (`6` files, `19` passed), `next build`, Playwright E2E (`6` passed), Chromium QA (`375px`, `768px`, `1280px`, `1920px`, zero horizontal overflow / errors) | Hedged CT fallback (`2.5s`), concurrent DNS (`4.5s`), snapshot-first `/api/timeline` (`include_paths=False` default + CDX `digest`), 22-domain categorized directory with hover prefetch, Thinking Orb Search->Trace portal, interact-by-default 4-frame pooled Wayback `TimePreview`, hierarchic Obsidian Brain v2 (stipple/hex/hatch/pixel textures, `epov` graphite/halftone, `xmcp` scanlines & lineage signal pulses), docked desktop provenance inspector, and removal of Historical Paths UI from Explorer. |
