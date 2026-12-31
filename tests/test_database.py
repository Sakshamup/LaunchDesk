"""Database layer unit and integration tests for LaunchDesk."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path

from backend.app.core.cover_library import COVER_LIBRARY, resolve_cover_asset
from backend.app.core.exceptions import (
    CampaignNotFoundError,
    DuplicateSlugError,
    InvalidStatusTransitionError,
    ValidationError,
)
from backend.app.db.connection import DatabaseManager
from backend.app.models.campaign import CampaignStatus
from backend.app.repositories.campaign_repository import SQLiteCampaignRepository


def _sample_payload(**overrides: object) -> dict[str, object]:
    payload: dict[str, object] = {
        "title": "Spring Espresso Launch",
        "business_name": "Roast & Co.",
        "campaign_type": "seasonal_promo",
        "description": "Celebrate spring with our single-origin espresso blend.",
        "offer_details": "20% off your first bag with code SPRING20",
        "call_to_action": "Claim 20% Off",
        "start_date": "2026-04-01",
        "end_date": "2026-04-30",
        "public_slug": "spring-espresso-launch",
    }
    payload.update(overrides)
    return payload


class TestDatabaseLayer(unittest.TestCase):
    """Tests for DatabaseManager and SQLiteCampaignRepository."""

    def setUp(self) -> None:
        self.db = DatabaseManager(":memory:")
        self.db.initialize()
        self.repo = SQLiteCampaignRepository(self.db)

    def tearDown(self) -> None:
        self.db.close()

    def test_file_database_initialization(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_dir:
            db_file = Path(tmp_dir) / "nested" / "launchdesk_test.db"
            manager = DatabaseManager(str(db_file))
            manager.initialize()
            self.assertTrue(db_file.exists())

            with manager.get_connection() as conn:
                row = conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='table' AND name='campaigns'"
                ).fetchone()
                self.assertIsNotNone(row)

    def test_create_and_get_by_id_and_slug(self) -> None:
        created = self.repo.create(_sample_payload())

        self.assertTrue(created.id)
        self.assertEqual(created.title, "Spring Espresso Launch")
        self.assertEqual(created.business_name, "Roast & Co.")
        self.assertEqual(created.status, CampaignStatus.DRAFT)
        self.assertEqual(created.public_slug, "spring-espresso-launch")
        self.assertTrue(created.created_at.endswith("Z"))
        self.assertTrue(created.updated_at.endswith("Z"))

        fetched_by_id = self.repo.get_by_id(created.id)
        self.assertEqual(fetched_by_id, created)

        fetched_by_slug = self.repo.get_by_slug("spring-espresso-launch")
        self.assertEqual(fetched_by_slug, created)

    def test_create_auto_generates_slug_when_omitted(self) -> None:
        payload = _sample_payload(title="Summer Cold Brew Special!")
        payload.pop("public_slug")

        created = self.repo.create(payload)
        self.assertEqual(created.public_slug, "summer-cold-brew-special")

    def test_duplicate_slug_prevented_on_create_and_update(self) -> None:
        first = self.repo.create(_sample_payload(public_slug="holiday-sale"))

        with self.assertRaises(DuplicateSlugError):
            self.repo.create(_sample_payload(title="Another Sale", public_slug="holiday-sale"))

        second = self.repo.create(_sample_payload(title="Winter Sale", public_slug="winter-sale"))
        with self.assertRaises(DuplicateSlugError):
            self.repo.update(second.id, {"public_slug": first.public_slug})

    def test_list_campaigns_with_filter_and_pagination(self) -> None:
        c1 = self.repo.create(_sample_payload(title="Draft One", public_slug="draft-one"))
        c2 = self.repo.create(_sample_payload(title="Published One", public_slug="published-one"))
        self.repo.publish(c2.id)
        c3 = self.repo.create(_sample_payload(title="Draft Two", public_slug="draft-two"))

        all_items = self.repo.list_campaigns()
        self.assertEqual(len(all_items), 3)
        self.assertEqual({item.id for item in all_items}, {c1.id, c2.id, c3.id})

        published_items = self.repo.list_campaigns(status=CampaignStatus.PUBLISHED)
        self.assertEqual([item.id for item in published_items], [c2.id])

        paged = self.repo.list_campaigns(limit=2, offset=1)
        self.assertEqual(len(paged), 2)

    def test_update_campaign_fields_and_validation(self) -> None:
        created = self.repo.create(_sample_payload())

        updated = self.repo.update(
            created.id,
            {
                "title": "Updated Spring Espresso",
                "offer_details": "25% off with SPRING25",
                "end_date": "2026-05-15",
            },
        )
        self.assertEqual(updated.title, "Updated Spring Espresso")
        self.assertEqual(updated.offer_details, "25% off with SPRING25")
        self.assertEqual(updated.end_date, "2026-05-15")

        with self.assertRaises(ValidationError):
            self.repo.update(created.id, {})

        with self.assertRaises(ValidationError):
            self.repo.update(created.id, {"unknown_column": "value"})

        with self.assertRaises(ValidationError):
            self.repo.update(created.id, {"end_date": "2026-01-01"})

    def test_delete_campaign(self) -> None:
        created = self.repo.create(_sample_payload())
        self.assertTrue(self.repo.delete(created.id))

        with self.assertRaises(CampaignNotFoundError):
            self.repo.get_by_id(created.id)

        with self.assertRaises(CampaignNotFoundError):
            self.repo.delete(created.id)

    def test_publish_and_unpublish_lifecycle(self) -> None:
        created = self.repo.create(_sample_payload())
        self.assertEqual(created.status, CampaignStatus.DRAFT)

        published = self.repo.publish(created.id)
        self.assertEqual(published.status, CampaignStatus.PUBLISHED)

        unpublished = self.repo.unpublish(created.id)
        self.assertEqual(unpublished.status, CampaignStatus.DRAFT)

        self.repo.update(created.id, {"status": CampaignStatus.ARCHIVED})
        with self.assertRaises(InvalidStatusTransitionError):
            self.repo.publish(created.id)

        # Unpublishing an archived campaign returns it to draft
        restored = self.repo.unpublish(created.id)
        self.assertEqual(restored.status, CampaignStatus.DRAFT)

    def test_validation_errors(self) -> None:
        with self.assertRaises(ValidationError):
            self.repo.create(_sample_payload(title="   "))

        with self.assertRaises(ValidationError):
            self.repo.create(_sample_payload(start_date="04-01-2026"))

        with self.assertRaises(ValidationError):
            self.repo.create(_sample_payload(start_date="2026-05-10", end_date="2026-05-01"))

        with self.assertRaises(ValidationError):
            self.repo.create(_sample_payload(status="invalid_status"))

        with self.assertRaises(CampaignNotFoundError):
            self.repo.get_by_id("non-existent-id")

    def test_safe_migration_preserves_existing_campaigns(self) -> None:
        import sqlite3

        with tempfile.TemporaryDirectory() as tmp_dir:
            db_file = Path(tmp_dir) / "legacy.db"
            raw_conn = sqlite3.connect(str(db_file))
            raw_conn.execute(
                """
                CREATE TABLE campaigns (
                    id TEXT PRIMARY KEY,
                    title TEXT NOT NULL,
                    business_name TEXT NOT NULL,
                    campaign_type TEXT NOT NULL,
                    description TEXT NOT NULL,
                    offer_details TEXT NOT NULL,
                    call_to_action TEXT NOT NULL,
                    start_date TEXT,
                    end_date TEXT,
                    status TEXT NOT NULL DEFAULT 'draft',
                    public_slug TEXT NOT NULL UNIQUE,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
                """
            )
            raw_conn.execute(
                """
                INSERT INTO campaigns (
                    id, title, business_name, campaign_type, description,
                    offer_details, call_to_action, status, public_slug, created_at, updated_at
                ) VALUES (
                    'legacy-1', 'Legacy Campaign', 'Old Shop', 'coffee_cafe', 'Desc',
                    '10% off', 'Claim', 'published', 'legacy-campaign', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z'
                )
                """
            )
            raw_conn.commit()
            raw_conn.close()

            migrated_db = DatabaseManager(str(db_file))
            migrated_db.initialize()
            migrated_repo = SQLiteCampaignRepository(migrated_db)

            preserved = migrated_repo.get_by_id("legacy-1")
            self.assertEqual(preserved.title, "Legacy Campaign")
            self.assertIsNone(preserved.cover_image)

            updated = migrated_repo.update("legacy-1", {"cover_image": "coffee-cafe"})
            self.assertEqual(updated.cover_image, "coffee-cafe")

    def test_cover_library_validation_and_fallbacks(self) -> None:
        self.assertEqual(len(COVER_LIBRARY), 8)
        self.assertEqual(resolve_cover_asset(None, "bakery_promo").id, "bakery-dessert")
        self.assertEqual(resolve_cover_asset(None, "coffee_shop").id, "coffee-cafe")
        self.assertEqual(resolve_cover_asset("beauty-salon", "coffee_shop").id, "beauty-salon")

        with self.assertRaises(ValidationError):
            self.repo.create(_sample_payload(cover_image="nonexistent-cover"))


if __name__ == "__main__":
    unittest.main()
