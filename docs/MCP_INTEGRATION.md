# LaunchDesk MCP Integration Guide

LaunchDesk exposes a **Model Context Protocol (MCP)** server built with the official Python MCP SDK (`mcp`) using **Streamable HTTP** transport.

Claude performs all AI copywriting and campaign ideation on the client side, then calls LaunchDesk MCP tools to persist, update, publish, and manage campaigns. LaunchDesk contains **zero AI APIs or AI keys**.

---

## 1. MCP Endpoint & Authentication

- **Local Endpoint URL:** `http://127.0.0.1:8000/mcp/`
- **Production HTTPS URL:** `https://<your-domain>/mcp/`
- **Transport:** Streamable HTTP (`MCPServer.streamable_http_app`)
- **Authentication:** HTTP Bearer Token required on all `/mcp/` requests:
  ```text
  Authorization: Bearer <MCP_AUTH_TOKEN>
  ```
  Set `MCP_AUTH_TOKEN` in your `.env` file (defaults to `launchdesk-dev-mcp-token` for local development—always change this in production). Requests without a valid token receive `401 Unauthorized`.

---

## 2. Available MCP Tools

### `create_campaign`
Creates and saves a new marketing campaign in `draft` status.
- **Arguments:**
  - `title` (`string`, required)
  - `business_name` (`string`, required)
  - `campaign_type` (`string`, required)
  - `description` (`string`, required)
  - `offer_details` (`string`, required)
  - `call_to_action` (`string`, required)
  - `start_date` (`string | null`, optional, `YYYY-MM-DD`)
  - `end_date` (`string | null`, optional, `YYYY-MM-DD`)
  - `public_slug` (`string | null`, optional; auto-generated from `title` if omitted)
- **Returns:** `{"message": "...", "campaign": { ... }}`

### `list_campaigns`
Lists saved campaigns with their IDs, statuses, and slugs.
- **Arguments:**
  - `status` (`string | null`, optional: `draft`, `published`, or `archived`)
  - `limit` (`integer`, optional, default `50`, max `200`)
  - `offset` (`integer`, optional, default `0`)
- **Returns:** `{"count": <int>, "campaigns": [{ "id", "title", "business_name", "campaign_type", "status", "public_slug", "updated_at" }, ...]}`

### `get_campaign`
Retrieves complete details for a single campaign.
- **Arguments:**
  - `campaign_id` (`string`, required)
- **Returns:** `{"campaign": { ... }, "public_url": "<BASE_URL>/c/<slug>" | null}`

### `update_campaign`
Updates one or more editable fields on an existing campaign.
- **Arguments:**
  - `campaign_id` (`string`, required)
  - Optional fields: `title`, `business_name`, `campaign_type`, `description`, `offer_details`, `call_to_action`, `start_date`, `end_date`, `public_slug`, `status`
- **Returns:** `{"message": "...", "campaign": { ... }}`

### `publish_campaign`
Publishes a campaign and returns its live public URL.
- **Arguments:**
  - `campaign_id` (`string`, required)
- **Returns:** `{"message": "...", "public_url": "<BASE_URL>/c/<slug>", "campaign": { ... }}`

### `delete_campaign`
Permanently deletes a campaign by ID.
- **Arguments:**
  - `campaign_id` (`string`, required)
- **Returns:** `{"deleted": true, "campaign_id": "...", "message": "..."}`

---

## 3. How Claude Connects

### Remote Claude Connector (HTTPS / Streamable HTTP)
1. Deploy LaunchDesk behind HTTPS (e.g., Render, Railway, Fly.io, Cloud Run, or Nginx + TLS) and set:
   - `BASE_URL=https://your-launchdesk-domain.com`
   - `MCP_AUTH_TOKEN=<strong-random-secret>`
2. In Claude's remote MCP integration settings, configure:
   - **Server URL:** `https://your-launchdesk-domain.com/mcp/`
   - **Transport:** Streamable HTTP
   - **Authorization Header:** `Bearer <MCP_AUTH_TOKEN>`

### Local Testing with `mcp` Python Client
Start the server:
```powershell
.\.venv\Scripts\Activate.ps1
uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```
Run the automated MCP Streamable HTTP integration tests:
```powershell
.\.venv\Scripts\pytest.exe tests/test_mcp.py -v
```
