"""Public read-only campaign API routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from backend.app.api.dependencies import get_campaign_service
from backend.app.schemas.campaign import ErrorResponse, PublicCampaignResponse
from backend.app.services.campaign_service import CampaignService

router = APIRouter(prefix="/api/public", tags=["Public Campaigns"])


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
