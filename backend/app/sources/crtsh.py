from __future__ import annotations

import asyncio
import logging
import re
from collections.abc import AsyncIterator
from dataclasses import dataclass

import httpx
import ijson

from ..config import get_settings
from ..errors import ApiError

logger = logging.getLogger("ghosttrail.crtsh")

MAX_CERT_ROWS = 150_000
MAX_BYTES = 60 * 1024 * 1024  # 60 MB

_ISSUER_O_RE = re.compile(r"(?:^|,\s*)O=([^,]+)")
_ISSUER_CN_RE = re.compile(r"(?:^|,\s*)CN=([^,]+)")

_CANONICAL_ISSUERS: tuple[tuple[str, str], ...] = (
    ("let's encrypt", "Let's Encrypt"),
    ("letsencrypt", "Let's Encrypt"),
    ("digicert", "DigiCert"),
    ("sectigo", "Sectigo"),
    ("comodo", "Sectigo"),
    ("globalsign", "GlobalSign"),
    ("google trust services", "Google Trust Services"),
    ("amazon", "Amazon"),
    ("cloudflare", "Cloudflare"),
    ("godaddy", "GoDaddy"),
    ("entrust", "Entrust"),
    ("zerossl", "ZeroSSL"),
)


@dataclass
class RawCertRecord:
    cert_id: int | None
    dedup_key: str
    issuer_display: str
    names: list[str]
    not_before: str
    not_after: str


def clean_issuer_name(raw_issuer: str | None) -> str:
    """Extract readable CA name from X.509 issuer string."""
    if not raw_issuer:
        return "Unknown CA"
    text = raw_issuer.strip()
    lower = text.lower()
    for needle, canonical in _CANONICAL_ISSUERS:
        if needle in lower:
            return canonical

    match = _ISSUER_O_RE.search(text) or _ISSUER_CN_RE.search(text)
    cleaned = match.group(1).strip().strip('"') if match else text
    return cleaned[:40] if cleaned else "Unknown CA"


class _AsyncByteStreamAdapter:
    """Async file-like object over httpx byte chunks enforcing MAX_BYTES."""

    def __init__(self, chunk_iter: AsyncIterator[bytes], max_bytes: int = MAX_BYTES) -> None:
        self._iter = chunk_iter
        self._max_bytes = max_bytes
        self.bytes_read = 0
        self.truncated = False
        self._eof = False

    async def read(self, n: int = -1) -> bytes:
        if self._eof or n == 0:
            return b""
        try:
            chunk = await self._iter.__anext__()
        except StopAsyncIteration:
            self._eof = True
            return b""
        remaining = self._max_bytes - self.bytes_read
        if remaining <= 0:
            self.truncated = True
            self._eof = True
            return b""
        if len(chunk) > remaining:
            self.truncated = True
            self._eof = True
            chunk = chunk[:remaining]
        self.bytes_read += len(chunk)
        return chunk


async def stream_crtsh_records(
    host: str,
    *,
    client: httpx.AsyncClient | None = None,
    max_rows: int = MAX_CERT_ROWS,
    max_bytes: int = MAX_BYTES,
) -> tuple[list[RawCertRecord], bool]:
    """Stream certificate rows from crt.sh without buffering the full body."""
    settings = get_settings()
    url = f"https://crt.sh/?q=%25.{host}&output=json"
    headers = {
        "User-Agent": settings.user_agent,
        "Accept": "application/json",
    }
    timeout = httpx.Timeout(connect=10.0, read=55.0, write=10.0, pool=10.0)

    own_client = client is None
    http = client or httpx.AsyncClient(timeout=timeout)
    last_exc: Exception | None = None

    try:
        for attempt in range(2):
            try:
                async with http.stream("GET", url, headers=headers, timeout=timeout) as resp:
                    if resp.status_code >= 500:
                        raise ApiError(
                            "UPSTREAM_UNAVAILABLE",
                            "crt.sh is temporarily unavailable. Showing everything else; "
                            "try the graph again in a minute.",
                            detail=f"crt.sh HTTP {resp.status_code}",
                        )
                    if resp.status_code >= 400:
                        raise ApiError(
                            "UPSTREAM_BAD_DATA",
                            "crt.sh rejected the lookup for this domain.",
                            detail=f"crt.sh HTTP {resp.status_code}",
                        )

                    adapter = _AsyncByteStreamAdapter(resp.aiter_bytes(65536), max_bytes=max_bytes)
                    records: list[RawCertRecord] = []
                    truncated = False

                    try:
                        async for item in ijson.items_async(adapter, "item"):
                            if len(records) >= max_rows:
                                truncated = True
                                break
                            if not isinstance(item, dict):
                                continue

                            name_value = str(item.get("name_value") or "")
                            common_name = str(item.get("common_name") or "")
                            raw_names = [
                                n.strip()
                                for n in (name_value + "\n" + common_name).splitlines()
                                if n.strip()
                            ]
                            not_before = str(item.get("not_before") or "")[:10]
                            not_after = str(item.get("not_after") or "")[:10]
                            if not not_before:
                                continue

                            raw_id = item.get("id")
                            cert_id = int(raw_id) if isinstance(raw_id, int) else None
                            serial = item.get("serial_number")
                            dedup_key = str(serial or cert_id or f"{not_before}:{len(records)}")

                            records.append(
                                RawCertRecord(
                                    cert_id=cert_id,
                                    dedup_key=dedup_key,
                                    issuer_display=clean_issuer_name(item.get("issuer_name")),
                                    names=raw_names,
                                    not_before=not_before,
                                    not_after=not_after or not_before,
                                )
                            )
                    except ijson.JSONError as exc:
                        if adapter.truncated and records:
                            truncated = True
                        else:
                            raise ApiError(
                                "UPSTREAM_BAD_DATA",
                                "crt.sh returned malformed certificate data.",
                                detail=str(exc),
                            ) from exc

                    return records, (truncated or adapter.truncated)
            except httpx.TimeoutException as exc:
                last_exc = exc
                if attempt == 0:
                    await asyncio.sleep(2.0)
                    continue
                raise ApiError(
                    "UPSTREAM_TIMEOUT",
                    "crt.sh is taking too long right now. Showing everything else; "
                    "try the graph again in a minute.",
                    detail=str(exc),
                ) from exc
            except ApiError as exc:
                if exc.code == "UPSTREAM_UNAVAILABLE" and attempt == 0:
                    last_exc = exc
                    await asyncio.sleep(2.0)
                    continue
                raise
            except httpx.HTTPError as exc:
                last_exc = exc
                if attempt == 0:
                    await asyncio.sleep(2.0)
                    continue
                raise ApiError(
                    "UPSTREAM_UNAVAILABLE",
                    "Couldn't reach crt.sh right now. Showing everything else; "
                    "try the graph again in a minute.",
                    detail=str(exc),
                ) from exc
    finally:
        if own_client:
            await http.aclose()

    raise ApiError(
        "UPSTREAM_UNAVAILABLE",
        "crt.sh is unavailable right now.",
        detail=str(last_exc) if last_exc else None,
    )
