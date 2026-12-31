"""Pydantic request and response schemas for LaunchDesk API."""

from __future__ import annotations

from datetime import date
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from backend.app.models.campaign import CampaignStatus


class HealthResponse(BaseModel):
    """Health check response."""

    status: str
    app: str
    environment: str
    database: str


class ErrorResponse(BaseModel):
    """Standard error response payload."""

    detail: str


class CampaignCreate(BaseModel):
    """Request schema for creating a marketing campaign."""

    title: str = Field(..., min_length=1, max_length=200, description="Campaign title")
    business_name: str = Field(..., min_length=1, max_length=150, description="Business name")
    campaign_type: str = Field(..., min_length=1, max_length=100, description="Campaign category")
    description: str = Field(..., min_length=1, max_length=5000, description="Campaign description")
    offer_details: str = Field(..., min_length=1, max_length=1000, description="Promotional offer details")
    call_to_action: str = Field(..., min_length=1, max_length=120, description="Call-to-action button text")
    start_date: date | None = Field(default=None, description="Campaign start date (YYYY-MM-DD)")
    end_date: date | None = Field(default=None, description="Campaign end date (YYYY-MM-DD)")
    public_slug: str | None = Field(
        default=None,
        max_length=120,
        description="Optional unique URL slug; auto-generated from title if omitted",
    )
    cover_image: str | None = Field(
        default=None,
        max_length=60,
        description="Optional cover image identifier from LaunchDesk cover library",
    )
    status: CampaignStatus = Field(default=CampaignStatus.DRAFT, description="Initial campaign status")

    @field_validator(
        "title",
        "business_name",
        "campaign_type",
        "description",
        "offer_details",
        "call_to_action",
    )
    @classmethod
    def strip_non_empty(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Field cannot be blank or whitespace only.")
        return stripped

    @model_validator(mode="after")
    def validate_dates(self) -> CampaignCreate:
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("end_date cannot be earlier than start_date.")
        return self


class CampaignUpdate(BaseModel):
    """Request schema for updating an existing marketing campaign."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    business_name: str | None = Field(default=None, min_length=1, max_length=150)
    campaign_type: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, min_length=1, max_length=5000)
    offer_details: str | None = Field(default=None, min_length=1, max_length=1000)
    call_to_action: str | None = Field(default=None, min_length=1, max_length=120)
    start_date: date | None = None
    end_date: date | None = None
    public_slug: str | None = Field(default=None, min_length=1, max_length=120)
    cover_image: str | None = Field(default=None, max_length=60)
    status: CampaignStatus | None = None

    @field_validator(
        "title",
        "business_name",
        "campaign_type",
        "description",
        "offer_details",
        "call_to_action",
        "public_slug",
    )
    @classmethod
    def strip_optional_non_empty(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("Field cannot be blank or whitespace only.")
        return stripped

    @model_validator(mode="after")
    def validate_payload(self) -> CampaignUpdate:
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided for update.")
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("end_date cannot be earlier than start_date.")
        return self


class CampaignResponse(BaseModel):
    """Full campaign representation returned by management endpoints."""

    model_config = ConfigDict(from_attributes=True)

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
    cover_image: str | None = None
    created_at: str
    updated_at: str


class PublicCampaignResponse(BaseModel):
    """Public-facing representation of a published campaign."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    business_name: str
    campaign_type: str
    description: str
    offer_details: str
    call_to_action: str
    start_date: str | None
    end_date: str | None
    public_slug: str
    cover_image: str | None = None
    updated_at: str


class CampaignListResponse(BaseModel):
    """Paginated list of campaigns."""

    items: list[CampaignResponse]
    count: int
    limit: int
    offset: int


def serialize_campaign_payload(data: dict[str, Any]) -> dict[str, Any]:
    """Convert date objects in validated Pydantic dicts to ISO-8601 strings."""
    serialized = dict(data)
    for key in ("start_date", "end_date"):
        if key in serialized and isinstance(serialized[key], date):
            serialized[key] = serialized[key].isoformat()
    return serialized
