from __future__ import annotations

from fastapi import APIRouter, Query, Request

from ..domain import normalize_domain
from ..models import SummaryResponse
from ..ratelimit import enforce_general_rate_limit
from ..services.summary import build_summary_response

router = APIRouter(prefix="/api", tags=["summary"])


@router.get("/summary", response_model=SummaryResponse)
async def get_summary(
    request: Request, domain: str = Query(..., min_length=1, max_length=300)
) -> SummaryResponse:
    enforce_general_rate_limit(request)
    info = normalize_domain(domain)
    return await build_summary_response(info)
