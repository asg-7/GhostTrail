# GhostTrail — Architecture

## Runtime overview

```text
Browser (Next.js App Router on Vercel)
  ├── /                         Editorial landing page + ScrollFieldCanvas formation sequence
  ├── /d/[domain]               Explorer
  │     ├── one responsive timeline controller + bounded LRU ArchiveCache (max 24 entries)
  │     ├── Obsidian Brain deterministic neural/cluster canvas + sortable Table view
  │     ├── ready-when-selected single persistent Wayback replay iframe + adjacent prefetch (max 2)
  │     └── Historical paths & ordered redirect-chain inspector
  ├── /compare                  Shared year axis, chart, two Obsidian Brains and archive previews
  ├── /about                    Methodology, sources and limitations
  └── /d/[domain]/opengraph-image  Cache-only share image
        │
        │ Direct CORS GET (no Vercel API proxy)
        ▼
FastAPI API (Vercel / Render)
  ├── /api/certs     ──► crt.sh / Certspotter ──► optional DNS liveness
  ├── /api/timeline  ──► Wayback CDX ──► capped historical-path & same-domain redirect checks
  ├── /api/headers   ──► safe_fetch public header inspection
  ├── /api/summary   ──► cache-only aggregate for OG images
  └── /api/health    ──► health + optional Supabase connectivity probe
        │
        ├── Supabase Postgres (persistent cache when configured)
        └── bounded in-memory LRU fallback (process-local, not durable)
```

## Frontend behaviour

- Certificate, timeline and header data are fetched independently with React Query and timed client-side (`useScan`).
- The explorer mounts one responsive TimelineBar controller so playback and live announcements are not duplicated.
- The Obsidian Brain (`FootprintGraph`) renders a deterministic five-cluster spatial constellation on HTML5 Canvas with curved parent/hub relationships, pan/zoom/reset, cluster focus isolation, hover provenance preview and full Table fallback—with zero continuous physics jitter.
- `TimePreview` reuses a single persistent sandboxed iframe and renders immediately once a snapshot is selected, using `archiveCache` (bounded 24-entry LRU) and bounded adjacent `<link rel="prefetch">` hints (max 2) so revisiting dates avoids redundant reloads.
- `GraveyardEntry` includes an expandable Path & Redirect Inspector displaying ordered same-domain redirect hops, `final_url`, `chain_complete` boundary notes and heuristic basis.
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
