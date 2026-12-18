from __future__ import annotations

from datetime import UTC, datetime

from fastapi import APIRouter, Query

from ..cache import cache_store
from ..config import get_settings
from ..models import HealthResponse

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthResponse, response_model_exclude_none=True)
async def health(deep: int = Query(default=0)) -> HealthResponse:
    settings = get_settings()
    cache_status = await cache_store.deep_health_check() if deep == 1 else None
    return HealthResponse(
        status="ok",
        time=datetime.now(UTC).isoformat(),
        version=settings.app_version,
        cache_configuration="supabase" if settings.supabase_configured else "memory",
        cache_persistence="persistent" if settings.supabase_configured else "process-local",
        cache_health=cache_status,
    )
