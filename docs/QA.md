# GhostTrail — QA & Verification Record

## Automated Verification

| Check | Scope | Status |
|---|---|---|
| `ruff check backend` | Backend lint & formatting rules | Verified after M1–M3 |
| `pytest -q backend` | Domain validation (40+ cases), classify (30+ cases), certs streaming/cap/fallback, timeline/CDX, headers allowlist, SSRF suite (private IPs, redirects, DNS rebinding pinning), cache, rate limiting | Verified (157 tests) |
| `npm run lint` | Frontend ESLint (`eslint-config-next` + TypeScript) | Verified in Sprint E |
| `npx tsc --noEmit` | Strict TypeScript check (`"strict": true`, zero `any`) | Verified in Sprint E |
| `npm test` | Vitest + Testing Library unit tests (domain, year helpers, Landing, StackPills, TimelineBar playback, NodeDrawer ghost rules, TimePreview, NodeTable, Graveyard, ShareCard, RaceBars, HeadToHead, CompareShareCard) | Verified in Sprint E |
| `npm run build` | Next.js production bundle & Edge OG routes | Verified in Sprint E |
| `npx playwright test` | Mocked E2E scenarios 1–8 (Chromium + WebKit share PNG download) | Executed in Sprint E |

## Visual Prohibition & Accessibility Audit
- Centralized CSS variables in `frontend/src/app/globals.css` (`--bg: #07080C`, `--surface: #0E1117`, `--signal: #22D3EE`, `--relic: #D6B27A`, `--bucket-internal: #FB923C`, `--bucket-ghost: #C4B5FD`).
- Zero hardcoded hex colors in `src/components/**` and `src/app/**` (canvas/SVG/OG import from `src/lib/colors.ts`).
- `violet` (`#C4B5FD`) reserved exclusively for `Ghost / Legacy` nodes.
- `prefers-reduced-motion` disables ambient dots, autoplay, node appear animations, counter tweens, crossfades, and ghost flicker.
- Accessible `NodeTable` parity (`role="tablist"`), `aria-valuetext`, throttled `aria-live="polite"` year announcements, and `>= 44px` mobile touch targets.

## Manual Release Matrix (Production Smoke Checklist)
- [ ] Desktop Chrome / Firefox / Safari PNG share export
- [ ] iOS Safari PNG share export & mobile bottom-sheet drawer
- [ ] Zero-cert domain empty state
- [ ] Large domain (> 5,000 names) truncation & omitted-subdomains chip
- [ ] Wildcard DNS domain (`dns_wildcard: true` chip)
- [ ] Live smoke test on `swiggy.com`, `github.com`, and `/compare?a=swiggy.com&b=zomato.com` after Render/Vercel deploy
