# Connecting Claude to LaunchDesk (Remote MCP Connector)

This guide explains how to connect **Claude** to LaunchDesk using Claude's **remote MCP custom connector** over **Streamable HTTP**.

> **Note:** LaunchDesk does not use an Anthropic API key. Claude performs all AI copywriting on the client side and calls LaunchDesk's MCP tools to store, update, publish, and manage campaigns.

---

## 1. Exact MCP Endpoint URL

- **Local Development URL:**
  ```text
  http://127.0.0.1:8000/mcp/
  ```
- **Production HTTPS URL (for Claude Remote Connector):**
  ```text
  https://<your-public-domain>/mcp/
  ```
  > Claude's remote MCP connector requires a publicly reachable **HTTPS** URL. For local testing before deploying to a cloud host (Render, Railway, Fly.io, Cloud Run, etc.), you can expose `http://127.0.0.1:8000` over HTTPS using a tunnel such as `cloudflared` or `ngrok`.

---

## 2. Required Authentication Configuration

LaunchDesk protects `/mcp/` with HTTP Bearer token authentication (`MCPBearerAuthMiddleware`).

1. Set a strong secret in `.env` (never commit `.env` to version control):
   ```env
   BASE_URL=https://<your-public-domain>
   MCP_AUTH_TOKEN=<your-strong-random-secret>
   ```
   For local development only, `.env.example` / `Settings` defaults `MCP_AUTH_TOKEN` to `launchdesk-dev-mcp-token`.
2. Any request to `/mcp/` without `Authorization: Bearer <MCP_AUTH_TOKEN>` is rejected with `401 Unauthorized`.

---

## 3. Manual Configuration Inside Claude

Follow these steps in Claude to add LaunchDesk as a custom MCP connector:

1. Ensure LaunchDesk is running and reachable over HTTPS (e.g., `https://<your-public-domain>/mcp/`).
2. Open **Claude** → **Settings** → **Connectors** (or **Integrations** → **Add custom connector**).
3. Enter the connector details:
   - **Name:** `LaunchDesk`
   - **Remote MCP Server URL:** `https://<your-public-domain>/mcp/`
   - **Transport:** `Streamable HTTP`
   - **Authentication / Headers:**
     - Header Name: `Authorization`
     - Header Value: `Bearer <your-MCP_AUTH_TOKEN>`
4. Save the connector and verify that Claude discovers all **6** LaunchDesk tools:
   - `create_campaign`
   - `list_campaigns`
   - `get_campaign`
   - `update_campaign`
   - `publish_campaign`
   - `delete_campaign`

---

## 4. Example Prompts to Use in Claude

Once connected, you can ask Claude to manage your campaigns using natural language:

1. **Create a promotional campaign:**
   > "Write a spring marketing campaign for my coffee shop 'Roast & Co.' offering 20% off single-origin espresso bags in April, and save it in LaunchDesk."
   *(Claude generates the copy and calls `create_campaign`.)*

2. **List all campaigns:**
   > "List all my marketing campaigns in LaunchDesk and show their current statuses."
   *(Claude calls `list_campaigns`.)*

3. **Retrieve a campaign:**
   > "Show me the full details of my Spring Espresso campaign in LaunchDesk."
   *(Claude calls `list_campaigns` to find the ID if needed, then `get_campaign`.)*

4. **Update a campaign description:**
   > "Update the description of my Spring Espresso campaign to highlight free local delivery on orders over $30."
   *(Claude calls `update_campaign` with the revised `description`.)*

5. **Publish a campaign:**
   > "Publish my Spring Espresso campaign in LaunchDesk and give me the public link."
   *(Claude calls `publish_campaign` and shares the returned `public_url`.)*

6. **Delete a campaign:**
   > "Delete the Spring Espresso campaign from LaunchDesk."
   *(Claude calls `delete_campaign`.)*
