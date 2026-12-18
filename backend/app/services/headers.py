from __future__ import annotations

import logging
import re
from datetime import UTC, datetime, timedelta

from ..cache import cache_store
from ..errors import ApiError
from ..models import (
    DomainInfo,
    HeadersResponse,
    RedirectHop,
    SecurityHeadersPresence,
    StackPill,
)
from ..netsafe import SafeFetchResult, safe_fetch

logger = logging.getLogger("ghosttrail.headers")

ALLOWED_PUBLIC_HEADERS: frozenset[str] = frozenset(
    {
        "server",
        "x-powered-by",
        "via",
        "alt-svc",
        "content-type",
        "content-encoding",
        "cache-control",
        "age",
        "x-cache",
        "x-cache-hits",
        "x-served-by",
        "x-generator",
        "x-drupal-cache",
        "x-pingback",
        "link",
        "strict-transport-security",
        "x-frame-options",
        "x-content-type-options",
        "referrer-policy",
        "permissions-policy",
        "cf-ray",
        "cf-cache-status",
        "x-vercel-id",
        "x-vercel-cache",
        "x-amz-cf-id",
        "x-amz-cf-pop",
        "x-amzn-requestid",
        "x-azure-ref",
        "x-github-request-id",
        "x-nf-request-id",
        "fly-request-id",
        "x-render-origin-server",
        "x-shopify-stage",
        "x-wix-request-id",
    }
)

_CATEGORY_ORDER: dict[str, int] = {
    "cdn": 0,
    "hosting": 1,
    "platform": 2,
    "cms": 3,
    "framework": 4,
    "server": 5,
}


def filter_public_headers(raw_headers: dict[str, str]) -> dict[str, str]:
    """Keep only allowlisted public headers (NEVER set-cookie), truncated to 300 chars."""
    filtered: dict[str, str] = {}
    for k, v in raw_headers.items():
        lk = k.lower()
        if lk == "content-security-policy":
            filtered[lk] = "present"
        elif lk in ALLOWED_PUBLIC_HEADERS:
            filtered[lk] = v[:300]
    return filtered


def detect_stack_pills(raw_headers: dict[str, str]) -> list[StackPill]:
    """Detect infrastructure/framework pills from public HTTP response headers."""
    h = {k.lower(): v for k, v in raw_headers.items()}
    pills: dict[str, StackPill] = {}

    def add(pill_id: str, label: str, category: str, evidence: str) -> None:
        if pill_id not in pills:
            pills[pill_id] = StackPill(
                id=pill_id,
                label=label,
                category=category,  # type: ignore[arg-type]
                evidence=evidence,
            )

    server = h.get("server", "")
    server_l = server.lower()
    x_powered = h.get("x-powered-by", "")
    x_powered_l = x_powered.lower()
    via = h.get("via", "")
    via_l = via.lower()

    if "cf-ray" in h or "cloudflare" in server_l:
        ev = "header cf-ray present" if "cf-ray" in h else f"server: {server}"
        add("cloudflare", "Cloudflare", "cdn", ev)

    if "x-vercel-id" in h or "vercel" in server_l:
        ev = "header x-vercel-id present" if "x-vercel-id" in h else f"server: {server}"
        add("vercel", "Vercel", "hosting", ev)

    if "x-nf-request-id" in h or "netlify" in server_l:
        ev = "header x-nf-request-id present" if "x-nf-request-id" in h else f"server: {server}"
        add("netlify", "Netlify", "hosting", ev)

    if "x-amz-cf-id" in h or "cloudfront" in via_l:
        ev = "header x-amz-cf-id present" if "x-amz-cf-id" in h else f"via: {via[:80]}"
        add("cloudfront", "AWS CloudFront", "cdn", ev)

    if "x-amzn-requestid" in h or re.search(r"amazons3|awselb", server, re.IGNORECASE):
        ev = "header x-amzn-requestid present" if "x-amzn-requestid" in h else f"server: {server}"
        add("aws", "AWS", "hosting", ev)

    if "cache-" in h.get("x-served-by", "").lower() or (
        "varnish" in via_l and "x-served-by" in h
    ):
        add("fastly", "Fastly", "cdn", "header x-served-by cache node")

    if re.search(r"akamaighost|akamainetstorage", server, re.IGNORECASE) or any(
        k.startswith("x-akamai-") for k in h
    ):
        add("akamai", "Akamai", "cdn", "Akamai edge headers present")

    if "x-azure-ref" in h or re.search(r"microsoft-azure|azure", server, re.IGNORECASE):
        ev = "header x-azure-ref present" if "x-azure-ref" in h else f"server: {server}"
        add("azure", "Azure", "hosting", ev)

    if re.match(r"^(gws|esf|google frontend|gse)$", server_l.strip()) or "google" in via_l:
        add("gcp", "Google Cloud", "hosting", f"server: {server or via[:60]}")

    if "x-github-request-id" in h or "github.com" in server_l:
        ev = (
            "header x-github-request-id present"
            if "x-github-request-id" in h
            else f"server: {server}"
        )
        add("github-pages", "GitHub Pages", "hosting", ev)

    if "fly-request-id" in h or server_l.startswith("fly/"):
        ev = "header fly-request-id present" if "fly-request-id" in h else f"server: {server}"
        add("fly", "Fly.io", "hosting", ev)

    if "x-render-origin-server" in h:
        add("render", "Render", "hosting", "header x-render-origin-server present")

    if "x-shopify-stage" in h or "x-shopid" in h or "shopify" in server_l:
        add("shopify", "Shopify", "platform", "Shopify response header present")

    if "x-wix-request-id" in h or "pepyaka" in server_l:
        add("wix", "Wix", "platform", "Wix response header present")

    if (
        "api.w.org" in h.get("link", "").lower()
        or "x-pingback" in h
        or "wp engine" in x_powered_l
    ):
        add("wordpress", "WordPress", "cms", "WordPress API/pingback header present")

    if "x-drupal-cache" in h or "drupal" in h.get("x-generator", "").lower():
        add("drupal", "Drupal", "cms", "Drupal cache/generator header present")

    if "next.js" in x_powered_l:
        add("nextjs", "Next.js", "framework", f"x-powered-by: {x_powered}")

    if "express" in x_powered_l:
        add("express", "Express", "framework", f"x-powered-by: {x_powered}")

    if "php" in x_powered_l:
        add("php", "PHP", "framework", f"x-powered-by: {x_powered}")

    if "asp.net" in x_powered_l:
        add("aspnet", "ASP.NET", "framework", f"x-powered-by: {x_powered}")

    for srv_id, srv_label in (
        ("nginx", "nginx"),
        ("apache", "Apache"),
        ("microsoft-iis", "IIS"),
        ("iis", "IIS"),
        ("litespeed", "LiteSpeed"),
        ("caddy", "Caddy"),
    ):
        if server_l.startswith(srv_id):
            ver_match = re.match(rf"^{re.escape(srv_id)}/([^\s;]+)", server_l)
            lbl = f"{srv_label} {ver_match.group(1)}" if ver_match else srv_label
            key = "iis" if srv_id == "microsoft-iis" else srv_id
            add(key, lbl, "server", f"server: {server}")
            break

    if "h3" in h.get("alt-svc", "").lower():
        add("http3", "HTTP/3", "platform", "alt-svc advertises h3")

    ordered = sorted(pills.values(), key=lambda p: (_CATEGORY_ORDER.get(p.category, 9), p.label))
    return ordered[:12]


async def _probe_target(host: str) -> SafeFetchResult | None:
    for scheme in ("https", "http"):
        try:
            return await safe_fetch(
                f"{scheme}://{host}/",
                method="GET",
                allowed_host=host,
                allow_cross_host_redirects=True,
                stream_only=True,
                timeout_s=12.0,
                max_hops=5,
            )
        except ApiError as exc:
            if exc.code in ("INVALID_DOMAIN", "BLOCKED_DOMAIN"):
                raise
            continue
        except Exception:
            continue
    return None


async def build_headers_response(
    domain_info: DomainInfo,
    *,
    probe_fn=_probe_target,
) -> tuple[HeadersResponse, bool]:
    """Compute or fetch cached HeadersResponse. Returns (response, was_cache_miss)."""
    host = domain_info.host
    cache_key = f"headers:{host}"
    now = datetime.now(UTC)

    cached = await cache_store.get(cache_key)
    if cached is not None and cached.is_fresh(now):
        resp = HeadersResponse.model_validate(
            {**cached.payload, "cache": cached.meta(hit=True, stale=False).model_dump()}
        )
        return resp, False

    async def _compute() -> HeadersResponse:
        res = await probe_fn(host)
        if res is None:
            resp_obj = HeadersResponse(
                domain=domain_info,
                generated_at=datetime.now(UTC).isoformat(),
                reachable=False,
                final_url=None,
                redirect_chain=[],
                status=None,
                http_version=None,
                response_ms=None,
                pills=[],
                security_headers=SecurityHeadersPresence(
                    hsts=False,
                    csp=False,
                    x_frame_options=False,
                    x_content_type_options=False,
                    referrer_policy=False,
                    permissions_policy=False,
                ),
                public_headers={},
                cache={
                    "hit": False,
                    "fetched_at": datetime.now(UTC).isoformat(),
                    "expires_at": datetime.now(UTC).isoformat(),
                    "stale": False,
                },
            )
        else:
            raw_h = res.headers
            sec = SecurityHeadersPresence(
                hsts="strict-transport-security" in raw_h,
                csp="content-security-policy" in raw_h,
                x_frame_options="x-frame-options" in raw_h,
                x_content_type_options="x-content-type-options" in raw_h,
                referrer_policy="referrer-policy" in raw_h,
                permissions_policy="permissions-policy" in raw_h,
            )
            resp_obj = HeadersResponse(
                domain=domain_info,
                generated_at=datetime.now(UTC).isoformat(),
                reachable=True,
                final_url=res.final_url,
                redirect_chain=[
                    RedirectHop(url=str(hop["url"]), status=int(hop["status"]))
                    for hop in res.redirect_chain
                ],
                status=res.status,
                http_version=res.http_version,
                response_ms=res.response_ms,
                pills=detect_stack_pills(raw_h),
                security_headers=sec,
                public_headers=filter_public_headers(raw_h),
                cache={
                    "hit": False,
                    "fetched_at": datetime.now(UTC).isoformat(),
                    "expires_at": datetime.now(UTC).isoformat(),
                    "stale": False,
                },
            )

        entry = await cache_store.set(
            key=cache_key,
            kind="headers",
            host=host,
            payload=resp_obj.model_dump(),
            ttl=timedelta(hours=24),
        )
        return HeadersResponse.model_validate(
            {**entry.payload, "cache": entry.meta(hit=False, stale=False).model_dump()}
        )

    result = await cache_store.run_single_flight(cache_key, _compute)
    return result, True
