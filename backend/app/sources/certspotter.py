from __future__ import annotations

import httpx

from ..config import get_settings
from ..errors import ApiError
from .crtsh import MAX_CERT_ROWS, RawCertRecord, clean_issuer_name


async def fetch_certspotter_records(
    host: str,
    *,
    client: httpx.AsyncClient | None = None,
    max_rows: int = MAX_CERT_ROWS,
) -> tuple[list[RawCertRecord], bool]:
    """Fallback CT source via Certspotter v1 issuances API."""
    settings = get_settings()
    base_url = "https://api.certspotter.com/v1/issuances"
    headers = {"User-Agent": settings.user_agent, "Accept": "application/json"}
    timeout = httpx.Timeout(connect=10.0, read=25.0, write=10.0, pool=10.0)

    own_client = client is None
    http = client or httpx.AsyncClient(timeout=timeout)
    records: list[RawCertRecord] = []
    truncated = False
    after_id: str | None = None

    try:
        while len(records) < max_rows:
            params: dict[str, str] = {
                "domain": host,
                "include_subdomains": "true",
                "expand": "dns_names",
            }
            if after_id:
                params["after"] = after_id

            try:
                # Pass repeated expand params properly
                query = [
                    ("domain", host),
                    ("include_subdomains", "true"),
                    ("expand", "dns_names"),
                    ("expand", "issuer"),
                ]
                if after_id:
                    query.append(("after", after_id))
                resp = await http.get(base_url, params=query, headers=headers, timeout=timeout)
            except httpx.TimeoutException as exc:
                raise ApiError(
                    "UPSTREAM_TIMEOUT",
                    "Certificate fallback timed out right now.",
                    detail=str(exc),
                ) from exc
            except httpx.HTTPError as exc:
                raise ApiError(
                    "UPSTREAM_UNAVAILABLE",
                    "Certificate fallback source is unavailable.",
                    detail=str(exc),
                ) from exc

            if resp.status_code == 429 or resp.status_code >= 500:
                raise ApiError(
                    "UPSTREAM_UNAVAILABLE",
                    "Certificate backup source is busy right now.",
                    detail=f"certspotter HTTP {resp.status_code}",
                )
            if resp.status_code >= 400:
                raise ApiError(
                    "UPSTREAM_BAD_DATA",
                    "Certificate backup source returned an error.",
                    detail=f"certspotter HTTP {resp.status_code}",
                )

            try:
                page = resp.json()
            except ValueError as exc:
                raise ApiError(
                    "UPSTREAM_BAD_DATA",
                    "Certificate backup source returned invalid JSON.",
                    detail=str(exc),
                ) from exc

            if not isinstance(page, list):
                raise ApiError(
                    "UPSTREAM_BAD_DATA",
                    "Certificate backup source returned unexpected payload.",
                )

            if not page:
                break

            last_page_id: str | None = None
            for item in page:
                if len(records) >= max_rows:
                    truncated = True
                    break
                if not isinstance(item, dict):
                    continue
                item_id = str(item.get("id") or "")
                if item_id:
                    last_page_id = item_id

                dns_names = [
                    str(n).strip() for n in (item.get("dns_names") or []) if str(n).strip()
                ]
                not_before = str(item.get("not_before") or "")[:10]
                not_after = str(item.get("not_after") or "")[:10]
                if not not_before:
                    continue

                issuer_obj = item.get("issuer") or {}
                issuer_raw = (
                    issuer_obj.get("friendly_name")
                    or issuer_obj.get("name")
                    or ""
                    if isinstance(issuer_obj, dict)
                    else str(issuer_obj)
                )
                dedup_key = str(
                    item.get("tbs_sha256")
                    or item.get("cert_sha256")
                    or item_id
                    or f"{not_before}:{len(records)}"
                )
                records.append(
                    RawCertRecord(
                        cert_id=None,
                        dedup_key=dedup_key,
                        issuer_display=clean_issuer_name(issuer_raw),
                        names=dns_names,
                        not_before=not_before,
                        not_after=not_after or not_before,
                    )
                )

            if not last_page_id or last_page_id == after_id or len(page) < 100:
                break
            after_id = last_page_id

        return records, truncated
    finally:
        if own_client:
            await http.aclose()
