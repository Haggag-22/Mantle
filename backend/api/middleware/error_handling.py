"""Structured error responses.

API endpoints MUST never leak raw tracebacks. This handler converts any
unhandled exception into a structured JSON body and logs the trace.
"""

from __future__ import annotations

import traceback

from fastapi import Request
from fastapi.responses import JSONResponse

from core.logging import get_logger

log = get_logger(__name__)


async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    request_id = getattr(request.state, "request_id", "unknown")
    log.error(
        "unhandled_exception",
        path=request.url.path,
        method=request.method,
        request_id=request_id,
        exc_type=type(exc).__name__,
        exc_message=str(exc),
        traceback=traceback.format_exc(),
    )
    return JSONResponse(
        status_code=500,
        content={
            "error": "internal_server_error",
            "message": "An unexpected error occurred. Please retry or contact support.",
            "request_id": request_id,
        },
    )
