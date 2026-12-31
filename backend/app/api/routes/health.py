"""Health check API route."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from backend.app.api.dependencies import get_db_manager
from backend.app.core.config import Settings, get_settings
from backend.app.db.connection import DatabaseManager
from backend.app.schemas.campaign import ErrorResponse, HealthResponse

router = APIRouter(prefix="/api", tags=["Health"])


@router.get(
    "/health",
    response_model=HealthResponse,
    responses={500: {"model": ErrorResponse}},
    summary="Health check",
    description="Verify that the LaunchDesk API and database connection are healthy.",
)
def health_check(
    db_manager: DatabaseManager = Depends(get_db_manager),
    settings: Settings = Depends(get_settings),
) -> HealthResponse:
    with db_manager.get_connection() as conn:
        conn.execute("SELECT 1").fetchone()

    return HealthResponse(
        status="ok",
        app=settings.app_name,
        environment=settings.app_env,
        database="connected",
    )
