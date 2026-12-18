# GhostTrail — Architecture

## Overview

```text
Browser (Next.js App Router on Vercel)
  ├── /                       Landing (zero graph/chart JS)
  ├── /d/[domain]             Explorer (TimePreview 42% | FootprintGraph 58% + TimelineBar + Graveyard)
  ├── /compare                Rival Compare (RaceBars + Recharts RaceChart + dual Graphs & Previews)
  └── /d/[domain]/opengraph-image   Edge ImageResponse (cache-only /api/summary, 2.5s timeout)
        │
        │ Direct CORS GET (no Vercel proxy rewrites)
        ▼
FastAPI API (Render free web service)
  ├── /api/certs     ──► crt.sh (streaming ijson) ──► Certspotter fallback ──► dnspython DNS liveness
  ├── /api/timeline  ──► Wayback CDX snapshots + forgotten paths ──► safe_fetch HEAD/GET liveness
  ├── /api/headers   ──► safe_fetch (IP-pinned + SNI + manual redirect validation) ──► stack pills
  ├── /api/summary   ──► Cache-only aggregate for OG images (never triggers upstream scans)
  └── /api/health    ──► Health + optional ?deep=1 Supabase probe
        │
        ▼
Supabase Postgres (`public.scan_cache`, RLS enabled, service-role only)
  └── In-memory LRU (500 entries) + single-flight lock + 30d stale-if-error fallback
```

## Security & Passive-Only Guarantees
- Outbound user-influenced fetches (`headers`, forgotten-page liveness) run exclusively through `app/netsafe.py`: validates public suffix + non-IP hostnames, resolves all A/AAAA records, rejects private/loopback/link-local/CGNAT/metadata ranges, and pins the HTTP(S) connection to the validated IP with `Host` and `sni_hostname`.
- `public_headers` strictly enforces an allowlist and never exposes `set-cookie`.
- Archived Wayback iframes run with `sandbox="allow-same-origin"` and `referrerPolicy="no-referrer"`.
