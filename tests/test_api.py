"""Automated API tests for all LaunchDesk FastAPI endpoints."""

from __future__ import annotations

import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.app.core.config import Settings
from backend.app.core.exceptions import DatabaseError
from backend.app.db.connection import DatabaseManager
from backend.app.main import create_app


def _sample_campaign_payload(**overrides: object) -> dict[str, object]:
    payload: dict[str, object] = {
        "title": "Autumn Bakery Promo",
        "business_name": "Golden Crust Bakery",
        "campaign_type": "seasonal_discount",
        "description": "Fresh sourdough and pastries every morning.",
        "offer_details": "Buy 2 pastries, get 1 free all October.",
        "call_to_action": "Claim Bakery Offer",
        "start_date": "2026-10-01",
        "end_date": "2026-10-31",
        "public_slug": "autumn-bakery-promo",
    }
    payload.update(overrides)
    return payload


class TestLaunchDeskAPI(unittest.TestCase):
    """End-to-end tests for every LaunchDesk REST API endpoint."""

    def setUp(self) -> None:
        self.db_manager = DatabaseManager(":memory:")
        self.settings = Settings(
            database_url=":memory:",
            cors_origins="http://localhost:8000,http://127.0.0.1:8000",
        )
        self.app = create_app(settings=self.settings, db_manager=self.db_manager)
        self.client_cm = TestClient(self.app, raise_server_exceptions=False)
        self.client = self.client_cm.__enter__()

    def tearDown(self) -> None:
        self.client_cm.__exit__(None, None, None)

    def test_health_endpoint(self) -> None:
        resp = self.client.get("/api/health")
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["app"], "LaunchDesk")
        self.assertEqual(body["database"], "connected")

    def test_swagger_and_openapi_available(self) -> None:
        docs_resp = self.client.get("/docs")
        self.assertEqual(docs_resp.status_code, 200)

        openapi_resp = self.client.get("/openapi.json")
        self.assertEqual(openapi_resp.status_code, 200)
        paths = openapi_resp.json()["paths"]
        self.assertIn("/api/health", paths)
        self.assertIn("/api/campaigns", paths)
        self.assertIn("/api/public/campaigns/{slug}", paths)

    def test_cors_headers_from_settings(self) -> None:
        resp = self.client.get(
            "/api/health",
            headers={"Origin": "http://localhost:8000"},
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(
            resp.headers.get("access-control-allow-origin"),
            "http://localhost:8000",
        )

    def test_create_and_get_campaign(self) -> None:
        create_resp = self.client.post("/api/campaigns", json=_sample_campaign_payload())
        self.assertEqual(create_resp.status_code, 201)
        created = create_resp.json()
        self.assertEqual(created["title"], "Autumn Bakery Promo")
        self.assertEqual(created["status"], "draft")
        self.assertEqual(created["public_slug"], "autumn-bakery-promo")

        get_resp = self.client.get(f"/api/campaigns/{created['id']}")
        self.assertEqual(get_resp.status_code, 200)
        self.assertEqual(get_resp.json()["id"], created["id"])

        missing_resp = self.client.get("/api/campaigns/non-existent-id")
        self.assertEqual(missing_resp.status_code, 404)

    def test_create_validation_and_duplicate_slug(self) -> None:
        bad_resp = self.client.post(
            "/api/campaigns",
            json=_sample_campaign_payload(title="   "),
        )
        self.assertEqual(bad_resp.status_code, 422)

        bad_dates = self.client.post(
            "/api/campaigns",
            json=_sample_campaign_payload(start_date="2026-10-20", end_date="2026-10-01"),
        )
        self.assertEqual(bad_dates.status_code, 422)

        first = self.client.post("/api/campaigns", json=_sample_campaign_payload())
        self.assertEqual(first.status_code, 201)

        dup = self.client.post("/api/campaigns", json=_sample_campaign_payload())
        self.assertEqual(dup.status_code, 409)

    def test_list_campaigns_with_filters_and_pagination(self) -> None:
        c1 = self.client.post(
            "/api/campaigns",
            json=_sample_campaign_payload(title="One", public_slug="one"),
        ).json()
        c2 = self.client.post(
            "/api/campaigns",
            json=_sample_campaign_payload(title="Two", public_slug="two"),
        ).json()
        self.client.post(f"/api/campaigns/{c2['id']}/publish")

        all_resp = self.client.get("/api/campaigns")
        self.assertEqual(all_resp.status_code, 200)
        self.assertEqual(all_resp.json()["count"], 2)

        pub_resp = self.client.get("/api/campaigns", params={"status": "published"})
        self.assertEqual(pub_resp.status_code, 200)
        self.assertEqual(pub_resp.json()["count"], 1)
        self.assertEqual(pub_resp.json()["items"][0]["id"], c2["id"])

        paged_resp = self.client.get("/api/campaigns", params={"limit": 1, "offset": 1})
        self.assertEqual(paged_resp.status_code, 200)
        self.assertEqual(paged_resp.json()["count"], 1)
        self.assertIn(paged_resp.json()["items"][0]["id"], {c1["id"], c2["id"]})

    def test_update_campaign(self) -> None:
        created = self.client.post("/api/campaigns", json=_sample_campaign_payload()).json()

        upd_resp = self.client.put(
            f"/api/campaigns/{created['id']}",
            json={"title": "Updated Bakery Promo", "offer_details": "30% off loaves"},
        )
        self.assertEqual(upd_resp.status_code, 200)
        self.assertEqual(upd_resp.json()["title"], "Updated Bakery Promo")
        self.assertEqual(upd_resp.json()["offer_details"], "30% off loaves")

        empty_upd = self.client.put(f"/api/campaigns/{created['id']}", json={})
        self.assertEqual(empty_upd.status_code, 422)

        missing_upd = self.client.put(
            "/api/campaigns/missing-id",
            json={"title": "Nope"},
        )
        self.assertEqual(missing_upd.status_code, 404)

    def test_publish_unpublish_and_public_endpoint(self) -> None:
        created = self.client.post("/api/campaigns", json=_sample_campaign_payload()).json()
        cid = created["id"]
        slug = created["public_slug"]

        # Draft campaigns must NOT be exposed publicly
        draft_pub_resp = self.client.get(f"/api/public/campaigns/{slug}")
        self.assertEqual(draft_pub_resp.status_code, 404)

        # Publish -> now visible publicly
        pub_resp = self.client.post(f"/api/campaigns/{cid}/publish")
        self.assertEqual(pub_resp.status_code, 200)
        self.assertEqual(pub_resp.json()["status"], "published")

        public_get = self.client.get(f"/api/public/campaigns/{slug}")
        self.assertEqual(public_get.status_code, 200)
        self.assertEqual(public_get.json()["public_slug"], slug)
        self.assertEqual(public_get.json()["title"], "Autumn Bakery Promo")

        # Unpublish -> hidden publicly again
        unpub_resp = self.client.post(f"/api/campaigns/{cid}/unpublish")
        self.assertEqual(unpub_resp.status_code, 200)
        self.assertEqual(unpub_resp.json()["status"], "draft")

        hidden_again = self.client.get(f"/api/public/campaigns/{slug}")
        self.assertEqual(hidden_again.status_code, 404)

        # Archived campaign cannot be published directly
        self.client.put(f"/api/campaigns/{cid}", json={"status": "archived"})
        archived_pub = self.client.post(f"/api/campaigns/{cid}/publish")
        self.assertEqual(archived_pub.status_code, 409)

    def test_delete_campaign(self) -> None:
        created = self.client.post("/api/campaigns", json=_sample_campaign_payload()).json()
        cid = created["id"]

        del_resp = self.client.delete(f"/api/campaigns/{cid}")
        self.assertEqual(del_resp.status_code, 204)

        get_after_del = self.client.get(f"/api/campaigns/{cid}")
        self.assertEqual(get_after_del.status_code, 404)

        del_missing = self.client.delete(f"/api/campaigns/{cid}")
        self.assertEqual(del_missing.status_code, 404)

    def test_frontend_routes_and_static_assets(self) -> None:
        index_resp = self.client.get("/")
        self.assertEqual(index_resp.status_code, 200)
        self.assertIn("LaunchDesk", index_resp.text)

        public_resp = self.client.get("/c/autumn-bakery-promo")
        self.assertEqual(public_resp.status_code, 200)
        self.assertIn("public-campaign-root", public_resp.text)

        css_resp = self.client.get("/static/css/styles.css")
        self.assertEqual(css_resp.status_code, 200)

        covers_resp = self.client.get("/api/public/covers")
        self.assertEqual(covers_resp.status_code, 200)
        covers = covers_resp.json()["items"]
        self.assertEqual(len(covers), 8)
        for asset in covers:
            img_resp = self.client.get(asset["url"])
            self.assertEqual(img_resp.status_code, 200, f"Missing cover image: {asset['url']}")
            self.assertGreater(len(img_resp.content), 1000)

    def test_security_headers_present(self) -> None:
        resp = self.client.get("/api/health")
        self.assertEqual(resp.headers.get("x-content-type-options"), "nosniff")
        self.assertEqual(resp.headers.get("x-frame-options"), "DENY")

    def test_public_dashboard_and_campaign_lifecycle_without_auth(self) -> None:
        # Homepage & API work directly without any Authorization header
        home = self.client.get("/")
        self.assertEqual(home.status_code, 200)
        self.assertIn("Public Workspace", home.text)

        list_resp = self.client.get("/api/campaigns")
        self.assertEqual(list_resp.status_code, 200)

        created = self.client.post("/api/campaigns", json=_sample_campaign_payload())
        self.assertEqual(created.status_code, 201)
        cid = created.json()["id"]
        slug = created.json()["public_slug"]

        updated = self.client.put(f"/api/campaigns/{cid}", json={"title": "Publicly Edited"})
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json()["title"], "Publicly Edited")

        published = self.client.post(f"/api/campaigns/{cid}/publish")
        self.assertEqual(published.status_code, 200)

        public_page = self.client.get(f"/api/public/campaigns/{slug}")
        self.assertEqual(public_page.status_code, 200)

        deleted = self.client.delete(f"/api/campaigns/{cid}")
        self.assertEqual(deleted.status_code, 204)

    def test_rate_limiting_enforced(self) -> None:
        limited_settings = Settings(
            database_url=":memory:",
            rate_limit_per_minute=2,
        )
        limited_app = create_app(
            settings=limited_settings,
            db_manager=DatabaseManager(":memory:"),
        )
        with TestClient(limited_app) as client:
            self.assertEqual(client.get("/api/health").status_code, 200)
            self.assertEqual(client.get("/api/health").status_code, 200)
            blocked = client.get("/api/health")
            self.assertEqual(blocked.status_code, 429)
            self.assertIn("retry-after", blocked.headers)

    def test_internal_database_error_is_sanitized(self) -> None:
        with patch(
            "backend.app.services.campaign_service.CampaignService.list_campaigns",
            side_effect=DatabaseError("sqlite3.OperationalError: secret internal path"),
        ):
            resp = self.client.get("/api/campaigns")
        self.assertEqual(resp.status_code, 500)
        self.assertEqual(resp.json()["detail"], "An internal database error occurred.")
        self.assertNotIn("sqlite3", resp.text)


if __name__ == "__main__":
    unittest.main()
