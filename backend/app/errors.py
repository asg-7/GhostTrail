from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from .models import ApiErrorBody, ApiErrorDetail, ErrorCode

logger = logging.getLogger("ghosttrail")

ERROR_STATUS_MAP: dict[ErrorCode, int] = {
    "INVALID_DOMAIN": 400,
    "BLOCKED_DOMAIN": 403,
    "NOT_CACHED": 404,
    "RATE_LIMITED": 429,
    "INTERNAL": 500,
    "UPSTREAM_UNAVAILABLE": 502,
    "UPSTREAM_BAD_DATA": 502,
    "UPSTREAM_TIMEOUT": 504,
}


class ApiError(Exception):
    """Domain-typed API exception serialized to ApiErrorBody."""

    def __init__(
        self,
        code: ErrorCode,
        message: str,
        *,
        status_code: int | None = None,
        retry_after_s: int | None = None,
        detail: str | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code or ERROR_STATUS_MAP[code]
        self.retry_after_s = retry_after_s
        self.detail = detail

    def to_response(self) -> JSONResponse:
        body = ApiErrorBody(
            error=ApiErrorDetail(
                code=self.code,
                message=self.message,
                retry_after_s=self.retry_after_s,
                detail=self.detail,
            )
        )
        headers: dict[str, str] = {}
        if self.retry_after_s is not None and self.status_code == 429:
            headers["Retry-After"] = str(self.retry_after_s)
        return JSONResponse(
            status_code=self.status_code,
            content=body.model_dump(exclude_none=True),
            headers=headers,
        )


def register_exception_handlers(app: FastAPI) -> None:
    """Register unified exception handlers on FastAPI app."""

    @app.exception_handler(ApiError)
    async def handle_api_error(_request: Request, exc: ApiError) -> JSONResponse:
        return exc.to_response()

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        return ApiError(
            "INVALID_DOMAIN",
            "That doesn't look like a public domain. Try something like swiggy.com.",
            detail=str(exc.errors()[:1]),
        ).to_response()

    @app.exception_handler(Exception)
    async def handle_unexpected_error(_request: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled error: %s", type(exc).__name__)
        return ApiError(
            "INTERNAL",
            "Something unexpected happened while tracing that domain. Please try again.",
        ).to_response()
