# GhostTrail — Product Requirements Document (Agent-Ready Build Spec)

**Version:** 2.0 (agent-ready) · **Owner:** Anubhav Sengupta (`asg-7`) · **Status:** Ready to build

> **Tagline:** An interactive OSINT "digital archaeology" explorer. Drop in any public domain and watch its infrastructure and its homepage history evolve together.

---

## 0. How to use this document (instructions for the AI coding agent)

You are building GhostTrail end to end from this document. Read all of it once before writing code.

1. **This document is the source of truth.** Requirement IDs look like `GT-FR-12` (functional) and `GT-NFR-3` (non-functional). Keywords MUST / SHOULD / MAY follow RFC 2119.
2. **Build in the order of §17 (Milestones).** Finish each milestone, run its checks, and fix failures before moving on. Do not skip ahead.
3. **Never invent endpoints, URLs, or library APIs.** Every external endpoint used is listed in §6. If something is marked **VERIFY**, make one live request (or read the library's types) to confirm the shape, and isolate the uncertainty behind the adapter described in the spec.
4. **Do not ask questions.** Where the spec is silent, use the defaults in §18 (Decision Log). Record any new assumption you make in `docs/ASSUMPTIONS.md`.
5. **Stay in scope.** No login, no payments, no active scanning, no features beyond this document. The out-of-scope list (§2.4) is binding.
6. **Types first.** The data contracts in §5 are canonical. TypeScript types and Pydantic models MUST mirror them field for field (JSON is `snake_case` end to end; do not transform case).
7. **Quality bar:** strict TypeScript (`"strict": true`, no `any`), `ruff` clean Python with type hints, tests per §14, and a README that lets a stranger run everything locally in under 5 minutes.
8. **Zero-budget constraint:** everything must run on free tiers (Vercel Hobby, Render free web service, Supabase free). No paid APIs, no API keys for data sources.

---

## 1. Product overview

### 1.1 Problem
Passive-recon tools (`crt.sh`, the Wayback Machine, HTTP header checkers) return walls of raw JSON or terminal text. Curious people and builders cannot easily see how a website grew over time or what public footprint it leaves behind.

### 1.2 Solution
A zero-login, dark-mode web app. The user types any public domain and gets three synchronized things:

1. A **force-directed footprint graph** (Obsidian-style) of every subdomain seen in public Certificate Transparency logs, color-coded into buckets.
2. A **Time-Travel preview** of the homepage from the Wayback Machine, driven by a shared **year slider**. As the slider moves, subdomains appear on the graph in the year their first certificate was issued.
3. A **Graveyard** of pages that used to exist (from Wayback) with their current status, plus **stack badges** read from public HTTP response headers.

A one-click **"Then vs. Now" share card** (PNG) and a **Rival Compare** mode (two domains racing) make it shareable.

### 1.3 Personas
| Persona | Goal | Key need |
|---|---|---|
| **Curious Cara** (student/tech enthusiast) | "How big was Swiggy's footprint in 2016 vs now?" | Zero friction, beautiful, instantly understandable |
| **Builder Bhavesh** (junior dev/product person) | Study competitors' public stack and history | Stack pills, forgotten pages, compare mode |
| **OSINT Olivia** (beginner security learner) | Learn passive recon without a terminal | Honest data labels, links to raw sources (crt.sh) |
| **LinkedIn Larry** (viewer of shared posts) | Opens a shared link on mobile | Fast load, OG preview image, works on phone |

### 1.4 Success metrics (measurable)
| Metric | Target |
|---|---|
| Cached scan: time from page load to first meaningful paint of data (pills or slider) | < 1 s on broadband |
| Cached scan: graph interactive | < 1.5 s after data arrives for ≤ 500 nodes |
| Uncached scan: first panel (headers or timeline) visible | < 8 s typical; slow upstreams never block other panels |
| Mandatory logins | 0 |
| Share card export success rate (Chrome, Safari, Firefox, iOS Safari, Android Chrome) | 100% in manual test matrix |
| Lighthouse (mobile) on landing page | Performance ≥ 90, Accessibility ≥ 95 |

---

## 2. Scope

### 2.1 In scope (v1, all fully specified here)
- Landing page, explorer page, compare page, about/ethics page
- Dual-layer explorer (graph + time-travel + shared slider)
- Graveyard of forgotten pages with live status check
- Stack and header badges
- Then-vs-Now share card (PNG), Open Graph preview images for shared links
- **Rival Compare mode** (promoted from stretch to v1)
- Backend (FastAPI) with caching (Supabase Postgres) and graceful degradation

### 2.2 Principles
1. **Passive only.** Public logs, public archives, and one ordinary request per site. No port scanning, brute forcing, credential testing, or probing of private endpoints.
2. **Honest data labeling.** A first certificate date is *not* a birth date of a subdomain. Copy MUST say "first certificate seen", never "created".
3. **Progressive loading.** Each data source loads independently; one slow source never blocks the others.
4. **Share-first.** Every state has a URL; every result is one click from a shareable image.
5. **Zero login. Zero cookies** (beyond what the host platform sets).

### 2.3 Primary user stories
- As a visitor I enter `swiggy.com` and within seconds see the graph and slider.
- As a visitor I drag the year slider and see the homepage snapshot and the graph change together.
- As a visitor I click a node and see its first certificate year, issuer, and a link to crt.sh.
- As a visitor I click "Share" and download a "Then vs. Now" PNG that I can post.
- As a visitor I open `/compare?a=swiggy.com&b=zomato.com` and watch both footprints race.
- As a visitor I paste a bad input (`http://localhost:3000`, `192.168.1.1`) and get a clear, friendly rejection.

### 2.4 Out of scope (binding)
Active vulnerability scanning, subdomain brute-forcing, port scanning; accounts or saved workspaces; paid enrichment APIs; storing user IPs; screenshots-as-a-service; WHOIS/ownership attribution; any content from private or authenticated areas.

---

## 3. Tech stack

| Layer | Choice |
|---|---|
| Frontend framework | **Next.js (latest stable, App Router)**, React, **TypeScript (strict)** |
| Styling | **Tailwind CSS** (latest stable), CSS variables for design tokens |
| Graph | **`react-force-graph-2d`** (loaded with `next/dynamic`, `ssr: false`) |
| State | **zustand** (UI state) + **@tanstack/react-query v5** (server state) |
| Charts (compare) | **recharts** |
| Share image | **`html-to-image`** (`toPng`) for client export; **`next/og`** `ImageResponse` for OG images |
| Icons / fonts | `lucide-react`; `next/font` with **Inter** (UI) and **JetBrains Mono** (domains, numbers) |
| Backend | **Python 3.12**, **FastAPI**, **uvicorn**, **httpx** (async), **pydantic v2**, **dnspython** (async resolver), **tldextract** (bundled suffix snapshot, no network), **ijson** (streaming JSON), **slowapi** (rate limiting), **supabase-py** (or `httpx` to PostgREST) |
| Tooling | `pytest`, `pytest-asyncio`, `respx` (HTTP mocking), `ruff`; frontend: `vitest`, `@testing-library/react`, `playwright` |
| Frontend host | **Vercel (Hobby)** |
| Backend host | **Render free web service** (Docker or native Python) |
| Database / cache | **Supabase free (Postgres)** |

Pin exact versions in lockfiles (`package-lock.json` or `pnpm-lock.yaml`, `requirements.txt` with hashes optional). Use the latest stable majors at build time.

---

## 4. Repository layout (monorepo)

```
ghosttrail/
├─ README.md
├─ docs/
│  ├─ ASSUMPTIONS.md
│  └─ ARCHITECTURE.md
├─ .github/workflows/
│  ├─ ci.yml                 # lint + tests for both apps
│  └─ keepalive.yml          # pings backend /api/health every 10 min
├─ render.yaml               # Render blueprint for backend
├─ supabase/
│  └─ schema.sql             # table + index + RLS (see §6.8)
├─ backend/
│  ├─ pyproject.toml / requirements.txt
│  ├─ Dockerfile
│  ├─ .env.example
│  ├─ app/
│  │  ├─ main.py             # FastAPI app, CORS, routers, lifespan
│  │  ├─ config.py           # pydantic-settings
│  │  ├─ models.py           # Pydantic models (mirror §5)
│  │  ├─ errors.py           # ApiError + handlers
│  │  ├─ domain.py           # normalize_domain / validation
│  │  ├─ netsafe.py          # SSRF-safe fetch
│  │  ├─ cache.py            # Supabase cache + in-memory fallback + single-flight
│  │  ├─ ratelimit.py
│  │  ├─ classify.py         # bucket keyword lists + classify()
│  │  ├─ sources/
│  │  │  ├─ crtsh.py         # primary CT source
│  │  │  ├─ certspotter.py   # fallback CT source
│  │  │  ├─ crtsh_pg.py      # optional 2nd fallback (public Postgres)
│  │  │  └─ wayback.py       # CDX adapter
│  │  ├─ services/
│  │  │  ├─ certs.py  timeline.py  headers.py  summary.py
│  │  └─ routers/
│  │     ├─ certs.py  timeline.py  headers.py  summary.py  health.py
│  └─ tests/                 # unit + integration (respx fixtures in tests/fixtures/)
└─ frontend/
   ├─ package.json  next.config.ts  tailwind config  tsconfig.json
   ├─ .env.example
   ├─ public/  (favicon, og-fallback.png)
   ├─ src/
   │  ├─ app/
   │  │  ├─ layout.tsx  globals.css  page.tsx            # landing
   │  │  ├─ d/[domain]/page.tsx                          # explorer
   │  │  ├─ d/[domain]/opengraph-image.tsx               # OG image (cache-only data)
   │  │  ├─ compare/page.tsx                             # ?a=&b=
   │  │  ├─ about/page.tsx
   │  │  └─ not-found.tsx  error.tsx
   │  ├─ components/
   │  │  ├─ search/SearchBar.tsx  ExampleChips.tsx
   │  │  ├─ explorer/ExplorerShell.tsx  StackPills.tsx  TimelineBar.tsx
   │  │  │             TimePreview.tsx  FootprintGraph.tsx  GraphLegend.tsx
   │  │  │             NodeDrawer.tsx  NodeTable.tsx  Graveyard.tsx
   │  │  ├─ share/ShareButton.tsx  ShareModal.tsx  ShareCard.tsx  CompareShareCard.tsx
   │  │  ├─ compare/CompareShell.tsx  RaceChart.tsx  RaceBars.tsx  HeadToHead.tsx
   │  │  └─ ui/ (Button, Chip, Skeleton, Toast, Tooltip, StatusBadge, Banner)
   │  ├─ lib/ api.ts  types.ts  domain.ts  year.ts  colors.ts  format.ts  share.ts
   │  ├─ store/ explorerStore.ts
   │  └─ hooks/ useScan.ts  usePlayback.ts  useResizeObserver.ts  useReducedMotion.ts
   └─ tests/ (vitest) e2e/ (playwright)
```

---

## 5. Canonical data contracts

JSON is `snake_case`. Timestamps are ISO-8601 UTC strings. Dates without time are `YYYY-MM-DD`. Years are integers.

### 5.1 Shared
```ts
export type Bucket =
  | "root"
  | "customer"   // Customer-Facing
  | "internal"   // Internal / Staging
  | "infra"      // API / Infra / Mail
  | "ghost"      // Ghost / Legacy
  | "other";     // Unclassified

export interface DomainInfo {
  input: string;        // exactly what the user typed
  host: string;         // normalized ASCII (punycode) host used for queries, e.g. "swiggy.com"
  registrable: string;  // eTLD+1, e.g. "swiggy.com"
  display: string;      // Unicode form for display
}

export interface CacheMeta {
  hit: boolean;
  fetched_at: string;   // ISO
  expires_at: string;   // ISO
  stale: boolean;       // true when served after expiry because upstream failed
}

export interface ApiErrorBody {
  error: {
    code:
      | "INVALID_DOMAIN" | "BLOCKED_DOMAIN" | "RATE_LIMITED"
      | "UPSTREAM_TIMEOUT" | "UPSTREAM_UNAVAILABLE" | "UPSTREAM_BAD_DATA"
      | "NOT_CACHED" | "INTERNAL";
    message: string;      // human-friendly, safe to show
    retry_after_s?: number;
    detail?: string;      // developer detail; not shown by default in UI
  };
}
```

### 5.2 `GET /api/certs` → `CertsResponse`
```ts
export interface CertNode {
  id: string;                    // = fqdn (unique)
  fqdn: string;                  // "api.eu.swiggy.com" or the root host
  label: string;                 // part left of the root host: "api.eu" ("@" for root)
  parent: string | null;         // fqdn of nearest existing ancestor node; null only for root
  bucket: Bucket;
  first_seen: string;            // YYYY-MM-DD, min(not_before) across certs naming this host
  first_seen_year: number;
  last_not_after: string;        // YYYY-MM-DD, max(not_after)
  cert_count: number;            // certificates naming this host (post-dedup, see §6.3)
  issuers: string[];             // up to 3 most frequent issuer display names
  resolves: boolean | null;      // null = unknown/not checked
  status: "active" | "ghost" | "unknown";
  first_cert_id: number | null;  // crt.sh id of the earliest cert (for deep link), if source=crtsh
  has_wildcard_cert: boolean;    // a "*.fqdn" cert exists
}

export interface CertsResponse {
  domain: DomainInfo;
  generated_at: string;
  source: "crtsh" | "certspotter" | "crtsh_pg";
  truncated: boolean;            // true if row cap hit (see §6.3)
  total_certs_seen: number;
  total_names_seen: number;      // distinct valid hostnames before node cap
  dns_wildcard: boolean;         // domain has wildcard DNS; ghost detection disabled
  years: { first: number | null; last: number };   // first = earliest first_seen_year; last = current UTC year
  summary: {
    total_subdomains: number;    // excludes root; counts only nodes[] (after cap) + omitted
    by_bucket: Record<Exclude<Bucket,"root">, number>;
    cumulative_by_year: { year: number; count: number }[]; // includes every year from years.first..years.last
    top_issuers: { name: string; count: number }[];        // up to 6
    wildcard_hosts: string[];                              // hosts with "*.host" certs (up to 20)
  };
  nodes: CertNode[];             // root first, then by first_seen asc; max 601 (root + 600)
  omitted: { count: number; by_bucket: Record<string, number> };  // nodes dropped by cap
  cache: CacheMeta;
}
```

### 5.3 `GET /api/timeline` → `TimelineResponse`
```ts
export interface Snapshot {
  year: number;
  timestamp: string;     // Wayback 14-digit "YYYYMMDDhhmmss"
  original: string;      // original URL as archived (e.g. "http://www.swiggy.com:80/")
  statuscode: 200;
  replay_url: string;    // https://web.archive.org/web/{timestamp}if_/{original}  (iframe-friendly)
  archive_url: string;   // https://web.archive.org/web/{timestamp}/{original}     (open in new tab)
}

export type PageState = "alive" | "redirected" | "gone" | "blocked" | "error";

export interface ForgottenPage {
  path: string;                 // "/careers"
  url: string;                  // https://{host}/careers
  first_seen: string;           // YYYY-MM-DD (earliest archived 200 HTML capture)
  first_seen_year: number;
  wayback_timestamp: string;    // 14-digit of that capture
  archive_url: string;          // https://web.archive.org/web/{timestamp}/{original}
  replay_url: string;           // .../web/{timestamp}if_/{original}
  score: number;                // interestingness (see §6.4)
  current: {
    state: PageState;
    status: number | null;
    location: string | null;    // redirect target (absolute), if redirected
    checked_at: string;
  } | null;                     // null if not checked (beyond the check cap)
}

export interface TimelineResponse {
  domain: DomainInfo;
  generated_at: string;
  years: { first: number | null; last: number };      // first = earliest snapshot year
  snapshots: Snapshot[];                              // ascending by year, max one per year
  forgotten_pages: ForgottenPage[];                   // max 40, sorted by score desc
  stats: { html_paths_seen: number; paths_checked: number };
  cache: CacheMeta;
}
```

### 5.4 `GET /api/headers` → `HeadersResponse`
```ts
export interface StackPill {
  id: string;                    // e.g. "cloudflare"
  label: string;                 // "Cloudflare"
  category: "cdn" | "server" | "hosting" | "framework" | "cms" | "platform";
  evidence: string;              // e.g. "header cf-ray present"
}
export interface HeadersResponse {
  domain: DomainInfo;
  generated_at: string;
  reachable: boolean;
  final_url: string | null;
  redirect_chain: { url: string; status: number }[];   // max 5 hops
  status: number | null;
  http_version: string | null;   // "HTTP/2"
  response_ms: number | null;
  pills: StackPill[];
  security_headers: {            // presence only, never values of sensitive headers
    hsts: boolean; csp: boolean; x_frame_options: boolean;
    x_content_type_options: boolean; referrer_policy: boolean; permissions_policy: boolean;
  };
  public_headers: Record<string, string>;   // allowlisted only (see §6.5); NEVER set-cookie
  cache: CacheMeta;
}
```

### 5.5 `GET /api/summary` → `SummaryResponse` (cache-only, used for OG images)
```ts
export interface SummaryResponse {
  domain: DomainInfo;
  first_cert_year: number | null;
  first_snapshot_year: number | null;
  subdomains_then: number | null;   // cumulative count at first_cert_year
  subdomains_now: number | null;
  by_bucket: Record<string, number> | null;
  stack_labels: string[];           // up to 4 pill labels
  generated_at: string;
}
```
Returns `404 NOT_CACHED` if neither certs nor timeline is cached. **Never triggers upstream calls.**

### 5.6 `GET /api/health`
`{"status":"ok","time":"<iso>","version":"<git sha or semver>"}`. With `?deep=1` additionally `{"cache":"ok"|"degraded"}` after one trivial Supabase read.

---

## 6. Backend specification (FastAPI)

### 6.1 External data sources (all free, no keys)

| Purpose | Endpoint | Notes |
|---|---|---|
| CT logs (primary) | `GET https://crt.sh/?q=%25.{host}&output=json` | `%25` is the URL-encoded `%`. Response is a JSON array of rows with (at least) `id`, `issuer_name`, `common_name`, `name_value` (newline-separated SANs), `not_before`, `not_after`, `entry_timestamp`. Timestamps have no timezone: treat as UTC. Known to be slow, to return 5xx/timeouts under load, and to return very large bodies for big domains. |
| CT logs (fallback 1) | `GET https://api.certspotter.com/v1/issuances?domain={host}&include_subdomains=true&expand=dns_names&expand=issuer` | Unauthenticated tier is rate limited (low hundreds/hour). Paginate with `&after={last_id}` until an empty page or the row cap. **VERIFY** the shape with one live call; map `dns_names`, `not_before`, `not_after`, `issuer.friendly_name` (fall back to `issuer.name`), `id`. |
| CT logs (fallback 2, optional, feature flag `CRTSH_PG_ENABLED`, default `false`) | Public read-only Postgres `crt.sh:5432`, db `certwatch`, user `guest` | Use only if both HTTP sources fail. Query the `certificate_and_identities` view by identity with a short statement timeout (≤ 25 s). Treat as experimental; must never block the request beyond its timeout. |
| Wayback snapshots | `GET https://web.archive.org/cdx/search/cdx` | Parameters in §6.4. Use generous timeouts (connect 10 s, read 55 s). Do **not** use the legacy `/wayback/available` endpoint. |
| Replay (client iframe) | `https://web.archive.org/web/{timestamp}if_/{original}` | `if_` returns the page without the Wayback toolbar. |
| Header probe | `https://{host}/` (then `http://{host}/` if HTTPS connect fails) | Only via the SSRF-safe client (§6.6). |
| Page liveness | `https://{host}{path}` | Only via the SSRF-safe client; max 30 paths, concurrency 6. |
| DNS liveness | Public recursive resolvers `1.1.1.1`, `8.8.8.8` via dnspython | A/AAAA/CNAME lookups of names already public in CT logs. |

Every outbound request MUST send `User-Agent: GhostTrail/2.0 (+{SITE_URL}/about; passive-osint-demo)`.

### 6.2 Domain normalization and validation (`domain.py`)

`normalize_domain(raw: str) -> DomainInfo` MUST:

1. Trim; lowercase; strip a leading scheme (`^[a-z][a-z0-9+.-]*://`); cut at the first of `/ ? #`; drop userinfo (`user@`); drop `:port`; drop trailing dot.
2. Strip a single leading `www.` (users mean the site, and `%.www.x.com` returns almost nothing).
3. If any non-ASCII: IDNA-encode (`idna` codec) for `host`; keep the Unicode form in `display`.
4. Validate: total length ≤ 253; every label 1–63 chars matching `^[a-z0-9]([a-z0-9-]*[a-z0-9])?$` (allow `xn--`); at least one dot; `tldextract` (offline: `TLDExtract(suffix_list_urls=(), cache_dir=None)`) must return a non-empty `suffix` and `domain`.
5. Reject with `INVALID_DOMAIN` (HTTP 400): IP literals (IPv4/IPv6, including `0x7f000001`/decimal forms), `localhost`, and names ending in `.local .internal .lan .home .home.arpa .localdomain .test .invalid .onion .corp .intranet`.
6. Reject with `BLOCKED_DOMAIN` (HTTP 403) if the registrable domain is in `DOMAIN_BLOCKLIST` (comma list in env; default empty).
7. `registrable = f"{ext.domain}.{ext.suffix}"`; the query `host` is the full normalized host (a user may enter `blog.example.com`).

Frontend `lib/domain.ts` MUST implement the same cleaning (steps 1–2 and a light validity regex) so the URL `/d/{host}` is canonical before any request. The path segment is always the normalized `host`.

### 6.3 Certificates pipeline (`GET /api/certs?domain=`)

**Algorithm**

1. Normalize → `host`. Check cache (`certs:{host}`), return on fresh hit (§6.7).
2. Acquire the **single-flight** lock for the key and the global crt.sh semaphore (max 3 concurrent).
3. Fetch from crt.sh with `httpx` streaming (connect 10 s, read 55 s, one retry on 5xx/timeout after 2 s). Parse rows incrementally with `ijson.items_async(stream, "item")`. **Never load the full body into memory.** Hard caps: `MAX_CERT_ROWS = 150_000` rows or `MAX_BYTES = 60 MB`; on hitting a cap stop reading, set `truncated = true`.
4. On crt.sh failure (timeout, 5xx, bad JSON) try Certspotter, then (if enabled) crt.sh Postgres. Record `source`. If all fail: if a stale cache row exists serve it with `cache.stale = true`; otherwise `502 UPSTREAM_UNAVAILABLE` (or `504 UPSTREAM_TIMEOUT` if the last error was a timeout).
5. **Per-row processing** (streaming aggregation into `dict[name -> Agg]`):
   - Split `name_value` on `\n`. For each name: lowercase, strip, strip trailing dot.
   - If it starts with `*.`: record `wildcard[name[2:]] = True` and use `name[2:]` as the name (so wildcard certs make the parent host appear).
   - Skip if it contains `*` (internal wildcard), whitespace, `@`, or is not a valid hostname per §6.2 step 4's label rule.
   - Skip unless `name == host` or `name.endswith("." + host)`.
   - Deduplicate certificate pairs: count distinct `(serial_number or id)` per name (use a per-name small set capped at 50 and a counter beyond; precert/final cert duplicates are common). `cert_count` = distinct count.
   - `first_seen = min(first_seen, not_before)`; `last_not_after = max(last_not_after, not_after)`; track `first_cert_id` for the row giving the min `not_before`; increment an issuer counter using a cleaned issuer name (see below).
   - **Issuer display name:** parse `issuer_name` for `O=` (organization); fall back to `CN=`; fall back to raw. Map common IDs: `Let's Encrypt`, `DigiCert`, `Sectigo`, `GlobalSign`, `Google Trust Services`, `Amazon`, `Cloudflare`, `GoDaddy`, `Entrust`, `ZeroSSL`. Unknown → the cleaned `O=`/`CN=` string, max 40 chars.
6. Ensure the **root node** exists (`fqdn = host`, label `@`, bucket `root`). If no cert names the apex itself, synthesize it with `first_seen` = earliest `first_seen` across all names, `cert_count = 0`.
7. **Parent assignment:** for each node, `parent` = the longest *other* node fqdn that is a proper dot-suffix of it; default to root.
8. **Node cap (`MAX_NODES = 600` excluding root):** if more distinct names exist, keep by priority: (a) names whose bucket is `customer`, `internal` or `infra` by keyword, (b) earliest `first_seen`, (c) highest `cert_count`. Dropped names are summarized in `omitted` (count and by bucket). Do not drop a node's ancestors: if a kept node's parent was dropped, re-parent to the nearest kept ancestor or root.
9. **DNS liveness (if `DNS_CHECK_ENABLED`, default true):** first probe wildcard DNS by resolving `gt-probe-{8 random hex}.{host}` (A). If it resolves → `dns_wildcard = true`, set every node `resolves = null`, `status = "unknown"`, skip ghost classification. Otherwise resolve each kept node (A, then AAAA, then CNAME if no answer) with dnspython `asyncio` resolver, nameservers `["1.1.1.1","8.8.8.8"]`, per-query timeout 2 s, lifetime 3 s, concurrency 50. Outcomes: any answer → `resolves = true`; `NXDOMAIN` or `NoAnswer` on all types → `resolves = false`; timeout/SERVFAIL → `resolves = null`. Total DNS stage budget: 12 s; unresolved leftovers stay `null`.
10. **Classification (`classify.py`):** order of precedence:
    1. root → `root`.
    2. `resolves is False` and not `dns_wildcard` → `ghost`, `status = "ghost"`.
    3. keyword match (below) → bucket, `status = "active"` if `resolves` else `"unknown"`.
    4. else `other`.
11. Build `summary`: `by_bucket`, `cumulative_by_year` (count of non-root nodes with `first_seen_year <= year`, for every year from `years.first` to the current UTC year, inclusive; counts include omitted nodes' years if known, otherwise nodes[] only; document which in a code comment), `top_issuers`, `wildcard_hosts`.
12. `years.first` = min `first_seen_year` over **all** nodes including root; `years.last` = current UTC year. If no certs at all: return a valid response with only the root node, `years.first = null`, and empty summary (the UI shows the "no public certificate records" state).
13. Persist to cache with TTL 7 days (1 hour if `truncated` or `source != "crtsh"`).

**Keyword buckets.** Tokenize the left-hand `label` by `.` then split each part on `-` and `_` and strip trailing digits (`dev2` → `dev`). A node matches a bucket if **any** token equals (or for tokens ≥ 4 chars, starts with) a keyword. When several buckets match, precedence is `internal` > `infra` > `customer`.

| Bucket | Keywords |
|---|---|
| `internal` | dev, develop, development, staging, stage, stg, beta, alpha, test, testing, qa, uat, preprod, pre, sandbox, demo, canary, preview, internal, intranet, admin, vpn, jenkins, ci, gitlab, git, jira, wiki, grafana, kibana, sentry, monitor, staff, corp, lab, labs, poc, tmp, old, backup |
| `infra` | api, apis, gateway, gw, cdn, static, assets, img, images, media, files, download, downloads, mail, smtp, imap, pop, mx, email, webmail, ns, dns, autodiscover, autoconfig, lyncdiscover, sip, ftp, sftp, ssh, rpc, graphql, ws, wss, socket, push, edge, proxy, lb, origin, cache, db, redis, kafka, status, metrics, logs, auth, sso, login, id, oauth, accounts, idp, cname, sendgrid, mailgun, em |
| `customer` | www, app, apps, web, m, mobile, shop, store, pay, payments, checkout, cart, billing, buy, order, orders, my, portal, dashboard, home, help, support, docs, doc, blog, news, careers, jobs, about, learn, community, forum, partners, partner, developers, developer, dev-portal, promo, offers, deals, events, press, investors, ir, go, link, links, shortlink |

(`dev-portal` is matched as the joined string before token splitting, then tokens as above.) Keep these lists in one Python file and mirror the display names in `frontend/src/lib/colors.ts`. Unit-test with at least 30 labeled examples including `api-eu`, `dev2`, `staging-app` (→ internal), `mail.eu` (→ infra), `www` (→ customer), `xyz123` (→ other).

### 6.4 Timeline pipeline (`GET /api/timeline?domain=`)

**Snapshots**
1. Query CDX for `url={host}` and, if different, `url=www.{host}`:
   ```
   https://web.archive.org/cdx/search/cdx?url={q}&output=json
     &fl=timestamp,original,statuscode,mimetype
     &filter=statuscode:200&filter=mimetype:text/html
     &collapse=timestamp:4
   ```
   `output=json` returns an array of arrays where **row 0 is the header**; an empty result may be `[]` or empty body. Handle both. `collapse=timestamp:4` keeps the first capture per year.
2. Run both queries concurrently (both under the Wayback semaphore, max 3 in flight). Merge: one snapshot per year; prefer the capture of `host` over `www.host`; otherwise the earliest timestamp in that year.
3. Build `replay_url` and `archive_url` as in §5.3. `years.first` = earliest snapshot year (null if none).

**Forgotten pages**
1. One CDX call (timeout 55 s):
   ```
   url={host}/*&output=json&fl=original,timestamp
   &filter=statuscode:200&filter=mimetype:text/html&collapse=urlkey&limit=10000
   ```
   Also accept captures on `www.{host}`; run the same query with `url=www.{host}/*` only if the first returned < 50 rows and `host` is an apex.
2. Parse each `original` URL: keep only `http(s)`, host equal to `host` or `www.{host}`; lowercase the path; drop query strings and fragments (skip URLs whose query contains `=` more than twice); collapse trailing slashes; decode percent-escapes once; max depth 4.
3. Drop: root `/`; paths with a file extension in `{js css png jpg jpeg gif svg ico webp avif woff woff2 ttf eot map json xml txt pdf zip gz mp4 mp3}`; paths starting with `/wp-json /wp-content /wp-includes /wp-admin /cdn-cgi /_next /static /assets /api /xmlrpc.php /feed`; duplicates after normalization (keep earliest timestamp).
4. **Score** each remaining path: `+5` if any path segment is in `{careers, jobs, beta, promo, offers, deals, sale, about, team, press, pricing, labs, partners, events, contest, campaign, launch, signup, register, referral, status, blog, news}`; `+3` if depth 1, `+2` if depth 2; `+1` per full 5 years since first capture (max +3); `-1` per 10 characters of path beyond 30.
5. Keep the top 40 by score. For the top 30 run the **liveness check** (§6.6): `HEAD` (fall back to `GET` on 405/403/501), no auto-redirects, timeout 6 s, concurrency 6.
   - 200 → `alive`; 301/302/303/307/308 → `redirected` (store absolute `location`); 404/410 → `gone`; 401/403/429 → `blocked`; anything else or network error → `error`.
   - Pages beyond the first 30 get `current = null`.
6. `stats.html_paths_seen` = count after normalization and before filters; `paths_checked` = number checked.
7. Cache TTL 7 days.

### 6.5 Headers pipeline (`GET /api/headers?domain=`)

1. Use `safe_fetch` (§6.6) to `GET https://{host}/` (stream; read **no body**; close after headers). If a TLS/connect error occurs, retry once with `http://`. Follow up to 5 redirects manually, re-validating every hop. Total timeout 12 s. Record `redirect_chain`, final `status`, `final_url`, `http_version`, and `response_ms` (time to headers).
2. **Allowlist** for `public_headers` (lowercase; values truncated to 300 chars): `server, x-powered-by, via, alt-svc, content-type, content-encoding, cache-control, age, x-cache, x-cache-hits, x-served-by, x-generator, x-drupal-cache, x-pingback, link, strict-transport-security, x-frame-options, x-content-type-options, referrer-policy, permissions-policy, cf-ray, cf-cache-status, x-vercel-id, x-vercel-cache, x-amz-cf-id, x-amz-cf-pop, x-amzn-requestid, x-azure-ref, x-github-request-id, x-nf-request-id, fly-request-id, x-render-origin-server, x-shopify-stage, x-wix-request-id`. For `content-security-policy` return only presence (`"present"`). **Never** return `set-cookie` or any header not on the allowlist.
3. **Signature map → `pills`** (each rule yields at most one pill; dedupe by `id`):

| Pill (id, category) | Rule |
|---|---|
| Cloudflare (`cloudflare`, cdn) | `cf-ray` present OR `server: cloudflare` |
| Vercel (`vercel`, hosting) | `x-vercel-id` present OR `server: vercel` |
| Netlify (`netlify`, hosting) | `x-nf-request-id` OR `server: netlify` |
| AWS CloudFront (`cloudfront`, cdn) | `x-amz-cf-id` OR `via` contains `cloudfront` |
| AWS (`aws`, hosting) | `x-amzn-requestid` OR `server` matches `AmazonS3\|awselb` |
| Fastly (`fastly`, cdn) | `x-served-by` contains `cache-` OR `via` contains `varnish` with `x-served-by` |
| Akamai (`akamai`, cdn) | `server` matches `AkamaiGHost\|AkamaiNetStorage` OR `x-akamai-*` present |
| Azure (`azure`, hosting) | `x-azure-ref` OR `server` matches `Microsoft-Azure\|Azure` |
| Google Cloud (`gcp`, hosting) | `server` matches `^(gws\|ESF\|Google Frontend\|GSE)$` OR `via` contains `google` |
| GitHub Pages (`github-pages`, hosting) | `x-github-request-id` OR `server: GitHub.com` |
| Fly.io (`fly`, hosting) | `fly-request-id` OR `server: Fly/` |
| Render (`render`, hosting) | `x-render-origin-server` present |
| Shopify (`shopify`, platform) | `x-shopify-stage` OR `x-shopid` OR `server: Shopify` |
| Wix (`wix`, platform) | `x-wix-request-id` OR `server: Pepyaka` |
| WordPress (`wordpress`, cms) | `link` contains `api.w.org` OR `x-pingback` present OR `x-powered-by` contains `WP Engine` |
| Drupal (`drupal`, cms) | `x-drupal-cache` OR `x-generator` contains `Drupal` |
| Next.js (`nextjs`, framework) | `x-powered-by: Next.js` |
| Express (`express`, framework) | `x-powered-by: Express` |
| PHP (`php`, framework) | `x-powered-by` contains `PHP` |
| ASP.NET (`aspnet`, framework) | `x-powered-by` contains `ASP.NET` |
| nginx / Apache / IIS / LiteSpeed / Caddy (`nginx` …, server) | `server` starts with the name (case-insensitive); store version only if present and public |
| HTTP/3 (`http3`, platform) | `alt-svc` contains `h3` |

   `evidence` is a short string such as `"header cf-ray present"` or `"server: nginx"`. Return at most 12 pills, ordered by category `cdn, hosting, platform, cms, framework, server`.
4. `security_headers` booleans come from presence of the corresponding headers on the final response.
5. If unreachable: `reachable = false`, empty pills, `status = null`; still return `200 OK` (this is data, not an error). Cache TTL **24 hours**.

### 6.6 SSRF-safe outbound client (`netsafe.py`) — **MUST**

All requests to *user-influenced hosts* (headers, liveness) go through `safe_fetch(url, method, ...)`:

1. Scheme ∈ {`http`,`https`}; port ∈ {80, 443} only; hostname must equal the validated `host` or end with `.{host}` (and also be a registrable-domain-valid hostname). Redirect targets are re-validated with the same rule **except** that redirects to other public hostnames are allowed for the headers probe only (still fully re-validated as below).
2. Resolve the hostname to all A/AAAA addresses (`loop.getaddrinfo`). **Every** address must satisfy `ipaddress.ip_address(a).is_global` and not be multicast/loopback/link-local/private/reserved/unspecified/CGNAT (100.64.0.0/10), and must not equal cloud metadata addresses (`169.254.169.254`, `fd00:ec2::254`). If any address fails, abort with `INVALID_DOMAIN`.
3. **Pin the connection** to a validated IP to defeat DNS rebinding: send the request to `{scheme}://{ip}:{port}{path}` with header `Host: {hostname}` and, for HTTPS, the `httpx` request extension `{"sni_hostname": hostname}` so SNI and certificate hostname verification use the real name. If this proves unreliable in the installed httpx/httpcore version, fall back to connecting by hostname and **re-checking the peer address** from `response.extensions["network_stream"].get_extra_info("server_addr")` after connect, aborting if it is not global. Add a test for whichever approach ships.
4. `follow_redirects=False`; manual loop, max 5 hops; each hop re-runs steps 1–3.
5. Never send cookies; never send credentials; `Accept-Encoding: identity` is **not** required but the body MUST NOT be read for the headers probe (use `client.stream(...)` and close immediately). Verify TLS (no `verify=False`).
6. Global caps: total fetch concurrency ≤ 10; per-request timeout as specified per use.

### 6.7 Caching (`cache.py`)

- **Store:** Supabase table `scan_cache` (§6.8) accessed with the **service role key** from the backend only. If Supabase is unreachable, fall back to an in-process TTL dict (max 500 entries, LRU) and log a warning. Never fail a request because the cache is down.
- **Keys:** `certs:{host}`, `timeline:{host}`, `headers:{host}`.
- **TTLs:** certs 7 d (1 h when truncated/fallback source), timeline 7 d, headers 24 h.
- **Fresh hit:** return immediately with `cache = {hit:true, stale:false,...}`.
- **Stale-if-error:** if expired but upstream fails, return the stale payload with `stale:true`. Keep expired rows for 30 days before purge.
- **Single-flight:** an in-process `dict[key, asyncio.Future]`. Concurrent requests for the same key await the same upstream work (protects `crt.sh` and Wayback during LinkedIn traffic spikes).
- **Negative cache:** upstream failures are cached in memory only for 2 minutes (`NEG_TTL_S=120`) to prevent hammering; the response still carries the error.
- **Serialization:** store the exact response JSON minus the `cache` field; add `cache` on read.

### 6.8 Supabase schema (`supabase/schema.sql`)

```sql
create table if not exists public.scan_cache (
  key         text primary key,                  -- e.g. 'certs:swiggy.com'
  kind        text not null check (kind in ('certs','timeline','headers')),
  host        text not null,
  payload     jsonb not null,
  fetched_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);
create index if not exists scan_cache_expires_idx on public.scan_cache (expires_at);
create index if not exists scan_cache_host_idx on public.scan_cache (host);

alter table public.scan_cache enable row level security;
-- No policies are created: the anon/public role has NO access.
-- The backend uses the service role key, which bypasses RLS.
```
Add a weekly GitHub Actions job (or a Supabase scheduled function) that deletes rows with `expires_at < now() - interval '30 days'`.

### 6.9 Rate limiting and concurrency
- `slowapi` limiter keyed by client IP (honor `X-Forwarded-For` first hop only when `TRUST_PROXY=true`, which is true on Render). Defaults: `60/minute` per IP for all `/api/*`; additionally `12/minute` per IP for requests that miss the cache (enforced inside the service before upstream work). Return `429 RATE_LIMITED` with `Retry-After`.
- Do not persist IPs. Limiter state lives in memory only.
- Global semaphores: crt.sh ≤ 3, Wayback ≤ 3, safe_fetch ≤ 10, DNS ≤ 50.

### 6.10 Errors
All errors return the `ApiErrorBody` shape. Mapping: invalid input `400 INVALID_DOMAIN`; blocklist `403 BLOCKED_DOMAIN`; limiter `429`; upstream timeout `504 UPSTREAM_TIMEOUT`; upstream 5xx/connect `502 UPSTREAM_UNAVAILABLE`; unparsable upstream `502 UPSTREAM_BAD_DATA`; summary miss `404 NOT_CACHED`; anything else `500 INTERNAL` (generic message, details only in logs). Messages are friendly, e.g. `"crt.sh is taking too long right now. Showing everything else; try the graph again in a minute."`.

### 6.11 Configuration (`config.py`, env vars)

| Var | Default | Purpose |
|---|---|---|
| `ALLOWED_ORIGINS` | `http://localhost:3000` | Comma list; CORS allowlist (add the Vercel prod and preview URLs) |
| `SITE_URL` | `http://localhost:3000` | Used in User-Agent |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | none | Cache store (optional locally) |
| `DNS_CHECK_ENABLED` | `true` | Ghost detection |
| `CRTSH_PG_ENABLED` | `false` | Experimental fallback |
| `DOMAIN_BLOCKLIST` | empty | Comma list of registrable domains |
| `TRUST_PROXY` | `false` | Honor `X-Forwarded-For` |
| `MAX_NODES` | `600` | Node cap |
| `LOG_LEVEL` | `INFO` | |

### 6.12 Operational notes
- **CORS:** `allow_origins` from env, methods `GET, OPTIONS`, no credentials. Also allow Vercel preview origins via a regex `https://ghosttrail-.*\.vercel\.app` when `ALLOW_VERCEL_PREVIEWS=true`.
- **Render free tier cold starts (30–60 s):** the frontend handles this (§7.9). The `keepalive.yml` workflow pings `/api/health` every 10 minutes. Do not rely on it for correctness.
- **Logging:** structured JSON, one line per request: `path, host, status, cache_hit, upstream_ms, source`. Never log IPs or full headers.
- **Security headers** on every API response: `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` (the CDN is not used for API responses; the DB cache does the work).
- **Docs:** FastAPI's OpenAPI UI stays enabled at `/docs` (it is a good portfolio asset).

---

## 7. Frontend specification (Next.js)

### 7.1 Routes
| Route | Purpose |
|---|---|
| `/` | Landing: hero, search, example chips, how it works |
| `/d/[domain]` | Explorer for one domain (`domain` = normalized host, e.g. `/d/swiggy.com`). Optional query `?y=2016` preselects a year. `generateMetadata` sets title `"{domain} — GhostTrail"` and OG tags. |
| `/d/[domain]/opengraph-image` | Dynamic OG image (§8.4) |
| `/compare` | `?a={host}&b={host}`; optional `?y=` |
| `/about` | What it is, data sources, passive-only pledge, limits, contact |
| `not-found`, `error` | Friendly fallbacks |

Next 15+ passes `params`/`searchParams` as Promises in server components; await them. Explorer and compare shells are client components. If the incoming `[domain]` is not canonical (e.g. contains `www.` or a scheme), `redirect()` to the canonical URL.

### 7.2 State
**Server state (TanStack Query)**, via `useScan(host)` which runs three parallel queries (`certs`, `timeline`, `headers`):
- `staleTime: 5 min`, `gcTime: 30 min`, `retry: 2` with exponential backoff (1 s, 3 s) for `502/504` only; no retry on `400/403/429`.
- Fetch timeout via `AbortController`: **90 s** (covers Render cold start plus slow upstreams).
- Each query exposes `{status, data, error, refetch}` independently; panels render from their own query only.

**UI state (zustand `explorerStore`)**
```ts
interface ExplorerState {
  year: number | null;              // selected year, shared by preview + graph
  playing: boolean; speed: 1 | 2 | 4;
  selectedNodeId: string | null; hoverNodeId: string | null;
  bucketFilter: Record<Bucket, boolean>;   // legend toggles
  showIssuers: boolean; showLabels: "auto" | "all" | "none";
  view: "graph" | "table";
  previewOverride: { url: string; timestamp: string } | null;  // set from Graveyard
  setYear(y: number): void; /* …other setters… */
}
```
`year` initializes to `years.last` (now). The URL `?y=` is read once on load and written (replaceState, debounced 300 ms) on change.

**Derived selectors (memoized):** `visibleNodes(year)`, `countAtYear(year)`, `newInYear(year)`, `snapshotForYear(year)`.

`snapshotForYear(y)`: the snapshot with the greatest `year <= y`; if none (y earlier than the first snapshot), the earliest snapshot with a flag `isFuture = true` ("earliest available"). The UI labels the relationship (§7.7).

**Slider range:** `minYear = min(certs.years.first ?? ∞, timeline.years.first ?? ∞)`, `maxYear = current UTC year`. If both are null: no slider; show the empty state (§7.9).

### 7.3 Design tokens (dark, "spy-movie archaeology")

| Token | Value |
|---|---|
| `--bg` | `#07080c` |
| `--surface` | `#0e1117` |
| `--surface-2` | `#151a23` |
| `--border` | `#232a36` |
| `--text` | `#e6e9ef` |
| `--text-dim` | `#9aa4b5` |
| `--accent` (cyan) | `#22d3ee` |
| `--accent-2` (violet) | `#a78bfa` |
| `--danger` | `#f87171` |
| `--warn` | `#fbbf24` |
| Bucket `root` | `#ffffff` (glow `#22d3ee`) |
| Bucket `customer` | `#4ade80` |
| Bucket `internal` | `#fbbf24` |
| Bucket `infra` | `#60a5fa` |
| Bucket `ghost` | `#c4b5fd` (drawn at 45–55% alpha, dashed ring) |
| Bucket `other` | `#94a3b8` |

Typography: Inter (UI), JetBrains Mono (domains, numbers, years). Radius `12px` cards, `999px` pills. Glass panels: `bg-surface/70 backdrop-blur border border-[--border]`. Subtle radial vignette behind the graph. No light mode in v1 (`color-scheme: dark`). Respect `prefers-reduced-motion` (§7.10).

### 7.4 Explorer layout (`ExplorerShell`)

**Desktop (≥ 1024 px)**
```
┌──────────────────────────────────────────────────────────────┐
│ Header: logo · SearchBar (current domain) · [Share] [Compare] │
├──────────────────────────────────────────────────────────────┤
│ StackPills strip (+ security header dots, response ms)        │
├───────────────────────────┬──────────────────────────────────┤
│ TimePreview (42%)         │ FootprintGraph (58%)  [Graph|Table]│
│ iframe + snapshot bar     │ legend · counters · node drawer    │
├───────────────────────────┴──────────────────────────────────┤
│ TimelineBar (full width): ▶  2016  ──●────────────  2026      │
├──────────────────────────────────────────────────────────────┤
│ Graveyard (card grid)                                         │
│ Footer (sources, attribution, passive-only note)              │
└──────────────────────────────────────────────────────────────┘
```
Panels have equal height `min(70vh, 640px)`.

**Mobile (< 1024 px):** header → pills (horizontally scrollable) → **sticky TimelineBar** under the header → TimePreview (aspect 16:10) → FootprintGraph (height `60vh`) → Graveyard (single column). Node drawer becomes a bottom sheet. Tap targets ≥ 44 px.

### 7.5 `FootprintGraph` (react-force-graph-2d) — **GT-FR-1..8**

**Data prep:** build `graphData = { nodes, links }` **once per `certs` payload** (never per year). Links are `{source: parent, target: id}` for every non-root node. Issuer hub nodes (if `showIssuers`) are synthetic nodes `issuer:{name}` for the top 6 issuers plus `issuer:other`, linked to nodes whose first issuer matches; styled as small hollow diamonds `#64748b`; hidden by default.

**Why static data:** changing `graphData` restarts the simulation. Year changes MUST NOT change `graphData`; they toggle visibility.

**Props and behavior**
- `nodeVisibility={(n) => n.first_seen_year <= year && bucketFilter[n.bucket]}`; root is always visible. `linkVisibility` = both endpoints visible.
- **Physics:** `d3VelocityDecay=0.35`, `d3AlphaDecay=0.03`, `warmupTicks=120`, `cooldownTicks=250`; charge force strength `-45` (root `-220`); link distance `34` (root links `60`); collision radius `nodeRadius + 2`. After `onEngineStop`, freeze positions (set `fx/fy` to `x/y`) so the layout stays stable while the year animates; provide a "Re-layout" button that unfreezes and reheats (`d3ReheatSimulation`).
- **Rendering (`nodeCanvasObject`, mode `"replace"`):**
  - radius `r = 3 + min(6, log2(cert_count + 1))`; root `r = 11`.
  - fill by bucket token; root has an outer glow (`shadowBlur`).
  - `ghost` nodes: alpha oscillates 0.35–0.55 (`sin(t/700 + hash(id))`), dashed outer ring (4/3 px dash).
  - **Appear animation:** when a node flips from hidden to visible, store `appearAt = performance.now()`; for 700 ms scale from 0 → 1 (ease-out) and draw an expanding ring (radius `r → r+18`, alpha 0.6 → 0). Skip animation if `prefers-reduced-motion` or the change is > 3 years at once (scrub jumps).
  - Selected node: white 2 px outline; hovered: highlight node + direct links (links alpha 0.8, others 0.15).
  - Labels (11 px JetBrains Mono): always for root and selected/hovered; for nodes with `r ≥ 7` when `zoom ≥ 1.2`; for all visible nodes when `zoom ≥ 2.8`; `showLabels` overrides.
- **Links:** color `rgba(148,163,184,0.18)`, width `0.6`; link particles off.
- **Pointer area:** `nodePointerAreaPaint` with radius `r + 3` for easier touch.
- **Interactions:** click node → select (opens `NodeDrawer`); click empty → deselect; drag node allowed (re-freezes on release); wheel/pinch zoom; double-click empty → `zoomToFit(400, 40)`.
- **Controls overlay:** zoom in, zoom out, fit, re-layout, Graph/Table toggle, "Show issuers" switch, labels select.
- **Counters overlay (top-left):** big animated number = `countAtYear(year)` ("subdomains in {year}"), with `+N this year` delta chip (`newInYear`). Numbers tween over 400 ms.
- **Legend (bottom-left):** five bucket chips with live counts for the current year; click toggles that bucket's visibility (chip dims). "Ghost / Legacy" chip tooltip: "Seen in certificates but no longer resolves in DNS."
- **Scale protection:** if visible nodes > 400, disable per-frame label logic except for root/selected/hovered, and set `autoPauseRedraw={true}` (default) so the canvas redraws only when needed. If `omitted.count > 0`, render a banner chip: `"+{omitted.count} more subdomains not drawn"` with a tooltip; the counter still includes omitted nodes via `summary.cumulative_by_year`.
- **Empty/edge states:** see §7.9.
- **Dynamic import:** `const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), { ssr: false })`. Measure the container with `ResizeObserver` and pass `width/height` explicitly.
- **Table view (`NodeTable`)**: sortable table (fqdn, bucket, first seen, last cert end, certs, status) of nodes visible at `year`, with search box; rows are keyboard focusable; selecting a row selects the node. This is also the accessible alternative to the canvas.

**Acceptance criteria**
- AC1: For a domain with ≥ 50 nodes, dragging the slider from the first year to the current year makes nodes appear in order without the layout jumping or restarting.
- AC2: Toggling a legend chip hides/shows that bucket within 100 ms and updates counts.
- AC3: At 500 nodes, panning/zooming holds ≥ 45 fps on a mid-range laptop.
- AC4: With `prefers-reduced-motion`, no appear animations or autoplay occur; state changes are instantaneous.

### 7.6 `TimelineBar` — **GT-FR-9..11**
- Single `<input type="range">` (min/max/step 1) with a custom track overlay: ticks for every year; **filled ticks** for years that have a Wayback snapshot, **hollow ticks** otherwise; a thin density sparkline of new-subdomains-per-year drawn above the track (from `cumulative_by_year` deltas).
- Left: Play/Pause button, speed chip (1×, 2×, 4×). Center: the slider. Right: large mono year and `"{n} subdomains"`.
- **Playback (`usePlayback`):** when playing, advance one year every `1400 / speed` ms using `setTimeout` chained per step (not `setInterval`); at `maxYear` stop (do not loop). Pause automatically if the user grabs the slider.
- **Keyboard:** ←/→ ±1 year, Shift+←/→ ±5, Home/End, Space toggles play when the slider is focused. `aria-valuetext = "{year}: {n} subdomains, snapshot {available|none}"`.
- Debounce URL updates, not state updates.

### 7.7 `TimePreview` — **GT-FR-12..15**
- Shows `snapshotForYear(year)` in an `<iframe>`:
  - `src = snapshot.replay_url` (or `previewOverride` URL if set).
  - Attributes: `sandbox="allow-same-origin"` (no scripts, no top navigation), `referrerPolicy="no-referrer"`, `loading="lazy"`, `title="Archived homepage of {domain} in {year}"`.
  - **Virtual viewport:** the iframe is rendered at 1280×800 CSS px and scaled with `transform: scale(w/1280)` to fit the panel width (measure with ResizeObserver); `pointer-events: none` on the iframe by default with an "Interact" toggle.
  - **Crossfade:** keep two stacked iframes; load the next snapshot into the hidden one, fade (250 ms) when its `onLoad` fires. Preload adjacent snapshots (previous/next available) after idle (`requestIdleCallback`).
- **Snapshot bar (above iframe):** `Snapshot: 14 Mar 2012 · web.archive.org ↗`, prev/next snapshot buttons (jump to previous/next year *with* a snapshot, updating the global `year`). If the shown snapshot's year ≠ selected year, show a dim note: `"No snapshot in {year}. Showing {snapshotYear}."`. If `isFuture`: `"Earliest archived snapshot is {snapshotYear}."`.
- **Load failure handling:** the iframe `load` event cannot detect `X-Frame-Options` blocks. Start a 12 s timer; if `load` has not fired, show the fallback card: `"The Wayback Machine is slow or blocked this preview."` with **Open on Wayback ↗** (`archive_url`) and **Retry**. Always show the **Open on Wayback ↗** link in the snapshot bar.
- `previewOverride` (from Graveyard) shows a chip `"Viewing /careers (archived 2013)  ✕ Back to homepage"`.
- No snapshots at all: empty state `"No archived homepage found for {domain}."`.

### 7.8 `StackPills`, `NodeDrawer`, `Graveyard`

**StackPills (GT-FR-16):** horizontally scrollable row of pills: icon (lucide generic icons or colored dot by category), label, tooltip with `evidence`. After the pills: tiny status dots for `HSTS · CSP · XFO · nosniff · Referrer-Policy · Permissions-Policy` (filled = present) with a tooltip "Security headers present"; then `HTTP/2 · 184 ms` text. A "Raw public headers" popover lists `public_headers` in mono.

**NodeDrawer (GT-FR-17):** shows for the selected node: fqdn (mono, copy button), bucket chip, `"First certificate seen: {first_seen}"`, `"Latest certificate expires: {last_not_after}"`, cert count, issuers, DNS status (`Resolves` / `No longer resolves` / `Unknown`), wildcard note, and **links**: "View on crt.sh ↗" (`https://crt.sh/?id={first_cert_id}` when present, else `https://crt.sh/?q={fqdn}`), "Open in Wayback ↗" (`https://web.archive.org/web/*/{fqdn}`). Never link to a "visit site" button for ghost nodes.

**Graveyard (GT-FR-18..20):**
- Section header: `"The Graveyard — pages that used to exist"` with a one-line explainer.
- Filter chips: All · Gone (`gone`) · Redirected · Still alive · Unchecked. Sort: score desc (default), oldest first.
- Card ("tombstone" style): path in mono, `"Archived since {first_seen_year}"`, status badge (`Gone 404`, `Redirects → /new-path`, `Alive`, `Blocked`, `Unknown`), buttons **"Open in time machine"** (sets `previewOverride` to `replay_url` and scrolls the preview into view) and **"Wayback ↗"**.
- Empty: `"No forgotten pages found."` If the timeline query failed: inline retry banner.

### 7.9 Loading, error, empty, and cold-start states (**GT-FR-21**)

| Panel | Loading | Error | Empty |
|---|---|---|---|
| StackPills | 5 shimmer pills | `"Couldn't read headers. Retry"` | `"{domain} didn't respond to a plain request."` |
| TimePreview + slider | skeleton frame + shimmer ticks | banner with Retry; graph still works | `"No archived homepage found."` (slider still ranges over cert years) |
| Graph | pulsing root node + text `"Reading certificate transparency logs…"` | `"crt.sh is taking too long right now. Everything else is shown. Retry graph"` (button re-runs the query; show the `retry_after_s` if present) | only root drawn + `"No public certificate records found for {domain}."` |
| Graveyard | 6 card skeletons | inline retry | `"No forgotten pages found."` |

**Cold start:** if no response after 5 s, replace the loading text with `"Waking up the server (free hosting sleeps when idle)… this can take up to a minute."` and show an indeterminate progress bar.

**Degradation rule:** a failed panel never blocks or hides another. The slider works if **either** timeline or certs data exists.

**Global notices:** `stale: true` → small chip `"Showing cached data from {fetched_at date}"`. `truncated: true` → chip `"Very large domain — showing a sample"`. `dns_wildcard: true` → chip `"This domain uses wildcard DNS; Ghost detection is off."`. `source !== "crtsh"` → tooltip `"Data via backup source ({source})"`.

**Honest-data note (below the slider, dim text, always visible):** `"Subdomain dates are the first public certificate we saw — not necessarily when the subdomain was created. Certificate Transparency logs only became common after ~2013."` When `year < years.first(certs)`: banner `"No public certificate records before {first}."`.

### 7.10 Accessibility and motion
- WCAG 2.1 AA contrast on the dark theme; visible focus rings (`outline 2px --accent`).
- Everything the canvas shows is also available in `NodeTable`. The Graph/Table toggle is a real tab control (`role="tablist"`).
- Slider has labels and `aria-valuetext` (§7.6). Announce year changes politely (`aria-live="polite"` visually hidden region, throttled to ≤ 1 announcement per 800 ms).
- `useReducedMotion` (media query) disables: autoplay, appear animations, count tweens, crossfade (use instant swap), ghost flicker.
- All icon-only buttons have `aria-label`s. Color is never the only signal (buckets also have letter badges in the table and distinct legend text).

### 7.11 Copy deck (use verbatim)
- Hero H1: `"See the ghost of any website."` Sub: `"Drop in a domain. Watch its public footprint and its homepage grow up — together."`
- Search placeholder: `"swiggy.com"`; button: `"Trace it"`.
- Invalid input: `"That doesn't look like a public domain. Try something like swiggy.com."`
- Rejected private/IP: `"GhostTrail only looks at public domains — not IP addresses or private networks."`
- Footer: `"Passive, public data only: Certificate Transparency logs, the Wayback Machine, and one ordinary HTTP request. No scanning, no brute-forcing."`
- Attribution: `"Certificate data: crt.sh / Certificate Transparency · Archives: Internet Archive Wayback Machine"`.

---

## 8. Sharing and viral loop

### 8.1 Share entry points
A **Share** button in the header opens `ShareModal` with: card preview, format toggle (**Landscape 1200×630** default, **Portrait 1080×1350**), **Download PNG**, **Copy image**, **Copy link**, **Post to X**, **Post to LinkedIn**, and the native share sheet (`navigator.share`) on mobile where available.

### 8.2 `ShareCard` content (GT-FR-22)
Rendered by a React component at the exact export size inside an off-screen container (`position: fixed; left: -10000px; top: 0`). Content (landscape):
- Top-left: wordmark `GHOSTTRAIL` and the domain in large mono type.
- Center: **THEN → NOW** layout. Left block `"{firstYear}"` with the number of subdomains at that year; right block `"{currentYear}"` with the current number; between them an arrow. Headline under both: `"{n0} subdomains → {n1} subdomains"`. `firstYear` = `certs.years.first`; if null, use `timeline.years.first` with counts shown as `—`.
- Two **mini-graphs** (SVG, ~330×220 each) for Then and Now, drawn from the frozen layout positions in the live graph: circles colored by bucket, no labels, root highlighted; nodes not yet existing at `firstYear` omitted from "Then". If the live graph isn't mounted (e.g., table view), run a short headless simulation (`d3-force`, 200 ticks) to get positions.
- A stacked **bucket bar** showing the composition (customer / internal / infra / ghost / other) with percentages.
- Up to 4 stack pills (text only).
- Footer: `"{SITE_URL host} · passive public data"` and date.
Portrait variant stacks Then above Now.

### 8.3 Export implementation (`lib/share.ts`)
```ts
await document.fonts.ready;
const opts = { pixelRatio: 2, cacheBust: true, backgroundColor: "#07080c" };
await toPng(node, opts);           // first call primes fonts/images (Safari quirk)
const dataUrl = await toPng(node, opts);
```
- Filename: `ghosttrail-{host}-{firstYear}-{currentYear}.png`.
- **Copy image:** `navigator.clipboard.write([new ClipboardItem({"image/png": blob})])`; if unsupported, hide the button.
- **X:** `https://twitter.com/intent/tweet?text={encoded}&url={encodedCanonicalUrl}` with text `"{domain}: {n0} subdomains → {n1} (since {firstYear}). Traced with GhostTrail 👻"`.
- **LinkedIn:** `https://www.linkedin.com/sharing/share-offsite/?url={encodedCanonicalUrl}`.
- **Native share:** `navigator.canShare({files})` → share the PNG + URL; else share URL only.
- Do not embed cross-origin images (Wayback screenshots) in the card; they taint the canvas. The card is self-contained.
- Canonical share URL: `{SITE_URL}/d/{host}?y={currentYear}`.

### 8.4 Open Graph images (GT-FR-23)
`app/d/[domain]/opengraph-image.tsx` exports `size = {width:1200,height:630}`, `contentType = "image/png"`, and a default `ImageResponse` (edge runtime). It calls the backend **`/api/summary`** with a 2.5 s timeout. If it returns data, draw: domain, `"{n0} → {n1} subdomains"`, years, up to 4 stack labels. On 404/timeout draw a generic branded card with the domain only. **Crawlers must never wait on a cold upstream scan.** Set `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400`. Add `generateMetadata` with `openGraph` and `twitter: { card: "summary_large_image" }`.

---

## 9. Rival Compare mode (GT-FR-24..30)

Route `/compare?a={host}&b={host}`. Inputs normalized like the explorer. If only `a` is provided, show a search field for B.

**Layout (desktop):**
1. **Header row:** two SearchBars (A, B), swap button, Share button.
2. **Race header:** two big counters `A: n` vs `B: n` for the selected year with animated horizontal bars (`RaceBars`) that grow as the year advances; a neutral label for the leader (`"Larger footprint in {year}: A"`) — no value judgments.
3. **`RaceChart`** (recharts `LineChart`): cumulative subdomains per year for both domains (A = `--accent`, B = `--accent-2`), a vertical reference line at the selected year, tooltip with both values, log-scale toggle (default linear).
4. **Shared `TimelineBar`** (range = union of both domains' year ranges) with Play.
5. **Two compact `FootprintGraph`s** side by side (each 50% width, height 420 px), sharing the same `year`; same visual rules as §7.5 but no drawer (hover tooltip only).
6. **Head-to-head table** (`HeadToHead`): total subdomains, first certificate year, % customer/internal/infra/ghost, ghosts count, top CA, CDN/hosting pills, snapshots count, forgotten pages count, HSTS/CSP presence. Cells highlight the higher value in a muted accent (no "winner" crown).
7. **Two `TimePreview`s** side by side (desktop only; on mobile collapse into a tabbed control A | B).

State: a compare-scoped store (`year`, `playing`, `speed`) separate from the explorer store. Data: two `useScan()` calls (certs + timeline + headers for each). A failed domain shows its own error card; the other side still renders.

**Compare share card (`CompareShareCard`, 1200×630):** both domains, both counters at the latest year, a mini line chart (inline SVG, 2 series), the first/last year range, and a one-line caption `"{A} vs {B}: subdomain footprint, {first}–{last}"`. Share text: `"{A} vs {B}: who has the bigger public footprint? 👻 {url}"`. Canonical URL `/compare?a=&b=&y=`. OG image for compare: `app/compare/opengraph-image.tsx` using `/api/summary` for both (generic fallback if either missing).

**Acceptance criteria:**
- AC1: Pressing Play animates both graphs, both counters, the bars, and the chart reference line in lock-step.
- AC2: If B's crt.sh query fails, A still renders fully and B shows a retry card.
- AC3: Swapping A and B updates the URL and re-uses cached queries (no refetch).

---

## 10. Landing and About pages

**Landing (`/`):**
- Hero with H1/sub (§7.11), a large `SearchBar` (autofocus on desktop, not on mobile), and `ExampleChips`: `github.com`, `vercel.com`, `wikipedia.org`, `swiggy.com`, `zomato.com`, `nytimes.com` (click → `/d/{host}`; a "Compare swiggy.com vs zomato.com" chip → `/compare?a=swiggy.com&b=zomato.com`).
- Subtle animated background: a few drifting dots/links on a canvas (disabled for reduced motion; < 20 KB).
- "How it works" in three steps (Certificates → Time Machine → Share).
- "Passive by design" box with the data sources and limits.
- Landing JS budget < 150 KB gzipped: do **not** import the graph library or recharts on `/`.

**About (`/about`):** purpose, data sources (crt.sh, Wayback Machine) with links, the passive-only pledge, what `Ghost / Legacy` means, honest limits (CT logs ~2013+, first-certificate ≠ creation date, wildcard certs hide names, truncated large domains), contact/takedown email placeholder (`CONTACT_EMAIL` env), source code link.

---

## 11. Non-functional requirements

### 11.1 Performance (GT-NFR-1..6)
- **GT-NFR-1:** Cached `/api/*` responses p95 < 300 ms server time (excluding network); payloads gzip-compressed (enable `GZipMiddleware`, min size 1 KB).
- **GT-NFR-2:** Landing page Lighthouse mobile Performance ≥ 90; JS < 150 KB gz.
- **GT-NFR-3:** Explorer route code-splits: graph, recharts, html-to-image load lazily (`next/dynamic`, dynamic `import()` on Share click).
- **GT-NFR-4:** Upstream calls never run on page navigation to `/` or `/about`.
- **GT-NFR-5:** Graph stays ≥ 45 fps at 500 nodes (§7.5 AC3).
- **GT-NFR-6:** Memory on Render free (512 MB): the crt.sh stream is processed incrementally (§6.3); no request may buffer > 10 MB of upstream body at once.

### 11.2 Reliability and graceful degradation (GT-NFR-7..9)
- **GT-NFR-7:** Independent panels (§7.9). Backend failure of one endpoint never changes another endpoint's behavior.
- **GT-NFR-8:** Retries with backoff only on 502/504; never auto-retry in a tight loop; manual Retry buttons everywhere an error is shown.
- **GT-NFR-9:** Stale-if-error cache semantics (§6.7).

### 11.3 Security and privacy (GT-NFR-10..16)
- **GT-NFR-10:** SSRF protections (§6.6) are mandatory and covered by tests.
- **GT-NFR-11:** Input validation on every query param; reject oversized inputs (> 300 chars) early.
- **GT-NFR-12:** CORS allowlist only; no wildcard origins in production.
- **GT-NFR-13:** No secrets in the frontend bundle. Only `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_SITE_URL` are public.
- **GT-NFR-14:** Frontend security headers (`next.config.ts` `headers()`): `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and a CSP allowing: `default-src 'self'`; `frame-src https://web.archive.org`; `img-src 'self' data: blob:`; `connect-src 'self' {API_BASE_URL}`; `style-src 'self' 'unsafe-inline'`; `script-src 'self' 'unsafe-inline'` (tighten with nonces if time allows).
- **GT-NFR-15:** No cookies, no user accounts, no IP storage. Optional privacy-friendly analytics only via Vercel Analytics (cookieless) behind `NEXT_PUBLIC_ANALYTICS=true`.
- **GT-NFR-16:** The archived-page iframe is sandboxed (§7.7) so archived scripts cannot run.

### 11.4 Compliance and ethics
Everything is public data (CT logs are public by design; the Internet Archive is a public archive). Make no claims about vulnerabilities, ownership, or intent. The About page states the limits. Provide `DOMAIN_BLOCKLIST` for takedown requests. Do not display raw certificate subjects other than hostnames.

---

## 12. Telemetry
None required. Server logs per §6.12 only. No client-side event tracking in v1.

---

## 13. Deployment and environment

### 13.1 Backend on Render (free web service)
`render.yaml`:
```yaml
services:
  - type: web
    name: ghosttrail-api
    runtime: docker            # or python with build/start commands
    plan: free
    rootDir: backend
    healthCheckPath: /api/health
    envVars:
      - key: ALLOWED_ORIGINS
        sync: false
      - key: SITE_URL
        sync: false
      - key: SUPABASE_URL
        sync: false
      - key: SUPABASE_SERVICE_ROLE_KEY
        sync: false
      - key: TRUST_PROXY
        value: "true"
```
`Dockerfile`: `python:3.12-slim`, install deps, `CMD ["uvicorn","app.main:app","--host","0.0.0.0","--port","10000","--proxy-headers"]`. Use `PORT` from env if Render injects it.

### 13.2 Frontend on Vercel (Hobby)
Root directory `frontend`. Env: `NEXT_PUBLIC_API_BASE_URL` (Render URL), `NEXT_PUBLIC_SITE_URL` (production URL). The browser calls the Render API **directly** (no Vercel rewrites: rewrites have short proxy timeouts that conflict with 60 s upstreams). `ImageResponse` OG routes run on the edge runtime and only call `/api/summary`.

### 13.3 Supabase
Create a free project, run `supabase/schema.sql`, copy `SUPABASE_URL` and the **service role** key into Render env only. Free projects pause after about a week of inactivity: `keepalive.yml` also calls `/api/health?deep=1` once a day.

### 13.4 CI (`.github/workflows/ci.yml`)
On PR/push: backend (`ruff check`, `pytest -q`), frontend (`npm ci`, `lint`, `tsc --noEmit`, `vitest run`, `next build`). Playwright smoke test runs against a mocked backend (see §14.3).

### 13.5 Local development
`backend`: `python -m venv .venv && pip install -r requirements.txt && uvicorn app.main:app --reload`. `frontend`: `npm i && npm run dev`. Backend works without Supabase (memory cache). Provide `make dev` (or npm script) that runs both; README documents it.

---

## 14. Testing plan

### 14.1 Backend (pytest + respx; fixtures in `tests/fixtures/`)
- `domain.py`: ≥ 40 cases: URLs with schemes/paths/ports, `www.` stripping, IDN (`bücher.de` → `xn--bcher-kva.de`), IPs (v4, v6, hex, decimal), `localhost`, reserved suffixes, label length limits, `blog.example.co.uk` registrable handling.
- `classify.py`: ≥ 30 labeled hostnames (§6.3); precedence cases.
- `certs` service: fixture crt.sh JSON with duplicate precert/final rows, wildcard entries, multi-SAN rows, out-of-scope names (other domains), mixed-case; assert node counts, `first_seen`, `cert_count`, parents, root synthesis, cumulative-by-year, cap behavior (generate 2,000 names → 600 kept + `omitted`), `truncated` handling, streaming parse (assert the body is never fully buffered).
- Fallback chain: crt.sh 502 → Certspotter fixture → success; all fail → stale cache; all fail without cache → 502/504.
- `timeline` service: CDX fixtures (header row, empty array, empty body), host/www merge preference, forgotten-path filtering and scoring, liveness classification (200/301/404/403/timeout) with mocked `safe_fetch`.
- `headers` service: signature table (one test per row), allowlist (assert `set-cookie` never appears), redirect chain, HTTPS→HTTP fallback.
- **SSRF suite (critical):** hostnames resolving to `127.0.0.1`, `10.0.0.5`, `169.254.169.254`, `::1`, `100.64.0.1`; redirect to a private IP; redirect to non-80/443 port; mixed public+private A records; DNS rebinding simulation (first resolve public, second private) → must be blocked by IP pinning/peer check.
- Cache: fresh hit, expiry, stale-if-error, single-flight (10 concurrent calls → 1 upstream call), negative cache, Supabase-down fallback.
- Rate limit: 61st request in a minute → 429 with `Retry-After`.

### 14.2 Frontend (vitest + Testing Library)
- `lib/domain.ts` mirrors backend cases; `snapshotForYear`; `visibleNodes`/`countAtYear`; `usePlayback` (fake timers: advances, stops at max, pauses on scrub); store URL sync; `ShareCard` renders correct numbers for fixtures; error/empty states per §7.9 matrix.

### 14.3 E2E (Playwright, backend mocked with route interception + fixtures)
1. Landing → type `swiggy.com` → explorer shows pills, graph, slider.
2. Drag slider: counter and preview update; URL `?y=` updates.
3. Click node → drawer shows crt.sh link.
4. Certs endpoint returns 504 → graph error banner with Retry; timeline and pills still visible; click Retry → recovers.
5. Share → modal → Download PNG triggers a download with the expected filename.
6. `/compare?a=..&b=..` Play → both counters change.
7. Mobile viewport (390×844): stacked layout, sticky slider, bottom-sheet drawer.
8. Invalid input `192.168.1.1` → friendly rejection, no network call to `/api/*`.
Run in Chromium; run the share download test also in WebKit.

### 14.4 Manual QA checklist (record results in `docs/QA.md`)
Safari + iOS Safari export of PNG; Firefox iframe behavior; a domain with zero certs; a domain with > 5,000 names (truncation chip); a domain with wildcard DNS; a domain that blocks HTTP HEAD; Render cold start (first request after 20 min idle).

---

## 15. Risks and mitigations

| Risk | Mitigation |
|---|---|
| `crt.sh` slow/down | Streaming parse, caps, 2 fallbacks, 7-day cache, stale-if-error, independent panels |
| Wayback CDX slow | 55 s timeout, concurrent queries, cache, panels independent |
| Wayback iframe blocked/slow | 12 s fallback card + open-in-new-tab, `if_` replay, sandbox |
| Render cold starts | Waking message, keepalive workflow, 90 s client timeout |
| Large domains (google.com) blow memory | `ijson` streaming, row/byte caps, node cap, `truncated` chip |
| SSRF abuse via header probe | §6.6 strict controls and tests; blocklist; rate limits |
| Legal/abuse complaints | Passive-only pledge, blocklist env, contact on About page |
| Upstream ToS changes | All sources behind adapters in `sources/`; swapping is isolated |

---

## 16. Analytics of success (manual, optional)
Track in a private note: number of share-card downloads (can be approximated by counting PNG export clicks only if analytics is enabled), LinkedIn/X impressions of posts. No in-product tracking is required.

---

## 17. Milestones (build in this order)

| # | Milestone | Deliverables | Exit checks |
|---|---|---|---|
| **M0** | Scaffolding | Monorepo, lint/format, CI skeleton, `.env.example`s, README skeleton | `npm run build` and `pytest` run (even if empty) |
| **M1** | Backend core | `config`, `errors`, `domain`, `ratelimit`, `cache` (memory first, Supabase second), `/api/health`; all with tests | §14.1 domain + cache tests green |
| **M2** | Certs pipeline | `sources/crtsh` (streaming), fallbacks, `classify`, `services/certs`, `/api/certs`, DNS liveness | Fixture tests green; live smoke test on `example.com` |
| **M3** | Timeline + headers | `sources/wayback`, `services/timeline` (snapshots + forgotten pages), `netsafe`, `services/headers`, `/api/timeline`, `/api/headers`, `/api/summary` | SSRF suite and signature tests green |
| **M4** | Frontend shell | Design tokens, layout, landing, SearchBar, `lib/api`, `useScan`, StackPills, loading/error states | Landing + explorer render with mocked data |
| **M5** | Graph + time travel | FootprintGraph (static graphData, visibility by year), TimelineBar + playback, TimePreview, legend, NodeDrawer, NodeTable, URL sync | §7.5 and §7.6/§7.7 acceptance criteria pass |
| **M6** | Graveyard + share | Graveyard, ShareCard, export, OG image, `/api/summary` wiring | Download PNG works in Chromium + WebKit |
| **M7** | Compare | `/compare` complete, CompareShareCard, compare OG | §9 acceptance criteria pass |
| **M8** | Hardening | A11y pass, reduced motion, mobile polish, CSP headers, Lighthouse, Playwright suite, README, QA doc | All §14 tests green; Lighthouse targets met |
| **M9** | Deploy | Supabase, Render, Vercel, keepalive, production smoke test | Public URL works for 3 sample domains, cold start handled |

---

## 18. Decision log (defaults; do not ask)

| Decision | Default |
|---|---|
| Package manager | npm (lockfile committed) |
| Graph data refresh | Static per payload; year toggles visibility only |
| Wildcard names | Count as the parent host; list under `wildcard_hosts` |
| `www.` input | Stripped to the apex |
| Subdomain input (`blog.x.com`) | Allowed; queried as `%.blog.x.com` |
| Unclassified subdomains | Bucket `other` (grey) |
| Ghost definition | Name seen in CT logs that doesn't resolve in public DNS now (skip if wildcard DNS) |
| Slider year range | `min(first cert year, first snapshot year)` → current UTC year |
| Cache keys | `certs:{host}`, `timeline:{host}`, `headers:{host}` |
| API base URL | Called directly from the browser (CORS), not proxied |
| Share card sizes | Landscape 1200×630 default; Portrait 1080×1350 |
| OG image data | Cache-only via `/api/summary`; generic fallback |
| Light theme | Not in v1 |
| i18n | English only |

---

## 19. Definition of done (final checklist)

- [ ] All milestones M0–M9 complete; CI green.
- [ ] `swiggy.com`, `github.com`, and one tiny/obscure domain all load end to end in production.
- [ ] A cached scan paints data in under 1 s; an uncached scan shows panels independently.
- [ ] Share PNG downloads on desktop Chrome, Safari, Firefox, iOS Safari.
- [ ] Rival Compare works for `swiggy.com` vs `zomato.com`, including Play.
- [ ] SSRF suite passes; `set-cookie` is never returned by any endpoint.
- [ ] README has: what it is, screenshots/GIF placeholders, architecture diagram, local setup, env vars, deploy steps, data-source attribution, known limits.
- [ ] `docs/ASSUMPTIONS.md` lists every assumption made beyond §18.
