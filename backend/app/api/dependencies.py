"""FastAPI dependency providers."""

from __future__ import annotations

from fastapi import Depends, Request

from backend.app.db.connection import DatabaseManager
from backend.app.repositories.campaign_repository import SQLiteCampaignRepository
from backend.app.services.campaign_service import CampaignService


def get_db_manager(request: Request) -> DatabaseManager:
    """Retrieve the application's DatabaseManager instance."""
    return request.app.state.db_manager


def get_campaign_service(
    db_manager: DatabaseManager = Depends(get_db_manager),
) -> CampaignService:
    """Build a CampaignService backed by the SQLite repository."""
    repository = SQLiteCampaignRepository(db_manager)
    return CampaignService(repository)
