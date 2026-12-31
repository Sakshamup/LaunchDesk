"""Database repository abstraction and SQLite implementation for campaigns."""

from __future__ import annotations

import re
import sqlite3
import uuid
from datetime import date, datetime, timezone
from typing import Any, Protocol

from backend.app.core.cover_library import VALID_COVER_IDS
from backend.app.core.exceptions import (
    CampaignNotFoundError,
    DatabaseError,
    DuplicateSlugError,
    InvalidStatusTransitionError,
    ValidationError,
)
from backend.app.db.connection import DatabaseManager
from backend.app.models.campaign import Campaign, CampaignStatus

_SLUG_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
_REQUIRED_TEXT_FIELDS = (
    "title",
    "business_name",
    "campaign_type",
    "description",
    "offer_details",
    "call_to_action",
)
_UPDATABLE_FIELDS = frozenset(
    {
        "title",
        "business_name",
        "campaign_type",
        "description",
        "offer_details",
        "call_to_action",
        "start_date",
        "end_date",
        "status",
        "public_slug",
        "cover_image",
    }
)


def utc_now_iso() -> str:
    """Return the current UTC timestamp in ISO-8601 format with 'Z' suffix."""
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def normalize_slug(value: str) -> str:
    """Normalize a string into a URL-safe lowercase hyphenated slug."""
    cleaned = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    if not cleaned or not _SLUG_PATTERN.match(cleaned):
        raise ValidationError("public_slug must contain alphanumeric characters or hyphens.")
    if len(cleaned) > 120:
        raise ValidationError("public_slug must be 120 characters or fewer.")
    return cleaned


def _validate_non_empty_text(field_name: str, value: Any) -> str:
    if not isinstance(value, str) or not value.strip():
        raise ValidationError(f"Field '{field_name}' must be a non-empty string.")
    return value.strip()


def _validate_iso_date(field_name: str, value: Any) -> str | None:
    if value is None or value == "":
        return None
    if not isinstance(value, str):
        raise ValidationError(f"Field '{field_name}' must be an ISO-8601 date string (YYYY-MM-DD).")
    trimmed = value.strip()
    try:
        date.fromisoformat(trimmed)
    except ValueError as exc:
        raise ValidationError(
            f"Field '{field_name}' must be a valid YYYY-MM-DD date."
        ) from exc
    return trimmed


def _validate_date_range(start_date: str | None, end_date: str | None) -> None:
    if start_date and end_date:
        if date.fromisoformat(end_date) < date.fromisoformat(start_date):
            raise ValidationError("end_date cannot be earlier than start_date.")


def _validate_status(value: Any) -> CampaignStatus:
    if isinstance(value, CampaignStatus):
        return value
    if isinstance(value, str):
        try:
            return CampaignStatus(value.strip().lower())
        except ValueError as exc:
            raise ValidationError(
                "status must be one of: draft, published, archived."
            ) from exc
    raise ValidationError("status must be one of: draft, published, archived.")


def _validate_cover_image(value: Any) -> str | None:
    if value is None or value == "":
        return None
    if not isinstance(value, str):
        raise ValidationError("cover_image must be a valid cover identifier string.")
    cleaned = value.strip().lower()
    if cleaned not in VALID_COVER_IDS:
        raise ValidationError(
            f"Unsupported cover_image '{cleaned}'. Valid options: {', '.join(sorted(VALID_COVER_IDS))}"
        )
    return cleaned


def _is_unique_slug_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return (
        "unique constraint failed: campaigns.public_slug" in msg
        or "duplicate key value violates unique constraint" in msg
        or "campaigns_public_slug_key" in msg
    )


def _row_to_campaign(row: Any) -> Campaign:
    return Campaign(
        id=row["id"],
        title=row["title"],
        business_name=row["business_name"],
        campaign_type=row["campaign_type"],
        description=row["description"],
        offer_details=row["offer_details"],
        call_to_action=row["call_to_action"],
        start_date=row["start_date"],
        end_date=row["end_date"],
        status=CampaignStatus(row["status"]),
        public_slug=row["public_slug"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
        cover_image=row["cover_image"] if "cover_image" in row.keys() else None,
    )


class CampaignRepositoryProtocol(Protocol):
    """Persistence contract for campaigns (allows swapping SQLite for PostgreSQL)."""

    def create(self, data: dict[str, Any]) -> Campaign: ...
    def get_by_id(self, campaign_id: str) -> Campaign: ...
    def get_by_slug(self, public_slug: str) -> Campaign: ...
    def list_campaigns(
        self,
        status: CampaignStatus | str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[Campaign]: ...
    def update(self, campaign_id: str, updates: dict[str, Any]) -> Campaign: ...
    def delete(self, campaign_id: str) -> bool: ...
    def publish(self, campaign_id: str) -> Campaign: ...
    def unpublish(self, campaign_id: str) -> Campaign: ...


class SQLiteCampaignRepository:
    """SQLite-backed campaign repository using parameterized SQL queries."""

    def __init__(self, db_manager: DatabaseManager) -> None:
        self.db = db_manager

    def create(self, data: dict[str, Any]) -> Campaign:
        """Validate and persist a new campaign."""
        if not isinstance(data, dict):
            raise ValidationError("Campaign payload must be a dictionary.")

        cleaned: dict[str, Any] = {}
        for field in _REQUIRED_TEXT_FIELDS:
            cleaned[field] = _validate_non_empty_text(field, data.get(field))

        start_date = _validate_iso_date("start_date", data.get("start_date"))
        end_date = _validate_iso_date("end_date", data.get("end_date"))
        _validate_date_range(start_date, end_date)

        status = _validate_status(data.get("status", CampaignStatus.DRAFT))
        cover_image = _validate_cover_image(data.get("cover_image"))

        raw_slug = data.get("public_slug")
        if raw_slug is not None and str(raw_slug).strip() != "":
            public_slug = normalize_slug(str(raw_slug))
        else:
            public_slug = normalize_slug(cleaned["title"])

        now = utc_now_iso()
        campaign_id = str(uuid.uuid4())

        ph = self.db.placeholder
        sql = f"""
        INSERT INTO campaigns (
            id, title, business_name, campaign_type, description,
            offer_details, call_to_action, start_date, end_date,
            status, public_slug, created_at, updated_at, cover_image
        ) VALUES ({', '.join([ph] * 14)})
        """
        params = (
            campaign_id,
            cleaned["title"],
            cleaned["business_name"],
            cleaned["campaign_type"],
            cleaned["description"],
            cleaned["offer_details"],
            cleaned["call_to_action"],
            start_date,
            end_date,
            status.value,
            public_slug,
            now,
            now,
            cover_image,
        )

        try:
            with self.db.get_connection() as conn:
                conn.execute(sql, params)
        except DatabaseError as exc:
            if _is_unique_slug_error(exc):
                raise DuplicateSlugError(
                    f"A campaign with public_slug '{public_slug}' already exists."
                ) from exc
            raise

        return self.get_by_id(campaign_id)

    def get_by_id(self, campaign_id: str) -> Campaign:
        """Retrieve a single campaign by its unique ID."""
        cid = _validate_non_empty_text("id", campaign_id)
        sql = f"SELECT * FROM campaigns WHERE id = {self.db.placeholder}"
        with self.db.get_connection() as conn:
            row = conn.execute(sql, (cid,)).fetchone()
        if row is None:
            raise CampaignNotFoundError(f"Campaign '{cid}' was not found.")
        return _row_to_campaign(row)

    def get_by_slug(self, public_slug: str) -> Campaign:
        """Retrieve a single campaign by its unique public_slug."""
        slug = normalize_slug(public_slug)
        sql = f"SELECT * FROM campaigns WHERE public_slug = {self.db.placeholder}"
        with self.db.get_connection() as conn:
            row = conn.execute(sql, (slug,)).fetchone()
        if row is None:
            raise CampaignNotFoundError(f"Campaign with slug '{slug}' was not found.")
        return _row_to_campaign(row)

    def list_campaigns(
        self,
        status: CampaignStatus | str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[Campaign]:
        """List campaigns ordered by creation time descending, with optional status filter."""
        if not isinstance(limit, int) or limit < 1 or limit > 200:
            raise ValidationError("limit must be an integer between 1 and 200.")
        if not isinstance(offset, int) or offset < 0:
            raise ValidationError("offset must be a non-negative integer.")

        ph = self.db.placeholder
        params: list[Any] = []
        where_clause = ""
        if status is not None:
            validated_status = _validate_status(status)
            where_clause = f"WHERE status = {ph}"
            params.append(validated_status.value)

        sql = f"""
        SELECT * FROM campaigns
        {where_clause}
        ORDER BY created_at DESC, id ASC
        LIMIT {ph} OFFSET {ph}
        """
        params.extend([limit, offset])

        with self.db.get_connection() as conn:
            rows = conn.execute(sql, tuple(params)).fetchall()
        return [_row_to_campaign(row) for row in rows]

    def update(self, campaign_id: str, updates: dict[str, Any]) -> Campaign:
        """Update one or more fields of an existing campaign."""
        if not isinstance(updates, dict) or not updates:
            raise ValidationError("updates must be a non-empty dictionary.")

        unknown_fields = set(updates.keys()) - _UPDATABLE_FIELDS
        if unknown_fields:
            raise ValidationError(
                f"Unsupported update fields: {', '.join(sorted(unknown_fields))}"
            )

        existing = self.get_by_id(campaign_id)
        ph = self.db.placeholder
        set_clauses: list[str] = []
        params: list[Any] = []

        new_start = existing.start_date
        new_end = existing.end_date

        for field, value in updates.items():
            if field in _REQUIRED_TEXT_FIELDS:
                validated = _validate_non_empty_text(field, value)
                set_clauses.append(f"{field} = {ph}")
                params.append(validated)
            elif field == "start_date":
                new_start = _validate_iso_date("start_date", value)
                set_clauses.append(f"start_date = {ph}")
                params.append(new_start)
            elif field == "end_date":
                new_end = _validate_iso_date("end_date", value)
                set_clauses.append(f"end_date = {ph}")
                params.append(new_end)
            elif field == "status":
                validated_status = _validate_status(value)
                set_clauses.append(f"status = {ph}")
                params.append(validated_status.value)
            elif field == "public_slug":
                validated_slug = normalize_slug(str(value))
                set_clauses.append(f"public_slug = {ph}")
                params.append(validated_slug)
            elif field == "cover_image":
                validated_cover = _validate_cover_image(value)
                set_clauses.append(f"cover_image = {ph}")
                params.append(validated_cover)

        _validate_date_range(new_start, new_end)

        set_clauses.append(f"updated_at = {ph}")
        params.append(utc_now_iso())
        params.append(existing.id)

        sql = f"UPDATE campaigns SET {', '.join(set_clauses)} WHERE id = {ph}"

        try:
            with self.db.get_connection() as conn:
                conn.execute(sql, tuple(params))
        except DatabaseError as exc:
            if _is_unique_slug_error(exc):
                raise DuplicateSlugError(
                    f"A campaign with public_slug '{updates.get('public_slug')}' already exists."
                ) from exc
            raise

        return self.get_by_id(existing.id)

    def delete(self, campaign_id: str) -> bool:
        """Delete a campaign by ID. Raises CampaignNotFoundError if not found."""
        cid = _validate_non_empty_text("id", campaign_id)
        sql = f"DELETE FROM campaigns WHERE id = {self.db.placeholder}"
        with self.db.get_connection() as conn:
            cursor = conn.execute(sql, (cid,))
            if cursor.rowcount == 0:
                raise CampaignNotFoundError(f"Campaign '{cid}' was not found.")
        return True

    def publish(self, campaign_id: str) -> Campaign:
        """Transition a campaign to 'published' status."""
        existing = self.get_by_id(campaign_id)
        if existing.status == CampaignStatus.ARCHIVED:
            raise InvalidStatusTransitionError(
                "Archived campaigns cannot be published directly; unpublish to draft first."
            )
        ph = self.db.placeholder
        sql = f"UPDATE campaigns SET status = {ph}, updated_at = {ph} WHERE id = {ph}"
        with self.db.get_connection() as conn:
            conn.execute(sql, (CampaignStatus.PUBLISHED.value, utc_now_iso(), existing.id))
        return self.get_by_id(existing.id)

    def unpublish(self, campaign_id: str) -> Campaign:
        """Transition a campaign back to 'draft' status."""
        existing = self.get_by_id(campaign_id)
        ph = self.db.placeholder
        sql = f"UPDATE campaigns SET status = {ph}, updated_at = {ph} WHERE id = {ph}"
        with self.db.get_connection() as conn:
            conn.execute(sql, (CampaignStatus.DRAFT.value, utc_now_iso(), existing.id))
        return self.get_by_id(existing.id)
