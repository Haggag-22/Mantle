"""Mantle backend application entrypoint.

Run locally:
    uvicorn main:app --reload --port 8000

Run in production:
    uvicorn main:app --host 0.0.0.0 --port $PORT
"""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from slowapi.util import get_remote_address

from api.middleware.error_handling import unhandled_exception_handler
from api.middleware.request_id import RequestIdMiddleware
from api.routes import alerts, classify, events, health, heartbeat, policies, shadow_ai, users
from core.config import get_settings
from core.logging import configure_logging, get_logger


def _rate_limit_key(request) -> str:
    """Per-org rate limiting; falls back to IP when unauthenticated."""

    org_id = request.headers.get("x-org-id")
    if org_id:
        return f"org:{org_id}"
    return get_remote_address(request)


def create_app() -> FastAPI:
    configure_logging()
    settings = get_settings()
    log = get_logger("main")

    limiter = Limiter(key_func=_rate_limit_key, default_limits=[settings.rate_limit_per_org])

    app = FastAPI(
        title="Mantle API",
        version="0.1.0",
        description="Backend for Mantle Layer 3 - Employee AI Protection.",
        docs_url="/docs" if not settings.is_production else None,
        redoc_url=None,
    )

    app.state.limiter = limiter
    app.add_middleware(SlowAPIMiddleware)
    app.add_middleware(RequestIdMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Org-Id", "X-Request-ID"],
        expose_headers=["X-Request-ID"],
    )

    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
    app.add_exception_handler(Exception, unhandled_exception_handler)

    app.include_router(health.router)
    app.include_router(alerts.router)
    app.include_router(events.router)
    app.include_router(classify.router)
    app.include_router(policies.router)
    app.include_router(users.router)
    app.include_router(shadow_ai.router)
    app.include_router(heartbeat.router)

    log.info("boot", environment=settings.environment, allowed_origins=settings.allowed_origins)
    return app


app = create_app()
