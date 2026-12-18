# GhostTrail

An interactive, zero-login passive OSINT **"digital archaeology"** explorer. Drop in any public domain and watch its Certificate Transparency subdomain footprint and its Internet Archive Wayback Machine homepage history evolve together.

Try GhostTrail live → https://ghosttrail-one.vercel.app

> **Core Aesthetic:** *The past is warm (`#D6B27A` Relic). The present is cool (`#22D3EE` Signal). The vanished leaves a ghost (`#C4B5FD`).*

---

## Features

- **Force-Directed Footprint Graph** (`react-force-graph-2d`): Maps public CT subdomains into Customer-Facing, Internal/Staging, API/Infra/Mail, Ghost/Legacy (no longer resolving in public DNS), and Unclassified buckets. Layouts freeze after settling so scrubbing the year slider never causes nodes to jump.
- **Synchronized Time-Travel Preview**: Dual-iframe crossfading Wayback Machine homepage viewer driven by a shared Relic-to-Signal year slider with snapshot ticks and a subdomain density sparkline.
- **The Graveyard**: Surfaces notable historical HTML paths from Wayback captures alongside their live passive HTTP status (`Gone 404`, `Redirected`, `Alive`, `Blocked`), with one-click jump into the Time Machine.
- **Stack & Security Header Inspection**: Passive single-request header fingerprinting (`Cloudflare`, `Vercel`, `nginx`, etc.) and security header presence indicators (`HSTS`, `CSP`, `XFO`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`) without exposing `set-cookie`.
- **Then-vs-Now Share Cards & Edge OG Images**: Export crisp `1200×630` or `1080×1350` PNG summary cards and cache-only Open Graph preview images.
- **Rival Compare Mode (`/compare`)**: Watch two domains race year by year with synchronized counters, Recharts cumulative lines, dual footprint graphs, and side-by-side archives.

---

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md).

---

## Local Development (< 5 minutes)

### Prerequisites
- Python 3.11+ (3.12 in Docker)
- Node.js 20+ & npm

### 1. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1  (or source .venv/bin/activate on macOS/Linux)
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

*(Supabase is optional locally; the backend falls back cleanly to an in-memory LRU cache.)*

### 2. Frontend (Next.js)

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Environment Variables

### Backend (`backend/.env.example`)
| Variable | Default | Purpose |
|---|---|---|
| `ALLOWED_ORIGINS` | `http://localhost:3000` | Comma-separated CORS allowlist |
| `ALLOW_VERCEL_PREVIEWS` | `false` | Allow `https://ghosttrail-*.vercel.app` origins |
| `SITE_URL` | `http://localhost:3000` | Used in outbound `User-Agent` |
| `SUPABASE_URL` | — | Optional Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | — | Optional service role key (server-side only) |
| `DNS_CHECK_ENABLED` | `true` | Enable Ghost/Legacy public DNS checks |
| `CRTSH_PG_ENABLED` | `false` | Optional experimental Postgres fallback |
| `DOMAIN_BLOCKLIST` | — | Comma-separated registrable domains to block |
| `TRUST_PROXY` | `false` | Honor `X-Forwarded-For` first hop (set `true` on Render) |
| `MAX_NODES` | `600` | Maximum non-root graph nodes returned |

### Frontend (`frontend/.env.example`)
| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8000` | FastAPI backend URL |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Canonical site URL for share links & OG |
| `NEXT_PUBLIC_CONTACT_EMAIL` | `hello@ghosttrail.example` | Takedown / contact address on `/about` |

---

## Deployment

1. **Supabase**: Create a free project and execute `supabase/schema.sql` (RLS enabled, no public policies).
2. **Render**: Deploy from `render.yaml` (`rootDir: backend`, `Dockerfile`) and set `ALLOWED_ORIGINS`, `SITE_URL`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`.
3. **Vercel**: Import `frontend` as root directory, set `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_SITE_URL`, and deploy.
4. **GitHub Actions**: Set repository variable `BACKEND_URL` for `.github/workflows/keepalive.yml`.

---

## Passive-Only Design & Limits

- **No active scanning**: No port scanning, subdomain brute-forcing, or probing private endpoints.
- **Honest dates**: Subdomain dates indicate the **first certificate seen** in public CT logs — not necessarily when a subdomain was created (CT logs became common after ~2013).
- **Wildcard & truncation limits**: Wildcard certificates (`*.example.com`) hide individual hostnames; very large domains are capped at 150,000 cert rows / 600 drawn nodes.
- **Attribution**: Certificate data from [crt.sh](https://crt.sh) / Certificate Transparency (with Certspotter fallback); web archives from the [Internet Archive Wayback Machine](https://web.archive.org).
