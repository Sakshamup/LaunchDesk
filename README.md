# LaunchDesk

**LaunchDesk** is an MCP-powered marketing campaign management platform for small businesses.

Business owners use **Claude** to write marketing campaign copy and promotional offers. Claude connects directly to LaunchDesk through a real **Model Context Protocol (MCP)** server over **Streamable HTTP** to save, update, publish, and manage campaigns—while business owners retain full control in a modern SaaS dashboard.

> **Zero AI Inside:** LaunchDesk contains **no** AI SDKs, LLM calls, or AI API keys (no OpenAI, Anthropic, Gemini, or Groq keys). All AI copywriting is performed externally by Claude via MCP.

---

## Business Overview

- **Problem Solved:** Small business owners struggle to turn AI-drafted marketing ideas into organized, editable, shareable promotional campaigns without paying for bloated website builders or manually copy-pasting between chat windows and spreadsheets.
- **Target Customers:** Local businesses, cafes, bakeries, boutiques, salons, and service providers who already use Claude for marketing copy and need a lightweight system of record to manage and publish offers.
- **Key Product Features:**
  - **MCP Server (`/mcp/`):** Official Python MCP SDK (`mcp==2.4.1`) with Streamable HTTP transport and separate Bearer token auth (`MCP_AUTH_TOKEN`).
  - **SaaS Dashboard (`/`):** Publicly accessible, zero-login HTML5/CSS3/Vanilla JS dashboard (shared public workspace) with metrics, filtering, search, creation/editing forms, and delete confirmation.
  - **Lifecycle Management:** `draft` → `published` → `archived` transitions with validation and unique `public_slug` enforcement.
  - **Public Campaign Pages (`/c/{slug}`):** Shareable landing pages that only expose `published` campaigns.

---

## Architecture

```text
+-------------------+     Streamable HTTP (/mcp/)     +--------------------------+
|   Claude Client   |  <--------------------------->  |   LaunchDesk MCP Server  |
| (AI Copywriting)  |     (Bearer Token Auth)         |   (Official MCP SDK)     |
+-------------------+                                 +------------+-------------+
                                                                   |
+-------------------+     REST API (/api/*)                        v
|  SaaS Dashboard   |  <--------------------------->  +--------------------------+
| (HTML/CSS/JS UI)  |     (Optional Bearer Auth)      |   CampaignService Layer  |
+-------------------+                                 +------------+-------------+
                                                                   |
+-------------------+     HTTP GET (/c/{slug})                     v
|  Public Visitors  |  <--------------------------->  +--------------------------+
| (Landing Pages)   |     (Published Only)            |  SQLite / PostgreSQL     |
+-------------------+                                 +--------------------------+
```

---

## Technology Stack

- **Backend:** Python, FastAPI, Uvicorn, Pydantic v2
- **MCP Server:** Official Python MCP SDK (`mcp==2.4.1`), Streamable HTTP transport
- **Database:** SQLite (local/dev) & PostgreSQL via `psycopg` (production)
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (zero frameworks)
- **Testing:** `pytest`, `httpx` / `httpx2`, `unittest`

---

## MCP Tools

| Tool | Purpose |
| :--- | :--- |
| `create_campaign` | Create and save a new campaign in `draft` status |
| `list_campaigns` | List saved campaigns with IDs, statuses, and slugs |
| `get_campaign` | Retrieve full campaign details by ID |
| `update_campaign` | Update editable campaign fields |
| `publish_campaign` | Publish a campaign and return its public `/c/{slug}` URL |
| `delete_campaign` | Permanently delete a campaign by ID |

See [docs/MCP_INTEGRATION.md](docs/MCP_INTEGRATION.md) and [docs/CLAUDE_SETUP.md](docs/CLAUDE_SETUP.md) for full schemas and Claude connector instructions.

---

## Business Model & Proposed Pricing

*Note: LaunchDesk is a pre-launch assignment project; the tiers below represent the proposed SaaS pricing model.*

- **Starter (\$0/month):** Up to 5 active campaigns, Claude MCP integration, public `/c/{slug}` pages.
- **Growth (\$19/month):** Unlimited campaigns, custom slugs, priority support, team access.
- **Agency (\$49/month):** Multi-business workspaces and white-label public campaign pages.

---

## Local Setup & Testing (Windows PowerShell)

```powershell
# 1. Create and activate a virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure environment variables
Copy-Item .env.example .env

# 4. Run the application
uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000

# 5. Run all automated tests
.\.venv\Scripts\pytest.exe -v
```

---

## Production Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for Docker (`Dockerfile`), Render Blueprint (`render.yaml`), PostgreSQL persistence, environment variables, and verification steps.

---

## Documentation

- [Architecture & File Responsibilities](docs/ARCHITECTURE.md)
- [Implementation Plan](docs/IMPLEMENTATION_PLAN.md)
- [MCP Integration Guide](docs/MCP_INTEGRATION.md)
- [Claude Remote Connector Setup](docs/CLAUDE_SETUP.md)
- [Production Deployment Guide](docs/DEPLOYMENT.md)
- [Final Audit & Test Report](docs/FINAL_TEST_REPORT.md)
- [Live Demo Script](docs/DEMO_SCRIPT.md)
