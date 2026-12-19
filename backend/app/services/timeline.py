from __future__ import annotations

import asyncio
import logging
from datetime import UTC, datetime, timedelta
from urllib.parse import unquote, urljoin, urlsplit

from ..cache import cache_store
from ..errors import ApiError
from ..models import (
    DomainInfo,
    ForgottenPage,
    ForgottenPageCurrent,
    PageState,
    RedirectHop,
    Snapshot,
    TimelineResponse,
    TimelineStats,
    YearsRange,
)
from ..netsafe import safe_fetch
from ..sources.wayback import query_cdx

logger = logging.getLogger("ghosttrail.timeline")

_SKIP_EXTENSIONS = frozenset(
    {
        "js",
        "css",
        "png",
        "jpg",
        "jpeg",
        "gif",
        "svg",
        "ico",
        "webp",
        "avif",
        "woff",
        "woff2",
        "ttf",
        "eot",
        "map",
        "json",
        "xml",
        "txt",
        "pdf",
        "zip",
        "gz",
        "mp4",
        "mp3",
    }
)

_SKIP_PREFIXES = (
    "/wp-json",
    "/wp-content",
    "/wp-includes",
    "/wp-admin",
    "/cdn-cgi",
    "/_next",
    "/static",
    "/assets",
    "/api",
    "/xmlrpc.php",
    "/feed",
)

_HIGH_VALUE_SEGMENTS = frozenset(
    {
        "careers",
        "jobs",
        "beta",
        "promo",
        "offers",
        "deals",
        "sale",
        "about",
        "team",
        "press",
        "pricing",
        "labs",
        "partners",
        "events",
        "contest",
        "campaign",
        "launch",
        "signup",
        "register",
        "referral",
        "status",
        "blog",
        "news",
    }
)


def _format_wayback_date(ts: str) -> str:
    if len(ts) >= 8 and ts[:8].isdigit():
        return f"{ts[0:4]}-{ts[4:6]}-{ts[6:8]}"
    return f"{datetime.now(UTC).year}-01-01"


def _build_snapshots(
    host: str, apex_rows: list[list[str]], www_rows: list[list[str]]
) -> list[Snapshot]:
    by_year: dict[int, tuple[int, str, str, str | None]] = {}

    def _ingest(rows: list[list[str]], priority: int) -> None:
        for row in rows:
            if len(row) < 2:
                continue
            ts, original = row[0].strip(), row[1].strip()
            digest = row[4].strip() if len(row) >= 5 and row[4].strip() else None
            if len(ts) < 4 or not ts[:4].isdigit():
                continue
            year = int(ts[:4])
            existing = by_year.get(year)
            if existing is None:
                by_year[year] = (priority, ts, original, digest)
            else:
                ex_prio, ex_ts, _, _ = existing
                if (priority < ex_prio) or (priority == ex_prio and ts < ex_ts):
                    by_year[year] = (priority, ts, original, digest)

    _ingest(apex_rows, 0)
    _ingest(www_rows, 1)

    snapshots: list[Snapshot] = []
    for year in sorted(by_year):
        _, ts, original, digest = by_year[year]
        snapshots.append(
            Snapshot(
                year=year,
                timestamp=ts,
                original=original,
                statuscode=200,
                digest=digest,
                replay_url=f"https://web.archive.org/web/{ts}if_/{original}",
                archive_url=f"https://web.archive.org/web/{ts}/{original}",
            )
        )
    return snapshots


def _normalize_forgotten_path(raw_url: str, host: str) -> str | None:
    try:
        parsed = urlsplit(raw_url.strip())
    except ValueError:
        return None
    if parsed.scheme.lower() not in ("http", "https"):
        return None
    u_host = (parsed.hostname or "").lower().rstrip(".")
    if u_host not in (host, f"www.{host}"):
        return None
    if parsed.query.count("=") > 2:
        return None

    # Preserve the exact URL path (including case, escaping, repeated separators,
    # and a meaningful trailing slash) for requests and archive output.
    path = parsed.path or "/"

    comparison_path = _path_for_matching(path)
    segments = [s for s in comparison_path.split("/") if s]
    if len(segments) > 4:
        return None
    return path


def _path_for_matching(path: str) -> str:
    """Return a normalized, case-insensitive path for filtering and scoring only."""
    comparison_path = unquote(path).lower().strip()
    if not comparison_path.startswith("/"):
        comparison_path = f"/{comparison_path}"
    while "//" in comparison_path:
        comparison_path = comparison_path.replace("//", "/")
    if len(comparison_path) > 1:
        comparison_path = comparison_path.rstrip("/")
    return comparison_path

def _path_score_reasons(path: str, first_seen_year: int, current_year: int) -> list[str]:
    comparison_path = _path_for_matching(path)
    segments = [segment for segment in comparison_path.split("/") if segment]
    reasons: list[str] = []

    if any(segment in _HIGH_VALUE_SEGMENTS for segment in segments):
        reasons.append("Contains a commonly useful section name")
    if len(segments) == 1:
        reasons.append("Short, one-level path")
    elif len(segments) == 2:
        reasons.append("Shallow, two-level path")

    age_years = max(0, current_year - first_seen_year)
    age_band = (age_years // 5) * 5
    if age_band:
        reasons.append(f"Archived at least {age_band} years ago")
    if len(comparison_path) > 30:
        reasons.append("Longer paths receive a small ranking penalty")

    return reasons or ["No strong path-shape or age signal"]


def _score_path(path: str, first_seen_year: int, current_year: int) -> int:
    comparison_path = _path_for_matching(path)
    segments = [s for s in comparison_path.split("/") if s]
    score = 0
    if any(seg in _HIGH_VALUE_SEGMENTS for seg in segments):
        score += 5
    if len(segments) == 1:
        score += 3
    elif len(segments) == 2:
        score += 2
    age_years = max(0, current_year - first_seen_year)
    score += min(3, age_years // 5)
    if len(comparison_path) > 30:
        score -= (len(comparison_path) - 30) // 10
    return score


_MAX_PATH_REDIRECT_HOPS = 4


async def _check_page_liveness(
    url: str,
    allowed_host: str,
    *,
    fetch_fn=safe_fetch,
) -> ForgottenPageCurrent:
    checked_at = datetime.now(UTC).isoformat()
    current_url = url
    visited: set[str] = {current_url}
    redirect_chain: list[RedirectHop] = []

    try:
        for _ in range(_MAX_PATH_REDIRECT_HOPS + 1):
            res = await fetch_fn(
                current_url,
                method="HEAD",
                allowed_host=allowed_host,
                allow_cross_host_redirects=False,
                stream_only=True,
                timeout_s=6.0,
                max_hops=0,
            )
            if res.status in (403, 405, 501):
                res = await fetch_fn(
                    current_url,
                    method="GET",
                    allowed_host=allowed_host,
                    allow_cross_host_redirects=False,
                    stream_only=True,
                    timeout_s=6.0,
                    max_hops=0,
                )

            if res.status in (301, 302, 303, 307, 308):
                raw_location = res.headers.get("location")
                redirect_chain.append(RedirectHop(url=current_url, status=res.status))
                if not raw_location:
                    return ForgottenPageCurrent(
                        state="redirected",
                        status=res.status,
                        location=None,
                        final_url=None,
                        redirect_chain=redirect_chain,
                        chain_complete=False,
                        incomplete_reason="Redirect response omitted a Location header.",
                        checked_at=checked_at,
                    )

                next_url = urljoin(current_url, raw_location.strip())
                parsed_next = urlsplit(next_url)
                next_host = (parsed_next.hostname or "").lower().rstrip(".")
                same_domain = (
                    parsed_next.scheme.lower() in ("http", "https")
                    and bool(next_host)
                    and (next_host == allowed_host or next_host.endswith(f".{allowed_host}"))
                )
                if not same_domain:
                    return ForgottenPageCurrent(
                        state="redirected",
                        status=res.status,
                        location=next_url,
                        final_url=None,
                        redirect_chain=redirect_chain,
                        chain_complete=False,
                        incomplete_reason="Redirect leaves the target domain; external destination was not probed.",
                        checked_at=checked_at,
                    )
                if next_url in visited:
                    return ForgottenPageCurrent(
                        state="redirected",
                        status=res.status,
                        location=next_url,
                        final_url=None,
                        redirect_chain=redirect_chain,
                        chain_complete=False,
                        incomplete_reason="Redirect loop detected within target domain.",
                        checked_at=checked_at,
                    )
                if len(redirect_chain) >= _MAX_PATH_REDIRECT_HOPS:
                    return ForgottenPageCurrent(
                        state="redirected",
                        status=res.status,
                        location=next_url,
                        final_url=None,
                        redirect_chain=redirect_chain,
                        chain_complete=False,
                        incomplete_reason=f"Stopped after {_MAX_PATH_REDIRECT_HOPS} redirect hops.",
                        checked_at=checked_at,
                    )
                visited.add(next_url)
                current_url = next_url
                continue

            state: PageState
            location: str | None = current_url if redirect_chain else None
            if res.status == 200:
                state = "redirected" if redirect_chain else "alive"
            elif res.status in (404, 410):
                state = "gone"
            elif res.status in (401, 403, 429):
                state = "blocked"
            else:
                state = "error"

            return ForgottenPageCurrent(
                state=state,
                status=res.status,
                location=location,
                final_url=current_url,
                redirect_chain=redirect_chain,
                chain_complete=True,
                incomplete_reason=None,
                checked_at=checked_at,
            )

        return ForgottenPageCurrent(
            state="redirected",
            status=redirect_chain[-1].status if redirect_chain else None,
            location=current_url,
            final_url=None,
            redirect_chain=redirect_chain,
            chain_complete=False,
            incomplete_reason=f"Stopped after {_MAX_PATH_REDIRECT_HOPS} redirect hops.",
            checked_at=checked_at,
        )
    except Exception:
        return ForgottenPageCurrent(
            state="redirected" if redirect_chain else "error",
            status=redirect_chain[-1].status if redirect_chain else None,
            location=current_url if redirect_chain else None,
            final_url=None,
            redirect_chain=redirect_chain,
            chain_complete=False if redirect_chain else True,
            incomplete_reason="Redirect chain could not be checked further." if redirect_chain else None,
            checked_at=checked_at,
        )


async def build_timeline_response(
    domain_info: DomainInfo,
    *,
    include_paths: bool = True,
    cdx_fn=query_cdx,
    liveness_fn=_check_page_liveness,
) -> tuple[TimelineResponse, bool]:
    """Compute or fetch cached TimelineResponse. Returns (response, was_cache_miss)."""
    host = domain_info.host
    cache_key = f"timeline:full:{host}" if include_paths else f"timeline:v2:{host}"
    now = datetime.now(UTC)

    cached = await cache_store.get(cache_key)
    if cached is not None and cached.is_fresh(now):
        resp = TimelineResponse.model_validate(
            {**cached.payload, "cache": cached.meta(hit=True, stale=False).model_dump()}
        )
        return resp, False

    neg = cache_store.get_negative(cache_key)
    if neg is not None:
        if cached is not None and cached.is_within_stale_window(now):
            resp = TimelineResponse.model_validate(
                {**cached.payload, "cache": cached.meta(hit=True, stale=True).model_dump()}
            )
            return resp, False
        raise ApiError(
            neg.error_code,  # type: ignore[arg-type]
            neg.message,
            status_code=neg.status_code,
            retry_after_s=neg.retry_after_s,
        )

    async def _compute() -> TimelineResponse:
        try:
            def _snap_query(target: str) -> list[tuple[str, str]]:
                return [
                    ("url", target),
                    ("output", "json"),
                    ("fl", "timestamp,original,statuscode,mimetype,digest"),
                    ("filter", "statuscode:200"),
                    ("filter", "mimetype:text/html"),
                    ("collapse", "timestamp:4"),
                ]

            def _fp_query(target: str) -> list[tuple[str, str]]:
                return [
                    ("url", f"{target}/*"),
                    ("output", "json"),
                    ("fl", "original,timestamp"),
                    ("filter", "statuscode:200"),
                    ("filter", "mimetype:text/html"),
                    ("collapse", "urlkey"),
                    ("limit", "10000"),
                ]

            snap_tasks = [cdx_fn(_snap_query(host))]
            if not host.startswith("www."):
                snap_tasks.append(cdx_fn(_snap_query(f"www.{host}")))

            if include_paths:
                # Snapshot and historical-path CDX requests are independent.
                fp_task = cdx_fn(_fp_query(host))
                fp_rows, snap_results = await asyncio.gather(
                    fp_task,
                    asyncio.gather(*snap_tasks),
                )
            else:
                fp_rows = []
                snap_results = await asyncio.gather(*snap_tasks)
        except ApiError as exc:
            if cached is not None and cached.is_within_stale_window(datetime.now(UTC)):
                return TimelineResponse.model_validate(
                    {**cached.payload, "cache": cached.meta(hit=True, stale=True).model_dump()}
                )
            cache_store.set_negative(
                cache_key,
                error_code=exc.code,
                message=exc.message,
                status_code=exc.status_code,
                retry_after_s=exc.retry_after_s,
            )
            raise

        apex_rows = snap_results[0]
        www_rows = snap_results[1] if len(snap_results) > 1 else []
        snapshots = _build_snapshots(host, apex_rows, www_rows)

        forgotten_pages: list[ForgottenPage] = []
        html_paths_seen = 0
        paths_checked = 0

        if include_paths:
            # Optional www.* forgotten paths query if < 50 rows and apex
            if len(fp_rows) < 50 and host == domain_info.registrable:
                try:
                    www_fp = await cdx_fn(_fp_query(f"www.{host}"))
                    fp_rows = [*fp_rows, *www_fp]
                except ApiError:
                    pass

            current_year = datetime.now(UTC).year
            earliest_by_path: dict[str, tuple[str, str]] = {}

            for row in fp_rows:
                if len(row) < 2:
                    continue
                raw_orig, ts = row[0].strip(), row[1].strip()
                if len(ts) < 4 or not ts[:4].isdigit():
                    continue
                path = _normalize_forgotten_path(raw_orig, host)
                if path is None:
                    continue
                html_paths_seen += 1
                comparison_path = _path_for_matching(path)
                if comparison_path == "/":
                    continue
                if any(comparison_path.startswith(p) for p in _SKIP_PREFIXES):
                    continue
                last_seg = comparison_path.rsplit("/", 1)[-1]
                if "." in last_seg:
                    ext = last_seg.rsplit(".", 1)[-1]
                    if ext in _SKIP_EXTENSIONS:
                        continue

                existing = earliest_by_path.get(path)
                if existing is None or ts < existing[0]:
                    earliest_by_path[path] = (ts, raw_orig)

            scored: list[tuple[int, str, str, str]] = []
            for path, (ts, raw_orig) in earliest_by_path.items():
                fy = int(ts[:4])
                sc = _score_path(path, fy, current_year)
                scored.append((sc, path, ts, raw_orig))

            scored.sort(key=lambda item: (-item[0], item[2], item[1]))
            top_40 = scored[:40]

            live_check_limit = 12
            live_sem = asyncio.Semaphore(6)

            async def _guarded_check(url: str) -> ForgottenPageCurrent:
                async with live_sem:
                    return await liveness_fn(url, host)

            live_check_tasks = [
                _guarded_check(f"https://{host}{item[1]}") for item in top_40[:live_check_limit]
            ]
            live_results = await asyncio.gather(*live_check_tasks)
            paths_checked = len(live_results)

            for idx, (sc, path, ts, raw_orig) in enumerate(top_40):
                fy = int(ts[:4])
                current_state = live_results[idx] if idx < len(live_results) else None
                forgotten_pages.append(
                    ForgottenPage(
                        path=path,
                        url=f"https://{host}{path}",
                        first_seen=_format_wayback_date(ts),
                        first_seen_year=fy,
                        wayback_timestamp=ts,
                        archive_url=f"https://web.archive.org/web/{ts}/{raw_orig}",
                        replay_url=f"https://web.archive.org/web/{ts}if_/{raw_orig}",
                        score=sc,
                        score_reasons=_path_score_reasons(path, fy, current_year),
                        current=current_state,
                    )
                )

        current_year = datetime.now(UTC).year
        first_snap_year = snapshots[0].year if snapshots else None
        resp_obj = TimelineResponse(
            domain=domain_info,
            generated_at=datetime.now(UTC).isoformat(),
            years=YearsRange(first=first_snap_year, last=current_year),
            snapshots=snapshots,
            forgotten_pages=forgotten_pages,
            stats=TimelineStats(
                html_paths_seen=html_paths_seen,
                paths_checked=paths_checked,
            ),
            cache={
                "hit": False,
                "fetched_at": datetime.now(UTC).isoformat(),
                "expires_at": datetime.now(UTC).isoformat(),
                "stale": False,
            },
        )
        entry = await cache_store.set(
            key=cache_key,
            kind="timeline",
            host=host,
            payload=resp_obj.model_dump(),
            ttl=timedelta(days=7),
        )
        return TimelineResponse.model_validate(
            {**entry.payload, "cache": entry.meta(hit=False, stale=False).model_dump()}
        )

    result = await cache_store.run_single_flight(cache_key, _compute)
    return result, True
