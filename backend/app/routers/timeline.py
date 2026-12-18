from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Query, Request

from ..cache import cache_store
from ..domain import normalize_domain
from ..models import TimelineResponse
from ..ratelimit import enforce_general_rate_limit, enforce_miss_rate_limit
from ..services.timeline import build_timeline_response

router = APIRouter(prefix="/api", tags=["timeline"])


@router.get("/timeline", response_model=TimelineResponse)
async def get_timeline(
    request: Request, domain: str = Query(..., min_length=1, max_length=300)
) -> TimelineResponse:
    enforce_general_rate_limit(request)
    info = normalize_domain(domain)
    cached = await cache_store.get(f"timeline:{info.host}")
    if cached is None or not cached.is_fresh(datetime.now(UTC)):
        enforce_miss_rate_limit(request)
    resp, _ = await build_timeline_response(info)
    return resp
