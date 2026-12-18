# GhostTrail — Architecture

## Runtime overview

```text
Browser (Next.js App Router on Vercel)
  ├── /                         Editorial landing page (search-first, no demo records)
  ├── /d/[domain]               Explorer
  │     ├── one responsive timeline controller
  │     ├── deterministic category-organised footprint map / table
  │     ├── demand-loaded single Wayback replay iframe
  │     └── Historical paths index
  ├── /compare                  Shared year axis, chart, two footprint maps and archive previews
  ├── /about                    Methodology, sources and limitations
  └── /d/[domain]/opengraph-image  Cache-only share image
        │
        │ Direct CORS GET (no Vercel API proxy)
        ▼
FastAPI API (Render)
  ├── /api/certs     ──► crt.sh / Certspotter ──► optional DNS liveness
  ├── /api/timeline  ──► Wayback CDX ──► capped historical-path liveness checks
  ├── /api/headers   ──► safe_fetch public header inspection
  ├── /api/summary   ──► cache-only aggregate for OG images
  └── /api/health    ──► health + optional Supabase connectivity probe
        │
        ├── Supabase Postgres (persistent cache when configured)
        └── bounded in-memory LRU fallback (process-local, not durable)
```

## Frontend behaviour

- Certificate, timeline and header data are fetched independently with React Query.
- The explorer mounts one responsive TimelineBar controller so playback and live announcements are not duplicated.
- The footprint map uses stable category groups rather than a force simulation. It caps the first visible names per group and reveals more on demand; table mode retains access to the loaded result set.
- Wayback replay is not loaded on initial explorer render. The user requests a replay explicitly, and the preview mounts one sandboxed iframe. Automatic neighbour replay prefetch is disabled.
- The selected year is reflected in the explorer URL and in share-card output.
- Modal/drawer surfaces share Escape handling, focus containment and focus restoration.

## Backend data sources

- Certificate Transparency records: crt.sh with Certspotter fallback.
- Web history: Internet Archive CDX records and archived replay URLs.
- Present-day evidence: public DNS and limited ordinary HTTP requests.
- The backend does not perform port scans, brute-force subdomains or probe authenticated/private endpoints.

## Security and privacy

- User-influenced outbound fetches run through `app/netsafe.py`, which validates public hostnames, resolves and validates target IPs, and pins outbound HTTP connections.
- Public response headers are allowlisted; private headers such as `set-cookie` are never returned.
- Wayback iframes use a sandbox and `no-referrer` policy.
- Routine API middleware does not log requested domains or query values.
- In-memory sliding-window limiter key storage is bounded. The limiter is process-local, not a shared distributed limit.

## Cache behaviour

- Supabase persistence is optional and must be explicitly configured.
- The in-memory LRU cache is bounded to 500 entries. It is a fallback and does not survive process restart.
- The API can continue with in-memory cache fallback when Supabase reads/writes fail; this is degraded persistence, not durable operation.
- Health output should be checked after deploy to confirm actual persistence/connectivity. Never assume production environment variables are present merely because deployment files define them.
