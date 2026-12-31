"""FastAPI application factory and entrypoint for LaunchDesk."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from backend.app.api.routes import campaigns, health, public
from backend.app.core.config import Settings, get_settings
from backend.app.core.exceptions import (
    CampaignNotFoundError,
    DatabaseError,
    DuplicateSlugError,
    InvalidStatusTransitionError,
    ValidationError,
)
from backend.app.core.security import RateLimitMiddleware, SecurityHeadersMiddleware
from backend.app.db.connection import DatabaseManager
from backend.app.mcp.server import create_mcp_server, create_protected_mcp_asgi_app

logger = logging.getLogger(__name__)


def _register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(CampaignNotFoundError)
    async def not_found_handler(_: Request, exc: CampaignNotFoundError) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_404_NOT_FOUND,
            content={"detail": str(exc)},
        )

    @app.exception_handler(DuplicateSlugError)
    async def duplicate_slug_handler(_: Request, exc: DuplicateSlugError) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={"detail": str(exc)},
        )

    @app.exception_handler(InvalidStatusTransitionError)
    async def invalid_transition_handler(
        _: Request, exc: InvalidStatusTransitionError
    ) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content={"detail": str(exc)},
        )

    @app.exception_handler(ValidationError)
    async def validation_error_handler(_: Request, exc: ValidationError) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={"detail": str(exc)},
        )

    @app.exception_handler(DatabaseError)
    async def database_error_handler(_: Request, exc: DatabaseError) -> JSONResponse:
        logger.exception("Internal database error: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "An internal database error occurred."},
        )

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(_: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled internal error: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "An unexpected internal error occurred."},
        )


def create_app(
    settings: Settings | None = None,
    db_manager: DatabaseManager | None = None,
) -> FastAPI:
    """Create and configure the LaunchDesk FastAPI application."""
    app_settings = settings or get_settings()
    manager = db_manager or DatabaseManager(app_settings.database_url)
    mcp_server = create_mcp_server(db_manager=manager, settings=app_settings)
    mcp_asgi_app = create_protected_mcp_asgi_app(mcp_server, app_settings)

    @asynccontextmanager
    async def lifespan(app_instance: FastAPI) -> AsyncIterator[None]:
        app_instance.state.settings = app_settings
        app_instance.state.db_manager = manager
        app_instance.state.mcp_server = mcp_server
        manager.initialize()
        async with mcp_server.session_manager.run():
            yield
        manager.close()

    app = FastAPI(
        title=app_settings.app_name,
        description=(
            "LaunchDesk is an MCP-powered marketing campaign management platform. "
            "This REST API manages campaign persistence, lifecycle states, and public campaign delivery."
        ),
        version="0.1.0",
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )

    app.state.settings = app_settings
    app.state.db_manager = manager

    app.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.add_middleware(SecurityHeadersMiddleware)
    if app_settings.rate_limit_per_minute > 0:
        app.add_middleware(
            RateLimitMiddleware,
            max_requests_per_minute=app_settings.rate_limit_per_minute,
        )

    _register_exception_handlers(app)

    app.include_router(health.router)
    app.include_router(campaigns.router)
    app.include_router(public.router)
    app.mount("/mcp", mcp_asgi_app)

    frontend_dir = Path(__file__).resolve().parents[2] / "frontend"
    static_dir = frontend_dir / "static"
    templates_dir = frontend_dir / "templates"

    if static_dir.exists():
        app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")

    @app.get("/", include_in_schema=False)
    def serve_dashboard() -> FileResponse:
        return FileResponse(str(templates_dir / "index.html"))

    @app.get("/c/{slug}", include_in_schema=False)
    def serve_public_campaign_page(slug: str) -> FileResponse:
        return FileResponse(str(templates_dir / "public_campaign.html"))

    return app


app = create_app()
