# GhostTrail — Assumptions Beyond Decision Log (§18)

1. **Local Python runtime:** `backend/pyproject.toml` targets `>=3.11` so local development runs cleanly on Python 3.11.9, while `backend/Dockerfile` pins `python:3.12-slim` for production on Render.
2. **Certspotter fallback contract:** Verified live against `https://api.certspotter.com/v1/issuances?domain=example.com&include_subdomains=true&expand=dns_names&expand=issuer`. `id` is a numeric string and deduplication uses `tbs_sha256` / `cert_sha256` / `id`, while `first_cert_id` remains `null` for non-crt.sh sources.
3. **Compare series visual pairing:** To strictly satisfy the Final Sprint PRD prohibition against competing brand accents or non-ghost violet, Rival Compare uses `--signal` (`#22D3EE`) for Domain A and `--relic` (`#D6B27A`) for Domain B across `RaceBars`, `RaceChart`, `HeadToHead`, `CompareShareCard`, and `/compare/opengraph-image`.
4. **Public Suffix List (`tldextract`):** Configured offline (`suffix_list_urls=(), cache_dir=None`) using ICANN public suffixes (`github.io` rather than private PSL suffixes).
5. **Client-side `cumulative_by_year`:** Backend computes `cumulative_by_year` across all discovered non-root names (kept + omitted) so cumulative counters match `summary.total_subdomains`.
6. **CSP `unsafe-eval`:** Included only when `NODE_ENV === "development"` for Next.js HMR; omitted in production builds.
