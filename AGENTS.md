# GhostTrail — Agent Instructions

## Sources of truth

- `GhostTrail_PRD_v2.md` is the product and data-contract reference.
- `docs/END_TO_END_CHANGELOG.md` is the active redesign plan and current change register. Where visual or interaction guidance conflicts with the original PRD, follow the newer redesign plan while preserving the PRD's product and data-safety requirements.
- `docs/ARCHITECTURE.md` documents the implemented runtime architecture. Keep it updated when implementation changes.
- Do not reference `GhostTrail_Final_Sprint_PRD.md`; that file is not present in the repository.

## Product and safety rules

1. GhostTrail uses public Certificate Transparency, public Wayback records, public DNS and limited ordinary HTTP checks. No port scanning, subdomain brute-forcing, credential guessing or probing private/authenticated endpoints.
2. Certificate dates mean **first certificate seen**. They are not hostname creation dates.
3. Distinguish direct evidence from inferred evidence, missing data from failed sources, stale data from fresh data, and unchecked pages from failed checks.
4. Never expose private headers such as `set-cookie`. Keep SSRF protections on every user-influenced outbound request.
5. Keep the selected year consistent across the timeline, graph, archive preview, URL and exports.

## Visual system

- The current direction is an editorial archive crossed with a precise investigative instrument: restrained, readable, information-led and responsive.
- Semantic colour: cyan for live/present, muted warm archive tone for historical, violet only for Ghost/Legacy evidence. Use neutrals for ordinary UI.
- Prefer text labels over icons. Use the existing lucide-react package only for recognisable actions where an icon materially improves comprehension. Never add icon packs, emoji, decorative glyphs or icon-only controls without accessible names.
- Avoid generic gradients, glow-heavy panels, particles, decorative technical numbers, fake terminal motifs, unnecessary cards, badge walls, and repeated card grids.
- Keep motion purposeful, short, interruptible and disabled under `prefers-reduced-motion`. Never delay content for an entrance animation.
- The footprint view must remain deterministic and readable without force simulation. Historical paths must be presented as a clear archive index, not a cemetery-themed feature.

## Implementation and verification

- Preserve working product behaviour and URL compatibility unless a change explicitly requires otherwise.
- Trace imports before removing a component. Add regression tests for correctness and interaction changes.
- After a milestone, run backend tests, frontend tests, lint, typecheck and production build. Inspect actual browser output at 375px, 768px, 1280px and 1920px.
- Never report a test, build, deployment or visual QA result that has not actually completed.
- Update `docs/END_TO_END_CHANGELOG.md` with implementation status, changed files, commit and verification result.
