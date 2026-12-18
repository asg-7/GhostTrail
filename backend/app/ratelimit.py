from __future__ import annotations

import threading
import time
from collections import deque

from fastapi import Request
from slowapi import Limiter

from .config import get_settings
from .errors import ApiError


def get_client_ip(request: Request) -> str:
    """Extract client IP, honoring first X-Forwarded-For hop only when TRUST_PROXY=true."""
    settings = get_settings()
    if settings.trust_proxy:
        xff = request.headers.get("x-forwarded-for")
        if xff:
            first = xff.split(",", 1)[0].strip()
            if first:
                return first
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


limiter = Limiter(key_func=get_client_ip)


class SlidingWindowLimiter:
    """In-memory sliding-window rate limiter (e.g. 12/min cache-miss limiter)."""

    def __init__(self, max_requests: int, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def check(self, key: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            dq = self._hits.get(key)
            if dq is None:
                dq = deque()
                self._hits[key] = dq
            while dq and dq[0] <= cutoff:
                dq.popleft()
            if len(dq) >= self.max_requests:
                retry_after = max(1, int(self.window_seconds - (now - dq[0])) + 1)
                raise ApiError(
                    "RATE_LIMITED",
                    "Too many fresh lookups right now. Please wait a moment and try again.",
                    retry_after_s=retry_after,
                )
            dq.append(now)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


miss_rate_limiter = SlidingWindowLimiter(max_requests=12, window_seconds=60)
all_rate_limiter = SlidingWindowLimiter(max_requests=60, window_seconds=60)


def enforce_general_rate_limit(request: Request) -> None:
    """Enforce 60/minute per IP across /api/* endpoints."""
    all_rate_limiter.check(get_client_ip(request))


def enforce_miss_rate_limit(request: Request) -> None:
    """Enforce 12/minute per IP on cache misses before upstream calls."""
    miss_rate_limiter.check(get_client_ip(request))
