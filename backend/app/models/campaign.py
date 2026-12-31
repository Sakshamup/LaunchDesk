"""Campaign domain model and status definitions."""

from dataclasses import asdict, dataclass
from enum import Enum
from typing import Any


class CampaignStatus(str, Enum):
    """Allowed lifecycle statuses for a marketing campaign."""

    DRAFT = "draft"
    PUBLISHED = "published"
    ARCHIVED = "archived"


@dataclass(slots=True)
class Campaign:
    """Represents a marketing campaign persisted in the database."""

    id: str
    title: str
    business_name: str
    campaign_type: str
    description: str
    offer_details: str
    call_to_action: str
    start_date: str | None
    end_date: str | None
    status: CampaignStatus
    public_slug: str
    created_at: str
    updated_at: str
    cover_image: str | None = None

    def to_dict(self) -> dict[str, Any]:
        """Serialize the campaign to a plain dictionary."""
        data = asdict(self)
        data["status"] = self.status.value
        return data
