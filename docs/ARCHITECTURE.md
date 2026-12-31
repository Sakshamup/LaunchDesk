# LaunchDesk Architecture

## 1. System Overview

LaunchDesk separates **AI content generation** (handled externally by Claude) from **campaign persistence, lifecycle management, and web delivery** (handled by LaunchDesk).

```text
+-------------------+       Streamable HTTP (/mcp)       +--------------------------+
|                   |  <------------------------------>  |   LaunchDesk MCP Server  |
|   Claude Client   |        (Bearer Token Auth)         |   (Official MCP SDK)     |
+-------------------+                                    +------------+-------------+
                                                                      |
                                                                      v
+-------------------+       REST API (/api/v1/...)       +--------------------------+
|  SaaS Dashboard   |  <------------------------------>  |   Campaign Service Layer |
| (HTML/CSS/JS UI)  |        (Bearer Token Auth)         |  (Validation & Rules)    |
+-------------------+                                    +------------+-------------+
                                                                      |
+-------------------+       HTTP GET (/c/{slug})                      v
|  Public Visitors  |  <------------------------------>  +--------------------------+
| (Campaign Pages)  |         (Public Read-Only)         |  Repository Abstraction  |
+-------------------+                                    +------------+-------------+
                                                                      |
                                                                      v
                                                         +--------------------------+
                                                         |   SQLAlchemy 2.0 Async   |
                                                         | (SQLite -> PostgreSQL)   |
                                                         +--------------------------+
```

---

## 2. Core Design Principles

1. **Zero AI Coupling:** No LLM SDKs or AI API keys exist in the codebase.
2. **Single Source of Truth (Service Layer):** Both the FastAPI REST endpoints and the MCP tools delegate to the same `CampaignService`, ensuring identical validation, slug generation, and status transition rules.
3. **Database Portability:** All queries go through a Repository interface backed by SQLAlchemy 2.0 async sessions, using standard SQL types so switching from SQLite (`sqlite+aiosqlite`) to PostgreSQL (`postgresql+asyncpg`) only requires changing `DATABASE_URL`.
4. **Secure by Default:**
   - Dashboard/API mutations require a configured `API_AUTH_TOKEN`.
   - Remote MCP requests require `MCP_AUTH_TOKEN`.
   - Public `/c/{slug}` pages only expose campaigns in `published` status.
   - Strict Pydantic v2 schemas validate all inputs and sanitize slugs.

---

## 3. File Responsibilities

### Root Files
| File | Responsibility |
| :--- | :--- |
| `README.md` | Project overview, tech stack, folder layout, and quickstart commands. |
| `requirements.txt` | Pinned Python dependencies for FastAPI, MCP SDK, SQLAlchemy, and testing. |
| `.gitignore` | Excludes `.env`, SQLite `.db` files, `.venv`, `__pycache__`, and IDE files. |
| `.env.example` | Template of required environment variables (server, DB, auth tokens). |

### Backend (`backend/app/`)
| File (Planned) | Responsibility |
| :--- | :--- |
| `backend/app/main.py` | FastAPI application factory, lifespan management (DB init + MCP session manager), static/template mounting, CORS, and router registration. |
| `backend/app/core/config.py` | `pydantic-settings` configuration loader reading `.env` and validating required settings. |
| `backend/app/core/security.py` | Bearer token verification dependencies for REST API and MCP transport, plus slug sanitization helpers. |
| `backend/app/core/exceptions.py` | Domain exceptions (`CampaignNotFoundError`, `SlugConflictError`, `InvalidStatusTransitionError`) and FastAPI exception handlers. |
| `backend/app/db/base.py` | SQLAlchemy `DeclarativeBase` and common model mixins (timestamps). |
| `backend/app/db/session.py` | Async engine creation, `async_sessionmaker`, and `init_db()` / `get_db()` dependency. |
| `backend/app/models/campaign.py` | `Campaign` ORM model (`id`, `slug`, `title`, `headline`, `description`, `promo_content`, `cta_text`, `cta_url`, `status`, `published_at`, `created_at`, `updated_at`). |
| `backend/app/schemas/campaign.py` | Pydantic v2 schemas for create, update, status change, response DTOs, and list pagination/filtering. |
| `backend/app/repositories/campaign_repo.py` | Database abstraction (`CampaignRepository`) encapsulating all CRUD and query operations. |
| `backend/app/services/campaign_service.py` | Business logic: unique slug generation, status transitions (`draft` <-> `published` <-> `archived`), and public-only filtering. |
| `backend/app/api/routes/health.py` | `GET /health` endpoint for readiness/liveness checks. |
| `backend/app/api/routes/campaigns.py` | Authenticated REST API (`/api/v1/campaigns`) for listing, creating, updating, deleting, publishing, and unpublishing campaigns. |
| `backend/app/api/routes/public.py` | Public routes (`GET /c/{slug}`) rendering published campaign landing pages and `404` for drafts/archived/missing campaigns. |
| `backend/app/mcp/server.py` | Official Python MCP SDK server (`FastMCP` / `MCPServer`) exposing campaign tools (`create_campaign`, `list_campaigns`, `get_campaign`, `update_campaign`, `publish_campaign`, `unpublish_campaign`, `archive_campaign`) over Streamable HTTP (`/mcp`). |

### Frontend (`frontend/`)
| File (Planned) | Responsibility |
| :--- | :--- |
| `frontend/templates/dashboard.html` | Main SaaS dashboard shell (campaign list, status filters, create/edit modal, preview & publish controls). |
| `frontend/templates/public_campaign.html` | Clean, responsive public landing page template for published campaigns at `/c/{slug}`. |
| `frontend/static/css/styles.css` | Design system, responsive layout, cards, badges, modals, and form styling. |
| `frontend/static/js/api.js` | Lightweight `fetch` wrapper for `/api/v1/campaigns` with auth header and error handling. |
| `frontend/static/js/dashboard.js` | Vanilla JS state management, DOM rendering, filtering, modal forms, and toast notifications. |

### Tests (`tests/`)
| File (Planned) | Responsibility |
| :--- | :--- |
| `tests/conftest.py` | In-memory/temp SQLite test database fixture and `httpx.AsyncClient` setup. |
| `tests/test_campaigns_api.py` | Integration tests for REST CRUD, validation, auth, and publish/unpublish flows. |
| `tests/test_public_pages.py` | Tests verifying `/c/{slug}` visibility rules (published vs. draft/archived). |
| `tests/test_mcp_server.py` | Tests for MCP Streamable HTTP connectivity, tool discovery, and campaign tool execution. |
