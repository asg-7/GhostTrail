# GhostTrail

GhostTrail is a public-record digital-archaeology explorer. Enter a domain to inspect the hostnames recorded in public Certificate Transparency logs, pages preserved by the Internet Archive, and selected present-day DNS/HTTP responses.

**Live demo:** https://ghosttrail-one.vercel.app

GhostTrail is designed for investigation and learning without active scanning. It does not brute-force subdomains, scan ports, or probe private endpoints.

## What it shows

- **Domain footprint:** A deterministic, category-organised map of hostnames found in public certificate records. Use category filters, expand groups, or switch to the table for the complete loaded list.
- **Certificate evidence:** First certificate seen, certificate counts and issuers. A first-seen date is not the date a hostname was created. Root-domain dates inherited from subdomain certificates are explicitly marked as inferred.
- **Historical paths:** An index of HTML paths found in public Wayback captures, with the first archived date, a limited current HTTP status check, and direct archive/preview actions. The suggested order is a URL-and-age heuristic, not an importance score.
- **Wayback timeline:** A shared year selector. Archived replay is loaded only when requested, rather than fetching multiple replay frames while the explorer opens.
- **Public stack and headers:** Limited ordinary HTTP header inspection for public technologies and selected security headers. Private headers such as `set-cookie` are never returned.
- **Compare mode:** Compare two different domains on a shared year axis, with cumulative certificate history, side-by-side footprint summaries and archived homepage captures.
- **Share cards:** Export a snapshot that reflects the selected timeline year.

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md), and the active [end-to-end redesign plan](docs/END_TO_END_CHANGELOG.md).

The app uses Next.js App Router + React + TypeScript on the frontend and FastAPI/Python on the backend. React Query loads the certificate, Wayback and headers sources independently. The backend uses Supabase when configured, with an in-memory LRU fallback.

## Local development

### Requirements

- Python 3.11+
- Node.js 20+ and npm

### Backend

```bash
cd backend
python -m venv .venv
# Windows PowerShell: .venv\\Scripts\\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

## Configuration

### Backend environment

See [backend/.env.example](backend/.env.example). Relevant settings:

| Variable | Purpose |
|---|---|
| `ALLOWED_ORIGINS` | Comma-separated CORS allowlist |
| `ALLOW_VERCEL_PREVIEWS` | Allow GhostTrail Vercel preview origins |
| `SITE_URL` | Site URL used in the backend User-Agent |
| `SUPABASE_URL` | Optional persistent cache project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key for Supabase cache access |
| `DNS_CHECK_ENABLED` | Enable public DNS liveness checks |
| `MAX_NODES` | Maximum number of non-root host nodes returned |
| `TRUST_PROXY` | Honour the first X-Forwarded-For hop when deployed behind a trusted proxy |

### Frontend environment

See [frontend/.env.example](frontend/.env.example).

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | FastAPI API base URL |
| `NEXT_PUBLIC_SITE_URL` | Canonical URL for share links and metadata |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Optional real contact address. When unset, the About page links to GitHub Issues. |

## Deployment outline

1. **Supabase:** create a project and apply `supabase/schema.sql` if persistent cache storage is required.
2. **Render:** deploy the backend from `render.yaml`; configure the CORS origin, site URL and optional Supabase credentials.
3. **Vercel:** deploy `frontend` and set the API base URL and canonical site URL.
4. **Health:** verify `/api/health` after deployment and inspect the returned storage/cache state. A process-local cache is not durable across restarts or multiple instances.

## Data limits and interpretation

- Certificate Transparency coverage became widespread after 2013; older history may be missing.
- Wildcard certificates do not reveal every hostname below the wildcard.
- Certificate records do not prove that a hostname was actively used.
- Current DNS and HTTP responses vary by resolver, region, site policy and time.
- Historical-path liveness checks cover a capped set of candidates, not every archived URL.
- Large domains are capped by upstream row and response/node limits. The UI reports omitted counts rather than implying the visible map is exhaustive.

## Privacy and passive-use boundaries

- No port scanning, brute-forcing, credential testing or private-endpoint probing.
- Public domains submitted to the API are not included in routine request logs.
- The in-memory rate limiter is process-local and bounded; use an external/shared limiter for multi-instance enforcement if required.
- Do not treat GhostTrail output as a security assessment or authoritative inventory.
