# LaunchDesk Production Deployment Guide

LaunchDesk is a single-service Python/FastAPI application that serves:
- The **SaaS Dashboard** (`/`)
- The **REST API** (`/api/*`)
- **Public Campaign Pages** (`/c/{slug}`)
- The **MCP Streamable HTTP Server** (`/mcp/`)

> **Important:** Most cloud PaaS platforms (Render, Railway, Fly.io, Cloud Run) use **ephemeral container filesystems** that reset on redeploy or restart. For production, use **managed PostgreSQL** via `DATABASE_URL` (supported natively by `DatabaseManager` via `psycopg`) so campaign data survives restarts and redeployments.

---

## 1. Recommended Hosting & Estimated Cost

| Component | Recommended Option | Free / Starter Tier | Paid Production Tier |
| :--- | :--- | :--- | :--- |
| **App Hosting** | **Render** (Docker Web Service) or **Railway** / **Fly.io** | **\$0/month** (Render Free Web Service; spins down when idle) | **\$7/month** (Render Starter: always-on, zero cold starts) |
| **Database** | **Render Managed PostgreSQL** (or Neon / Supabase Postgres) | **\$0/month** (Free tier, 90-day / starter limits) | **\$7/month** (Starter persistent Postgres with backups) |
| **TLS / HTTPS** | Included automatically by Render / Railway / Fly.io | **\$0/month** | **\$0/month** |

---

## 2. Production Environment Variables

Configure these variables in your hosting provider's dashboard (never commit secrets):

| Variable | Example Production Value | Purpose |
| :--- | :--- | :--- |
| `APP_ENV` | `production` | Sets production mode |
| `DEBUG` | `false` | Disables debug output |
| `BASE_URL` | `https://launchdesk-v1uq.onrender.com` | Used by MCP `publish_campaign` to build public URLs |
| `CORS_ORIGINS` | `https://launchdesk-v1uq.onrender.com` | Restricts browser CORS to your HTTPS domain |
| `DATABASE_URL` | `postgresql://user:pass@host:5432/launchdesk` | Persistent PostgreSQL connection string |
| `MCP_AUTH_TOKEN` | `<random-32+-char-secret>` | Protects `/mcp/` Streamable HTTP endpoint for Claude |
| `RATE_LIMIT_PER_MINUTE` | `120` | Per-IP sliding-window rate limit for `/api/` and `/mcp/` |

> **Public Dashboard Note:** LaunchDesk's web dashboard requires **no login or API token**. Anyone with the application URL can view, create, edit, and publish campaigns in the shared public workspace, while `/mcp/` remains protected by `MCP_AUTH_TOKEN`.

---

## 3. Deployment Steps (Render Blueprint)

1. Push the LaunchDesk project to a private GitHub/GitLab repository (or deploy the Docker image).
2. In Render, click **New** → **Blueprint** and select the repository containing `render.yaml` and `Dockerfile`.
3. Verify `BASE_URL` and `CORS_ORIGINS` in the Render environment settings match `https://launchdesk-v1uq.onrender.com`.
4. Render automatically provisions the PostgreSQL database (`launchdesk-db`), injects `DATABASE_URL`, and generates `MCP_AUTH_TOKEN`.
5. Open `https://launchdesk-v1uq.onrender.com/` directly in any browser—no login or token configuration is required.
6. Connect Claude using `https://launchdesk-v1uq.onrender.com/mcp/` and `Authorization: Bearer <MCP_AUTH_TOKEN>` (see [CLAUDE_SETUP.md](CLAUDE_SETUP.md)).

---

## 4. Post-Deployment Verification Steps

1. **Health Check:**
   `GET https://launchdesk-v1uq.onrender.com/api/health` → expect `200 OK` with `"database": "connected"`.
2. **Public Dashboard:**
   Open `https://launchdesk-v1uq.onrender.com/` directly without any login, create a campaign, and verify it persists across a service restart.
3. **Public Campaign Page:**
   Publish a campaign and open `https://launchdesk-v1uq.onrender.com/c/<slug>` in an incognito window.
4. **MCP Endpoint Protection:**
   Verify `POST https://launchdesk-v1uq.onrender.com/mcp/` without a Bearer token returns `401 Unauthorized`, then test with Claude's remote MCP connector.
