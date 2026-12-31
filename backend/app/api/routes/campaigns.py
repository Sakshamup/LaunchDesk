"""Campaign management REST API routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Response, status

from backend.app.api.dependencies import get_campaign_service
from backend.app.core.security import require_api_auth
from backend.app.models.campaign import CampaignStatus
from backend.app.schemas.campaign import (
    CampaignCreate,
    CampaignListResponse,
    CampaignResponse,
    CampaignUpdate,
    ErrorResponse,
)
from backend.app.services.campaign_service import CampaignService

router = APIRouter(
    prefix="/api/campaigns",
    tags=["Campaigns"],
    dependencies=[Depends(require_api_auth)],
)


@router.get(
    "",
    response_model=CampaignListResponse,
    summary="List campaigns",
    description="Retrieve campaigns with optional status filtering and pagination.",
)
def list_campaigns(
    status_filter: CampaignStatus | None = Query(
        default=None,
        alias="status",
        description="Filter campaigns by lifecycle status",
    ),
    limit: int = Query(default=50, ge=1, le=200, description="Maximum items to return"),
    offset: int = Query(default=0, ge=0, description="Pagination offset"),
    service: CampaignService = Depends(get_campaign_service),
) -> CampaignListResponse:
    items = service.list_campaigns(status=status_filter, limit=limit, offset=offset)
    return CampaignListResponse(
        items=[CampaignResponse.model_validate(item) for item in items],
        count=len(items),
        limit=limit,
        offset=offset,
    )


@router.post(
    "",
    response_model=CampaignResponse,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
    summary="Create a campaign",
    description="Create and store a new marketing campaign.",
)
def create_campaign(
    payload: CampaignCreate,
    service: CampaignService = Depends(get_campaign_service),
) -> CampaignResponse:
    campaign = service.create_campaign(payload)
    return CampaignResponse.model_validate(campaign)


@router.get(
    "/{campaign_id}",
    response_model=CampaignResponse,
    responses={404: {"model": ErrorResponse}},
    summary="Get a campaign by ID",
    description="Retrieve a single campaign by its unique identifier.",
)
def get_campaign(
    campaign_id: str,
    service: CampaignService = Depends(get_campaign_service),
) -> CampaignResponse:
    campaign = service.get_campaign(campaign_id)
    return CampaignResponse.model_validate(campaign)


@router.put(
    "/{campaign_id}",
    response_model=CampaignResponse,
    responses={
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
    summary="Update a campaign",
    description="Update fields on an existing marketing campaign.",
)
def update_campaign(
    campaign_id: str,
    payload: CampaignUpdate,
    service: CampaignService = Depends(get_campaign_service),
) -> CampaignResponse:
    campaign = service.update_campaign(campaign_id, payload)
    return CampaignResponse.model_validate(campaign)


@router.delete(
    "/{campaign_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"model": ErrorResponse}},
    summary="Delete a campaign",
    description="Permanently delete a marketing campaign by ID.",
)
def delete_campaign(
    campaign_id: str,
    service: CampaignService = Depends(get_campaign_service),
) -> Response:
    service.delete_campaign(campaign_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{campaign_id}/publish",
    response_model=CampaignResponse,
    responses={404: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
    summary="Publish a campaign",
    description="Set a campaign's status to 'published' so it is accessible publicly.",
)
def publish_campaign(
    campaign_id: str,
    service: CampaignService = Depends(get_campaign_service),
) -> CampaignResponse:
    campaign = service.publish_campaign(campaign_id)
    return CampaignResponse.model_validate(campaign)


@router.post(
    "/{campaign_id}/unpublish",
    response_model=CampaignResponse,
    responses={404: {"model": ErrorResponse}},
    summary="Unpublish a campaign",
    description="Revert a campaign's status back to 'draft'.",
)
def unpublish_campaign(
    campaign_id: str,
    service: CampaignService = Depends(get_campaign_service),
) -> CampaignResponse:
    campaign = service.unpublish_campaign(campaign_id)
    return CampaignResponse.model_validate(campaign)
