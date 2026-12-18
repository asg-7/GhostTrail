from __future__ import annotations

from fastapi import APIRouter, Query, Request

from ..domain import normalize_domain
from ..models import CertsResponse
from ..ratelimit import enforce_general_rate_limit, enforce_miss_rate_limit
from ..services.certs import build_certs_response

router = APIRouter(prefix="/api", tags=["certs"])


@router.get("/certs", response_model=CertsResponse)
async def get_certs(
    request: Request, domain: str = Query(..., min_length=1, max_length=300)
) -> CertsResponse:
    enforce_general_rate_limit(request)
    info = normalize_domain(domain)
    from datetime import UTC, datetime

    from ..cache import cache_store

    cached = await cache_store.get(f"certs:{info.host}")
    if cached is None or not cached.is_fresh(datetime.now(UTC)):
        enforce_miss_rate_limit(request)
    resp, _ = await build_certs_response(info)
    return resp
