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
  https://launchdesk-v1uq.onrender.com/mcp/
  ```
  > LaunchDesk's web dashboard (`https://launchdesk-v1uq.onrender.com/`) is a public workspace with no login required, while the `/mcp/` endpoint remains protected by a separate `MCP_AUTH_TOKEN` Bearer token.

---

## 2. Required Authentication Configuration

LaunchDesk uses **discovery-compatible API-key authentication** on `/mcp/`:
- **Public MCP Discovery:** `initialize`, `notifications/initialized`, `ping`, and `tools/list` work without a token so Claude can discover the server and its 6 tools during connector setup.
- **Protected MCP Execution:** `tools/call` (creating, listing, reading, updating, publishing, and deleting campaigns) requires `Authorization: Bearer <MCP_AUTH_TOKEN>`.

1. Set a strong secret in `.env` (or Render Environment Variables):
   ```env
   BASE_URL=https://launchdesk-v1uq.onrender.com
   MCP_AUTH_TOKEN=<your-strong-random-secret>
   ```
   For local development only, `Settings` defaults `MCP_AUTH_TOKEN` to `launchdesk-dev-mcp-token`.
2. Any `tools/call` request without a valid Bearer token is rejected with `401 Unauthorized`.

---

## 3. Manual Configuration Inside Claude

Follow these steps in Claude to add LaunchDesk as a custom MCP connector:

1. **Step 1 — Enter MCP URL:**
   - Open **Claude** → **Settings** → **Connectors** → **Add custom connector**.
   - **Name:** `LaunchDesk`
   - **Remote MCP Server URL:** `https://launchdesk-v1uq.onrender.com/mcp/`
2. **Step 2 — Configure API Key Authentication:**
   - Select **API key** authentication.
   - Choose **`Authorization: Bearer`**.
   - Paste the **raw `MCP_AUTH_TOKEN`** value as the key (do **not** type `Bearer `—Claude automatically adds the `Bearer ` prefix).
3. Save the connector and verify that Claude discovers all **6** LaunchDesk tools:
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
