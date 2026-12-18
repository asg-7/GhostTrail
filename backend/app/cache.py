from __future__ import annotations

import asyncio
import logging
from collections import OrderedDict
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any, Literal

import httpx

from .config import get_settings
from .models import CacheMeta

logger = logging.getLogger("ghosttrail.cache")

CacheKind = Literal["certs", "timeline", "headers"]

MAX_MEMORY_ENTRIES = 500
STALE_RETENTION_DAYS = 30


@dataclass
class CacheEntry:
    key: str
    kind: CacheKind
    host: str
    payload: dict[str, Any]
    fetched_at: datetime
    expires_at: datetime

    def is_fresh(self, now: datetime) -> bool:
        return now < self.expires_at

    def is_within_stale_window(self, now: datetime) -> bool:
        return now < (self.expires_at + timedelta(days=STALE_RETENTION_DAYS))

    def meta(self, *, hit: bool, stale: bool) -> CacheMeta:
        return CacheMeta(
            hit=hit,
            fetched_at=self.fetched_at.astimezone(UTC).isoformat(),
            expires_at=self.expires_at.astimezone(UTC).isoformat(),
            stale=stale,
        )


@dataclass
class NegativeCacheEntry:
    error_code: str
    message: str
    status_code: int
    retry_after_s: int | None
    expires_at: datetime


def _parse_iso(value: str) -> datetime:
    dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


class CacheStore:
    """Supabase scan_cache + in-memory LRU fallback + single-flight + negative cache."""

    def __init__(self) -> None:
        self._memory: OrderedDict[str, CacheEntry] = OrderedDict()
        self._negative: dict[str, NegativeCacheEntry] = {}
        self._inflight: dict[str, asyncio.Future[Any]] = {}
        self._http: httpx.AsyncClient | None = None

    def _get_http(self) -> httpx.AsyncClient:
        if self._http is None or self._http.is_closed:
            self._http = httpx.AsyncClient(
                timeout=httpx.Timeout(connect=3.0, read=5.0, write=5.0, pool=3.0)
            )
        return self._http

    async def close(self) -> None:
        if self._http is not None and not self._http.is_closed:
            await self._http.aclose()
            self._http = None

    def clear_memory(self) -> None:
        self._memory.clear()
        self._negative.clear()

    def _mem_get(self, key: str) -> CacheEntry | None:
        entry = self._memory.get(key)
        if entry is not None:
            self._memory.move_to_end(key)
        return entry

    def _mem_set(self, entry: CacheEntry) -> None:
        self._memory[entry.key] = entry
        self._memory.move_to_end(entry.key)
        while len(self._memory) > MAX_MEMORY_ENTRIES:
            self._memory.popitem(last=False)

    async def _sb_get(self, key: str) -> CacheEntry | None:
        settings = get_settings()
        if not settings.supabase_configured:
            return None
        url = f"{settings.supabase_url.rstrip('/')}/rest/v1/scan_cache"
        headers = {
            "apikey": settings.supabase_service_role_key,
            "Authorization": f"Bearer {settings.supabase_service_role_key}",
            "Accept": "application/json",
        }
        try:
            resp = await self._get_http().get(
                url,
                params={
                    "key": f"eq.{key}",
                    "select": "key,kind,host,payload,fetched_at,expires_at",
                },
                headers=headers,
            )
            if resp.status_code >= 400:
                logger.warning("Supabase cache read failed (%s)", resp.status_code)
                return None
            rows = resp.json()
            if not rows:
                return None
            row = rows[0]
            entry = CacheEntry(
                key=row["key"],
                kind=row["kind"],
                host=row["host"],
                payload=row["payload"],
                fetched_at=_parse_iso(row["fetched_at"]),
                expires_at=_parse_iso(row["expires_at"]),
            )
            self._mem_set(entry)
            return entry
        except Exception as exc:
            logger.warning(
                "Supabase cache read error (%s); using memory fallback",
                type(exc).__name__,
            )
            return None

    async def _sb_upsert(self, entry: CacheEntry) -> None:
        settings = get_settings()
        if not settings.supabase_configured:
            return
        url = f"{settings.supabase_url.rstrip('/')}/rest/v1/scan_cache"
        headers = {
            "apikey": settings.supabase_service_role_key,
            "Authorization": f"Bearer {settings.supabase_service_role_key}",
            "Content-Type": "application/json",
            "Prefer": "resolution=merge-duplicates",
        }
        body = {
            "key": entry.key,
            "kind": entry.kind,
            "host": entry.host,
            "payload": entry.payload,
            "fetched_at": entry.fetched_at.astimezone(UTC).isoformat(),
            "expires_at": entry.expires_at.astimezone(UTC).isoformat(),
        }
        try:
            resp = await self._get_http().post(url, json=body, headers=headers)
            if resp.status_code >= 400:
                logger.warning("Supabase cache write failed (%s)", resp.status_code)
        except Exception as exc:
            logger.warning("Supabase cache write error (%s)", type(exc).__name__)

    async def get(self, key: str) -> CacheEntry | None:
        """Read from memory first, then Supabase if missing."""
        entry = self._mem_get(key)
        if entry is not None:
            return entry
        return await self._sb_get(key)

    async def set(
        self,
        *,
        key: str,
        kind: CacheKind,
        host: str,
        payload: dict[str, Any],
        ttl: timedelta,
    ) -> CacheEntry:
        now = datetime.now(UTC)
        clean_payload = {k: v for k, v in payload.items() if k != "cache"}
        entry = CacheEntry(
            key=key,
            kind=kind,
            host=host,
            payload=clean_payload,
            fetched_at=now,
            expires_at=now + ttl,
        )
        self._mem_set(entry)
        self._negative.pop(key, None)
        await self._sb_upsert(entry)
        return entry

    def get_negative(self, key: str) -> NegativeCacheEntry | None:
        entry = self._negative.get(key)
        if entry is None:
            return None
        if datetime.now(UTC) >= entry.expires_at:
            self._negative.pop(key, None)
            return None
        return entry

    def set_negative(
        self,
        key: str,
        *,
        error_code: str,
        message: str,
        status_code: int,
        retry_after_s: int | None = None,
    ) -> None:
        ttl_s = get_settings().neg_ttl_s
        self._negative[key] = NegativeCacheEntry(
            error_code=error_code,
            message=message,
            status_code=status_code,
            retry_after_s=retry_after_s,
            expires_at=datetime.now(UTC) + timedelta(seconds=ttl_s),
        )

    async def run_single_flight(self, key: str, fn: Callable[[], Awaitable[Any]]) -> Any:
        """Ensure concurrent requests for the same key share one upstream execution."""
        existing = self._inflight.get(key)
        if existing is not None:
            return await asyncio.shield(existing)

        loop = asyncio.get_running_loop()
        future: asyncio.Future[Any] = loop.create_future()
        self._inflight[key] = future
        try:
            result = await fn()
            if not future.done():
                future.set_result(result)
            return result
        except BaseException as exc:
            if not future.done():
                future.set_exception(exc)
            raise
        finally:
            self._inflight.pop(key, None)

    async def deep_health_check(self) -> Literal["ok", "degraded", "not_configured"]:
        settings = get_settings()
        if not settings.supabase_configured:
            return "not_configured"
        url = f"{settings.supabase_url.rstrip('/')}/rest/v1/scan_cache"
        headers = {
            "apikey": settings.supabase_service_role_key,
            "Authorization": f"Bearer {settings.supabase_service_role_key}",
            "Accept": "application/json",
        }
        try:
            resp = await self._get_http().get(
                url,
                params={"select": "key", "limit": "1"},
                headers=headers,
            )
            return "ok" if resp.status_code < 400 else "degraded"
        except Exception:
            return "degraded"


cache_store = CacheStore()
