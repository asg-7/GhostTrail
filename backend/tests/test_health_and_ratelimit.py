import pytest
from fastapi.testclient import TestClient

from app.errors import ApiError
from app.main import app
from app.ratelimit import SlidingWindowLimiter


def test_health_endpoint():
    client = TestClient(app)
    resp = client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert "time" in body
    assert "version" in body
    assert body["cache_configuration"] in {"memory", "supabase"}
    assert body["cache_persistence"] in {"process-local", "persistent"}
    assert "cache_health" not in body
    assert resp.headers["x-content-type-options"] == "nosniff"
    assert resp.headers["cache-control"] == "no-store"

    deep = client.get("/api/health?deep=1")
    assert deep.status_code == 200
    assert deep.json()["cache_health"] in {"ok", "degraded", "not_configured"}


def test_rate_limiter_blocks_61st_request():
    limiter = SlidingWindowLimiter(max_requests=60, window_seconds=60)
    for _ in range(60):
        limiter.check("1.2.3.4")

    with pytest.raises(ApiError) as exc_info:
        limiter.check("1.2.3.4")
    assert exc_info.value.code == "RATE_LIMITED"
    assert exc_info.value.status_code == 429
    resp = exc_info.value.to_response()
    assert "retry-after" in {k.lower() for k in resp.headers}
