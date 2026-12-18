import pytest

from app.errors import ApiError
from app.ratelimit import SlidingWindowLimiter


def test_sliding_window_limiter_bounds_key_retention():
    limiter = SlidingWindowLimiter(max_requests=3, window_seconds=60, max_keys=2)

    limiter.check("client-a")
    limiter.check("client-b")
    limiter.check("client-c")

    assert len(limiter._hits) == 2
    assert set(limiter._hits) == {"client-b", "client-c"}


def test_sliding_window_limiter_prunes_expired_keys_before_eviction(monkeypatch):
    now = [100.0]
    monkeypatch.setattr("app.ratelimit.time.monotonic", lambda: now[0])
    limiter = SlidingWindowLimiter(max_requests=3, window_seconds=60, max_keys=2)

    limiter.check("expired-a")
    limiter.check("expired-b")
    now[0] = 161.0
    limiter.check("fresh-c")

    assert set(limiter._hits) == {"fresh-c"}


def test_sliding_window_limiter_still_enforces_request_window():
    limiter = SlidingWindowLimiter(max_requests=2, window_seconds=60, max_keys=4)

    limiter.check("client")
    limiter.check("client")
    with pytest.raises(ApiError) as exc:
        limiter.check("client")

    assert exc.value.code == "RATE_LIMITED"
    assert exc.value.retry_after_s is not None
