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

    def __init__(
        self,
        max_requests: int,
        window_seconds: int = 60,
        max_keys: int = 10_000,
    ) -> None:
        if max_requests < 1 or window_seconds < 1 or max_keys < 1:
            raise ValueError("Rate-limit settings must be positive.")
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.max_keys = max_keys
        self._hits: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    def _prune_expired(self, cutoff: float) -> None:
        expired = []
        for stored_key, timestamps in self._hits.items():
            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()
            if not timestamps:
                expired.append(stored_key)
        for stored_key in expired:
            self._hits.pop(stored_key, None)

    def check(self, key: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            dq = self._hits.get(key)
            if dq is not None:
                while dq and dq[0] <= cutoff:
                    dq.popleft()
                if not dq:
                    self._hits.pop(key, None)
                    dq = None

            if dq is None:
                if len(self._hits) >= self.max_keys:
                    self._prune_expired(cutoff)
                if len(self._hits) >= self.max_keys:
                    # Evict the least recently used key to keep memory bounded.
                    oldest_key = min(self._hits, key=lambda stored: self._hits[stored][-1])
                    self._hits.pop(oldest_key, None)
                dq = deque()
                self._hits[key] = dq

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
