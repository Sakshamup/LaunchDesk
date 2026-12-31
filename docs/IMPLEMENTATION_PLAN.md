# LaunchDesk Implementation Plan

## Phase 1: Core Configuration & Database Abstraction
- Implement `backend/app/core/config.py` using `pydantic-settings`.
- Implement `backend/app/core/exceptions.py` and `backend/app/core/security.py`.
- Implement `backend/app/db/base.py` and `backend/app/db/session.py` with SQLAlchemy 2.0 async engine/sessionmaker supporting SQLite (`sqlite+aiosqlite`) and PostgreSQL (`postgresql+asyncpg`).

## Phase 2: Domain Models, Schemas & Business Logic
- Implement `backend/app/models/campaign.py` (`Campaign` model and `CampaignStatus` enum: `draft`, `published`, `archived`).
- Implement `backend/app/schemas/campaign.py` with strict Pydantic v2 validation.
- Implement `backend/app/repositories/campaign_repo.py` for clean data access.
- Implement `backend/app/services/campaign_service.py` for slug generation, lifecycle transitions, and shared business rules.

## Phase 3: FastAPI REST API & Public Campaign Pages
- Implement `backend/app/api/routes/health.py`.
- Implement `backend/app/api/routes/campaigns.py` (`/api/v1/campaigns` CRUD + `/publish`, `/unpublish`, `/archive`).
- Implement `backend/app/api/routes/public.py` (`GET /c/{slug}` serving public campaign pages).
- Wire up `backend/app/main.py` with exception handlers, CORS, static files, and templates.

## Phase 4: Official MCP Server (Streamable HTTP)
- Implement `backend/app/mcp/server.py` using the official `mcp` Python SDK.
- Expose MCP tools for Claude:
  - `create_campaign`
  - `list_campaigns`
  - `get_campaign`
  - `update_campaign`
  - `publish_campaign`
  - `unpublish_campaign`
  - `archive_campaign`
- Mount Streamable HTTP transport at `/mcp` inside FastAPI's ASGI lifecycle with Bearer token authentication.

## Phase 5: SaaS Dashboard & Public UI (HTML/CSS/Vanilla JS)
- Build `frontend/templates/dashboard.html` and `frontend/templates/public_campaign.html`.
- Build `frontend/static/css/styles.css` with a clean, responsive SaaS design.
- Build `frontend/static/js/api.js` and `frontend/static/js/dashboard.js` for campaign creation, editing, status management, and public link copying.

## Phase 6: Testing & Deployment Verification
- Write `tests/conftest.py`, `tests/test_campaigns_api.py`, `tests/test_public_pages.py`, and `tests/test_mcp_server.py`.
- Run `pytest` and verify all tests pass.
- Verify live server startup, dashboard interactions, public `/c/{slug}` rendering, and MCP Streamable HTTP tool calls.
