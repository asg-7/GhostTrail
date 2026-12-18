# GhostTrail — Agent Instructions (Design-Locked)

1. `GhostTrail_Final_Sprint_PRD.md` and `GhostTrail_PRD_v2.md` are the authoritative sources of truth (`GhostTrail_Final_Sprint_PRD.md` governs all UI/UX tokens, visual rules, and sprints A–E).
2. **Color delta from original PRD v2.0 (MANDATORY):**
   - `Relic` (past/archived/Wayback/historical): **`#D6B27A`** (sepia).
   - `Signal` (present/live/interactive/playhead/primary actions): **`#22D3EE`** (cyan).
   - `Internal` graph bucket moves from amber/yellow to **orange `#FB923C`**.
   - **Violet `#C4B5FD`** is reserved **exclusively** for `Ghost / Legacy` nodes (45–55% opacity, dashed outer ring). Do NOT use violet as a general UI accent.
3. **Centralized CSS variables only:** No hardcoded hex colors scattered across components. All styling reads from `@theme` / `:root` tokens (`colors`, `typography`, `spacing`, `radius`, `borders`, `shadows`, `motion`, `graph`).
4. **Explicit visual prohibitions (REJECT if violated):**
   - No second competing brand accent.
   - No generic purple gradients across the interface.
   - No neon outlines around every panel.
   - No excessive glassmorphism (use `rgba(14,17,23,0.7)` + blur *only* for floating controls over the graph).
   - No unnecessary card grids, constantly moving particles, fake terminal text, decorative technical numbers, random animations, bright glowing graph links, or excessive shadows.
   - No inconsistent visual languages across routes (`/`, `/d/[domain]`, `/compare`, `/about`, Share cards).
5. **Honest data & passive-only rules:**
   - Copy MUST say "first certificate seen", never "created".
   - Never link to a "visit site" button for ghost nodes.
   - Never return `set-cookie` or private headers; enforce SSRF protections on all user-influenced outbound fetches.
6. **Verification rule:** After every sprint/milestone, run lint, typecheck, unit tests, and build, inspect the actual output, fix failures, and report what changed and what passed.
