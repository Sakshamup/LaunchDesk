"""Campaign business logic service layer."""

from __future__ import annotations

from backend.app.core.exceptions import CampaignNotFoundError
from backend.app.models.campaign import Campaign, CampaignStatus
from backend.app.repositories.campaign_repository import CampaignRepositoryProtocol
from backend.app.schemas.campaign import (
    CampaignCreate,
    CampaignUpdate,
    serialize_campaign_payload,
)


class CampaignService:
    """Coordinates campaign business rules between API/MCP layers and persistence."""

    def __init__(self, repository: CampaignRepositoryProtocol) -> None:
        self.repository = repository

    def create_campaign(self, payload: CampaignCreate) -> Campaign:
        data = serialize_campaign_payload(payload.model_dump())
        return self.repository.create(data)

    def get_campaign(self, campaign_id: str) -> Campaign:
        return self.repository.get_by_id(campaign_id)

    def get_public_campaign(self, slug: str) -> Campaign:
        """Return a campaign by slug only if its status is 'published'."""
        campaign = self.repository.get_by_slug(slug)
        if campaign.status != CampaignStatus.PUBLISHED:
            raise CampaignNotFoundError(f"Published campaign '{slug}' was not found.")
        return campaign

    def list_campaigns(
        self,
        status: CampaignStatus | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[Campaign]:
        return self.repository.list_campaigns(status=status, limit=limit, offset=offset)

    def update_campaign(self, campaign_id: str, payload: CampaignUpdate) -> Campaign:
        updates = serialize_campaign_payload(payload.model_dump(exclude_unset=True))
        return self.repository.update(campaign_id, updates)

    def delete_campaign(self, campaign_id: str) -> bool:
        return self.repository.delete(campaign_id)

    def publish_campaign(self, campaign_id: str) -> Campaign:
        return self.repository.publish(campaign_id)

    def unpublish_campaign(self, campaign_id: str) -> Campaign:
        return self.repository.unpublish(campaign_id)
