from __future__ import annotations

from datetime import UTC, datetime

from ..cache import cache_store
from ..errors import ApiError
from ..models import DomainInfo, SummaryResponse


async def build_summary_response(domain_info: DomainInfo) -> SummaryResponse:
    """Return cache-only SummaryResponse for OG images. Never triggers upstream calls."""
    host = domain_info.host
    certs_entry = await cache_store.get(f"certs:{host}")
    timeline_entry = await cache_store.get(f"timeline:{host}")
    headers_entry = await cache_store.get(f"headers:{host}")

    if certs_entry is None and timeline_entry is None:
        raise ApiError(
            "NOT_CACHED",
            f"No cached scan exists yet for {host}.",
        )

    first_cert_year: int | None = None
    subdomains_then: int | None = None
    subdomains_now: int | None = None
    by_bucket: dict[str, int] | None = None
    generated_at = datetime.now(UTC).isoformat()

    if certs_entry is not None:
        cp = certs_entry.payload
        years = cp.get("years") or {}
        first_cert_year = years.get("first")
        summary = cp.get("summary") or {}
        subdomains_now = summary.get("total_subdomains")
        by_bucket = summary.get("by_bucket")
        cum = summary.get("cumulative_by_year") or []
        if first_cert_year is not None:
            for item in cum:
                if item.get("year") == first_cert_year:
                    subdomains_then = item.get("count")
                    break
        generated_at = str(cp.get("generated_at") or generated_at)

    first_snapshot_year: int | None = None
    if timeline_entry is not None:
        tp = timeline_entry.payload
        years = tp.get("years") or {}
        first_snapshot_year = years.get("first")
        if certs_entry is None:
            generated_at = str(tp.get("generated_at") or generated_at)

    stack_labels: list[str] = []
    if headers_entry is not None:
        hp = headers_entry.payload
        pills = hp.get("pills") or []
        stack_labels = [str(p.get("label")) for p in pills[:4] if p.get("label")]

    return SummaryResponse(
        domain=domain_info,
        first_cert_year=first_cert_year,
        first_snapshot_year=first_snapshot_year,
        subdomains_then=subdomains_then,
        subdomains_now=subdomains_now,
        by_bucket=by_bucket,
        stack_labels=stack_labels,
        generated_at=generated_at,
    )
