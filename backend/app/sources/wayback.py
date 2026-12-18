from __future__ import annotations

import asyncio

import httpx

from ..config import get_settings
from ..errors import ApiError

wayback_semaphore = asyncio.Semaphore(3)
CDX_URL = "https://web.archive.org/cdx/search/cdx"


async def query_cdx(
    params: dict[str, str] | list[tuple[str, str]],
    *,
    client: httpx.AsyncClient | None = None,
) -> list[list[str]]:
    """Query the Internet Archive Wayback CDX API with semaphore and generous timeout."""
    settings = get_settings()
    headers = {"User-Agent": settings.user_agent, "Accept": "application/json"}
    timeout = httpx.Timeout(connect=10.0, read=55.0, write=10.0, pool=10.0)

    own_client = client is None
    http = client or httpx.AsyncClient(timeout=timeout)
    try:
        async with wayback_semaphore:
            try:
                resp = await http.get(CDX_URL, params=params, headers=headers, timeout=timeout)
            except httpx.TimeoutException as exc:
                raise ApiError(
                    "UPSTREAM_TIMEOUT",
                    "The Wayback Machine is taking too long right now. "
                    "Everything else is shown; try the timeline again shortly.",
                    detail=str(exc),
                ) from exc
            except httpx.HTTPError as exc:
                raise ApiError(
                    "UPSTREAM_UNAVAILABLE",
                    "Couldn't reach the Wayback Machine right now.",
                    detail=str(exc),
                ) from exc

        if resp.status_code >= 500:
            raise ApiError(
                "UPSTREAM_UNAVAILABLE",
                "The Wayback Machine is temporarily unavailable.",
                detail=f"CDX HTTP {resp.status_code}",
            )
        if resp.status_code >= 400:
            raise ApiError(
                "UPSTREAM_BAD_DATA",
                "The Wayback Machine rejected that archive query.",
                detail=f"CDX HTTP {resp.status_code}",
            )

        text = resp.text.strip()
        if not text:
            return []

        try:
            data = resp.json()
        except ValueError as exc:
            raise ApiError(
                "UPSTREAM_BAD_DATA",
                "The Wayback Machine returned invalid archive data.",
                detail=str(exc),
            ) from exc

        if not isinstance(data, list) or len(data) <= 1:
            return []

        # Row 0 is the CDX header row; remaining rows are data
        rows: list[list[str]] = []
        for row in data[1:]:
            if isinstance(row, list):
                rows.append([str(cell) for cell in row])
        return rows
    finally:
        if own_client:
            await http.aclose()
