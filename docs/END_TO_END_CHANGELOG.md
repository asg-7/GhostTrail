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
| C1 | P0 | IMPLEMENTED — unverified | Fix certificate-count inflation. Retain all distinct deduplication keys within upstream per-domain row caps; duplicate keys beyond the old 50-key cutoff must not inflate certificate or issuer counts. Regression test covers 60 unique records plus repeated later keys. |
| C2 | P0 | IMPLEMENTED — unverified | Preserve case-sensitive archive paths. Keep the exact original URL path—including case, escaping and meaningful trailing-slash differences—for current-status checks and output. Use a separately decoded/lowercase/canonicalized comparison path only for filtering and heuristic scoring. /Careers and /careers remain distinct. |
| C3 | P0 | IMPLEMENTED — unverified | Mark inferred root metadata. The API now identifies a synthetic root as descendant_inferred, direct nodes as direct, and the empty-result root as none. Node details explain that the root itself had no certificate and its displayed dates were inferred from subdomain certificates. Regression test covers a descendant-only certificate response. |
| C4 | P1 | IMPLEMENTED — unverified | ShareCard receives the selected timeline year; its counts, miniature footprint and loaded-hostname category breakdown are derived for that year. The card explicitly notes when additional names were omitted. Preview/export, filename, share copy and URL all refer to the same selected state. |
| C5 | P1 | IMPLEMENTED — unverified | Historical-path UI explains that ranking is a URL-and-age heuristic, shows checked time, and exposes expandable per-path reasons for the ranking. It never presents the score as a trust or importance rating. |

### 4.2 Interaction, usability and reliability of controls

| ID | Priority | Status | Planned change and acceptance criteria |
|---|---|---|---|
| UX1 | P1 | IMPLEMENTED — unverified | Explorer now mounts one responsive timeline controller in a single sticky position instead of separate mobile and desktop controllers. Playback timers and live announcements are no longer duplicated. |
| UX2 | P1 | IMPLEMENTED — unverified | Removed automatic neighbour-snapshot prefetching. The Wayback replay iframe now loads only after the user requests a preview; the previous dual-iframe swap has been replaced with one active iframe. |
| UX3 | P1 | IMPLEMENTED — unverified | Added a shared modal accessibility hook for Escape close, initial focus, focus containment, focus restoration and background scroll locking. Node details and the share dialogs now use dialog semantics and keyboard handling. |
| UX4 | P1 | IMPLEMENTED — unverified | PNG rendering/download, image clipboard, link clipboard and native-share failures now show actionable inline messages. User cancellation of native share remains distinct from an error. |
| UX5 | P0 | IMPLEMENTED — unverified | Removed the hard-coded 40% cold-start progress bar and unsupported “free hosting sleeps” claim. A truthful status message now explains that sources may respond at different times and partial results remain usable. |
| UX6 | P1 | IMPLEMENTED — unverified | Renamed the section to Historical paths and removed cemetery wording. The list is now a compact archive index with plain status language, checked dates, filters and a progressive “show all” reveal. |

### 4.3 Product-wide UI redesign

| ID | Priority | Status | Planned change and acceptance criteria |
|---|---|---|---|
| UI1 | P0 | PARTIAL — unverified | A shared editorial direction is now applied to landing, methodology, explorer and comparison shells, plus node/share overlays. Full route-by-route visual and responsive QA remains open. |
| UI2 | P1 | PARTIAL — unverified | Explorer now prioritises domain footprint groups, year controls, archive preview and Historical paths with reduced nested chrome. Final data freshness/provenance hierarchy and browser QA remain open. |
| UI3 | P1 | PARTIAL — unverified | Compare uses a shared year axis, guards identical domains, and now distinguishes loading/unavailable counts from real zero values on each side. Per-domain footprint/archive panels retain independent source states. Full browser alignment QA remains open. |
| UI4 | P0 | PARTIAL — unverified | Direct versus inferred certificate evidence is exposed; root details label inferred dates; heuristic reasons and checked timestamps are visible; health API distinguishes configured cache mode and persistence. Full stale/unknown/error-state audit remains open. |
| UI5 | P1 | IMPLEMENTED — unverified | Removed the placeholder hello@ghosttrail.example address. A real NEXT_PUBLIC_CONTACT_EMAIL is shown only when configured; otherwise the About page links to the repository issue tracker. |
| UI6 | P1 | IMPLEMENTED — unverified | Removed decorative icon clusters and redundant glyphs from search, footprint filters/table, node details, timeline playback, Wayback preview, header actions, stack/security details, banners and share controls. Text labels now carry status and action meaning; iconography is no longer used as filler. |
| UI7 | P0 | IMPLEMENTED — unverified | Rebuilt and expanded the landing page into distinct product-led sections: domain search, public evidence sources, certificate footprint, shared timeline, historical paths, comparison and evidence limits. Removed schematic/demo artwork and fabricated scan metrics. Responsive visual QA remains open. |
| UI8 | P0 | IMPLEMENTED — unverified | Replaced the force-directed canvas with a deterministic category-organised footprint map. Hostnames are readable rows grouped by public-facing, internal/staging, infrastructure, no-longer-resolving and unclassified; groups expand on demand and table view remains available. Removed physics settling, glow, floating nodes and continuous ghost pulse. |
| UI9 | P0 | IMPLEMENTED — unverified | Rebuilt the historical-page list as a compact index with path, first archived date, current state, check date, and explicit preview/archive actions. Filters and sort are quieter; first eight entries are shown initially with “show all” for the rest. |
| UI10 | P1 | PARTIAL — unverified | Removed card-heavy landing art, converted Historical paths to a compact list, simplified footprint categories and reduced nested chrome in compare/methodology. Explorer and compare still need visual density review in a real browser. |
| UI11 | P1 | PARTIAL — unverified | Added a consistent editorial type/spacing system and deliberate mobile breakpoints to landing and methodology; shared shells now use the same tokens. Remaining route typography and viewport QA are open. |

### 4.4 Performance and loading

| ID | Priority | Status | Planned change and acceptance criteria |
|---|---|---|---|
| P1 | P0 | PLANNED — blocked on runtime baseline | Capture cold/warm timing for source requests, time to first useful result, graph render and Wayback replay before asserting performance gains. Runtime/browser measurement has not been available in this editing session. |
| P2 | P0 | PARTIAL — unverified | Certificate, Wayback timeline and header requests remain independent React Query queries. Within the timeline API, the Wayback snapshot and historical-path CDX requests now start concurrently so one does not wait for the other. Browser verification of progressive rendering/error isolation remains open. |
| P3 | P0 | IMPLEMENTED — unverified | Removed react-force-graph/D3 simulation from the explorer footprint. The default map uses stable category groups, capped initial rows and explicit expansion; table view retains the loaded records. |
| P4 | P0 | IMPLEMENTED — unverified | Wayback preview now presents capture metadata first and mounts a single sandboxed iframe only after the visitor chooses “Load archived page” or selects a historical-path preview. |
| P5 | P1 | IMPLEMENTED — unverified | Removed automatic neighbour replay prefetch entirely. No preload links are inserted during year changes. Reconsider only after real performance measurements. |
| P6 | P1 | PARTIAL — unverified | Removed force-graph physics and bounded the initially rendered footprint by category expansion. Historical-path liveness checks are reduced from 30 to 12, while the UI initially presents eight. A full large-payload/re-render audit remains open. |
| P7 | P1 | IMPLEMENTED — unverified | Removed the fabricated cold-start percentage and unsupported “free host sleeps” assertion. UI now says sources may respond at different times and leaves already available partial results usable. |

### 4.5 Reliability, privacy and release readiness

| ID | Priority | Status | Planned change and acceptance criteria |
|---|---|---|---|
| R1 | P1 | IMPLEMENTED — unverified | Removed routine request logging of path, submitted domain, status and timing. Security middleware now adds only response headers/cache policy; no submitted domains or request payloads are logged there. |
| R2 | P1 | IMPLEMENTED — unverified | Bounded process-local sliding-window limiter state with configurable key cap, expiry pruning, least-recently-used eviction and regression tests for cap, expiry and rate enforcement. |
| R3 | P1 | PARTIAL — unverified | Health API now reports memory versus Supabase configuration and process-local versus persistent cache mode, plus deep health values including not_configured. Actual production environment, CORS, Supabase and deployment health remain unverified. |
| R4 | P2 | IMPLEMENTED — unverified | Replaced the stale missing-PRD reference in AGENTS.md with the actual PRD v2, architecture document and this master plan as sources of truth. |
| R5 | P0 | PLANNED | Complete release verification. Run backend tests, frontend tests, lint, typecheck, production build, Playwright E2E and production smoke checks. Test search, partial failures, graph/list, timeline scrub, archive preview, historical paths, compare, share export and mobile layout. Do not merge or call the product ready until failures are addressed. |

### 4.6 Visual craft and portfolio finish

| ID | Priority | Status | Planned change and acceptance criteria |
|---|---|---|---|
| V1 | P1 | PARTIAL — unverified | Motion is restrained to short control/hover feedback; reduced-motion styles disable it. No new scroll-driven signature interaction was added because the priority is removing visual noise, not adding animation. Browser review remains open. |
| V2 | P2 | IMPLEMENTED — unverified | Deleted AmbientDots, removed the old landing CSS, replaced the force graph and share-card simulations, and removed react-force-graph-2d, d3-force and @types/d3-force from the manifest and pruned lockfile. |
| V3 | P2 | PARTIAL — unverified | Rewrote README and architecture documentation to match the current implementation and limitations. Verified screenshots and a walkthrough remain intentionally pending until browser QA. |
| V4 | P0 | PLANNED | Require visual review of the actual running product. Review 375px, 768px, 1280px and 1920px widths, plus keyboard navigation and 200% zoom. Check every major scroll state on the landing page, not only the first viewport. Fix visual regressions before marking a route complete. |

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

- **C1:** code and regression test committed; execution not verified.
- **C2:** exact URL path preservation is implemented, including case, escaping and meaningful trailing-slash differences; filtering/scoring uses a separate normalized comparison path. Regression test committed; execution not verified.
- **C3:** evidence provenance is exposed in the API model and node details. Descendant-derived root dates are explicitly labelled; legacy cached payloads without provenance remain explicitly unknown instead of being incorrectly defaulted to direct evidence. Regression test committed; execution not verified.
- **C5:** implemented in the Historical paths UI; suggested order is labelled as a heuristic, checked-at time is visible, and per-path ranking reasons can be expanded.
- **C4:** share card preview/export now use the selected timeline year for the count, chart cutoff, category breakdown, filename and share copy; omitted node coverage is disclosed; execution not verified.
- **UX1:** Explorer now mounts a single responsive timeline controller.
- **UX2:** removed automatic Wayback neighbour prefetch and the dual iframe; replay loads on demand.
- **UX5:** removed fake partial progress and unsupported hosting-sleep copy.
- **UI8 / P3:** replaced force-directed canvas graph and removed frozen force-position state with a deterministic category-organised footprint; no D3 settling or continuous ghost pulsing.
- **UX6 / UI9:** renamed Graveyard to Historical paths and rebuilt its content as a compact index.
- **P4 / P5:** Wayback iframe is single-instance and demand-loaded; automatic neighbour prefetch is removed.
- **CI:** the workflow was changed to run on pushes to all branches, but GitHub has returned no Actions runs or status checks for the current head. No test suite is claimed to pass.
- **Browser QA:** no full interactive browser run has been completed against the branch. Review at 375px, 768px, 1280px and 1920px remains a release gate. The live Vercel site is not this draft branch until it is merged and deployed. The currently live Vercel deployment is not yet the redesigned branch.
- **PR:** #1 remains a draft; do not merge until the release gates above are satisfied.

**Implementation update (19 December 2026):** C1–C5 and the core footprint, archive, loading, landing, icon, modal, privacy, rate-limit and compare-state changes are committed to the working branch. The current work remains **unverified** until CI and browser QA run successfully. Do not merge or describe the live site as updated before the draft PR is merged and deployed.


### Additional implementation notes

- Wayback snapshot and historical-path CDX requests now run concurrently; a regression test uses a synchronization barrier to prove both have started before either resolves.
- Compare bars report loading or unavailable per domain instead of displaying an artificial zero while one source is pending or failed.
- The landing page was expanded into distinct evidence, footprint, timeline, archive, comparison and limits sections without fabricated sample metrics.
- The force-graph packages were removed from both package.json and the pruned package-lock dependency tree. The lockfile dependency roots were checked against the manifest; npm install/build remains unexecuted.
- The Superdesign CLI preflight was attempted with npx but timed out because the package registry could not be reached in this environment. The design references informed the manual implementation; the CLI itself was not run.
