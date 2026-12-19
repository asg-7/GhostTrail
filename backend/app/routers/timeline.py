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
    request: Request,
    domain: str = Query(..., min_length=1, max_length=300),
    include_paths: bool = Query(default=False),
) -> TimelineResponse:
    enforce_general_rate_limit(request)
    info = normalize_domain(domain)
    prefix = "timeline:full" if include_paths else "timeline:v2"
    cached = await cache_store.get(f"{prefix}:{info.host}")
    if cached is None or not cached.is_fresh(datetime.now(UTC)):
        enforce_miss_rate_limit(request)
    resp, _ = await build_timeline_response(info, include_paths=include_paths)
    return resp
