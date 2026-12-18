from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from .cache import cache_store
from .config import get_settings
from .errors import register_exception_handlers
from .routers import certs, headers, health, summary, timeline

settings = get_settings()
logging.basicConfig(level=getattr(logging, settings.log_level.upper(), logging.INFO))

@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    await cache_store.close()


def create_app() -> FastAPI:
    cfg = get_settings()
    app = FastAPI(
        title="GhostTrail API",
        version=cfg.app_version,
        description="Passive OSINT digital archaeology explorer API.",
        lifespan=lifespan,
    )

    register_exception_handlers(app)

    allow_origin_regex = (
        r"https://ghosttrail-.*\.vercel\.app" if cfg.allow_vercel_previews else None
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cfg.allowed_origins_list,
        allow_origin_regex=allow_origin_regex,
        allow_credentials=False,
        allow_methods=["GET", "OPTIONS"],
        allow_headers=["*"],
    )
    app.add_middleware(GZipMiddleware, minimum_size=1024)

    @app.middleware("http")
    async def security_headers_middleware(request: Request, call_next) -> Response:
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        if request.url.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    app.include_router(health.router)
    app.include_router(certs.router)
    app.include_router(timeline.router)
    app.include_router(headers.router)
    app.include_router(summary.router)
    return app


app = create_app()
