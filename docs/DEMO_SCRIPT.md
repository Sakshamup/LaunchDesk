# LaunchDesk — Live Demo Script

**Estimated Duration:** 3–5 minutes  
**Prerequisites:** LaunchDesk is deployed over HTTPS (or running locally at `http://127.0.0.1:8000`) and connected to Claude via the Remote MCP Connector (see [CLAUDE_SETUP.md](CLAUDE_SETUP.md)).

---

## Step 1: Show the LaunchDesk SaaS Dashboard
1. Open the LaunchDesk Dashboard (`https://<your-domain>/`).
2. Point out the clean SaaS interface: campaign metrics (`Total`, `Published`, `Drafts`, `Archived`), status indicator (`API Online`), and the **zero-AI-keys** architecture.

## Step 2: Create a Campaign Using Claude + MCP
1. Switch to **Claude** (with the `LaunchDesk` MCP connector enabled).
2. Send this prompt:
   > "Create a promotional marketing campaign in LaunchDesk for my bakery 'Golden Crust Bakery' offering 20% off weekend sourdough loaves in May, with a compelling description and call to action."
3. Show Claude discovering and calling LaunchDesk's `create_campaign` MCP tool and returning the saved campaign ID and `draft` status.

## Step 3: Verify Immediate Persistence in LaunchDesk
1. Return to the LaunchDesk Dashboard and refresh.
2. Show that **"Golden Crust Bakery"**'s campaign is immediately visible in **Recently Created Campaigns** and **Campaigns** (`draft` status).

## Step 4: Edit Claude-Created Content in the UI
1. Click **Edit** on the campaign.
2. Update the **Offer Details** (e.g., change `20% off` to `25% off`) and click **Save Changes**.
3. Show that LaunchDesk persists the human-edited version cleanly.

## Step 5: Publish & Share the Public Campaign Page
1. On the Campaign Details view, click **Publish** (or ask Claude: *"Publish my Golden Crust Bakery campaign in LaunchDesk and give me the public link."*).
2. Open the live public URL (`/c/<slug>`) in a new tab to show the clean, responsive public landing page.

## Step 6: Unpublish / Cleanup (Optional)
1. Click **Unpublish** in LaunchDesk and refresh `/c/<slug>` to show that draft campaigns are immediately hidden (`Campaign Not Available`).
