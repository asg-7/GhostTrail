import asyncio
from datetime import UTC, datetime, timedelta

import httpx
import pytest
import respx

from app.cache import CacheEntry, CacheStore
from app.config import get_settings


@pytest.mark.asyncio
async def test_cache_fresh_hit_and_expiry():
    store = CacheStore()
    entry = await store.set(
        key="certs:example.com",
        kind="certs",
        host="example.com",
        payload={"ok": True, "cache": {"stale": True}},
        ttl=timedelta(hours=1),
    )
    assert "cache" not in entry.payload
    got = await store.get("certs:example.com")
    assert got is not None
    assert got.is_fresh(datetime.now(UTC))
    assert got.is_within_stale_window(datetime.now(UTC))

    # Simulate expiry within 30d stale window
    expired = CacheEntry(
        key="certs:old.com",
        kind="certs",
        host="old.com",
        payload={"ok": True},
        fetched_at=datetime.now(UTC) - timedelta(days=10),
        expires_at=datetime.now(UTC) - timedelta(days=1),
    )
    store._mem_set(expired)
    got_expired = await store.get("certs:old.com")
    assert got_expired is not None
    assert not got_expired.is_fresh(datetime.now(UTC))
    assert got_expired.is_within_stale_window(datetime.now(UTC))


@pytest.mark.asyncio
async def test_cache_single_flight_deduplicates_concurrent_calls():
    store = CacheStore()
    calls = 0

    async def work():
        nonlocal calls
        calls += 1
        await asyncio.sleep(0.05)
        return {"count": calls}

    results = await asyncio.gather(
        *[store.run_single_flight("certs:swiggy.com", work) for _ in range(10)]
    )
    assert calls == 1
    assert all(r == {"count": 1} for r in results)


@pytest.mark.asyncio
async def test_cache_negative_ttl():
    store = CacheStore()
    store.set_negative(
        "certs:fail.com",
        error_code="UPSTREAM_TIMEOUT",
        message="timed out",
        status_code=504,
    )
    neg = store.get_negative("certs:fail.com")
    assert neg is not None
    assert neg.error_code == "UPSTREAM_TIMEOUT"


@pytest.mark.asyncio
async def test_cache_supabase_down_falls_back_gracefully(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://example.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "service-secret")
    get_settings.cache_clear()
    store = CacheStore()

    with respx.mock:
        respx.get("https://example.supabase.co/rest/v1/scan_cache").mock(
            side_effect=httpx.ConnectError("down")
        )
        respx.post("https://example.supabase.co/rest/v1/scan_cache").mock(
            return_value=httpx.Response(503)
        )
        assert await store.get("certs:missing.com") is None
        await store.set(
            key="certs:fallback.com",
            kind="certs",
            host="fallback.com",
            payload={"ok": True},
            ttl=timedelta(hours=1),
        )
        assert await store.get("certs:fallback.com") is not None
        assert await store.deep_health_check() == "degraded"

    await store.close()
    get_settings.cache_clear()


@pytest.mark.asyncio
async def test_cache_health_reports_memory_only_when_supabase_is_not_configured(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "")
    get_settings.cache_clear()
    store = CacheStore()

    assert await store.deep_health_check() == "not_configured"

    get_settings.cache_clear()
