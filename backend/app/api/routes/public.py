"""Public read-only campaign API routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from backend.app.api.dependencies import get_campaign_service
from backend.app.core.cover_library import COVER_LIBRARY
from backend.app.schemas.campaign import ErrorResponse, PublicCampaignResponse
from backend.app.services.campaign_service import CampaignService

router = APIRouter(prefix="/api/public", tags=["Public Campaigns"])


@router.get(
    "/covers",
    summary="List available campaign cover images",
    description="Return the curated local WebP cover image library with alt text and URLs.",
)
def list_cover_images() -> dict[str, list[dict[str, str]]]:
    return {"items": [asset.to_dict() for asset in COVER_LIBRARY]}


@router.get(
    "/campaigns/{slug}",
    response_model=PublicCampaignResponse,
    responses={404: {"model": ErrorResponse}},
    summary="Get a published campaign by slug",
    description="Return a published campaign by its public_slug. Draft and archived campaigns return 404.",
)
def get_public_campaign(
    slug: str,
    service: CampaignService = Depends(get_campaign_service),
) -> PublicCampaignResponse:
    campaign = service.get_public_campaign(slug)
    return PublicCampaignResponse.model_validate(campaign)
