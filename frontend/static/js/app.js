/**
 * LaunchDesk SaaS Dashboard Router & Views (Vanilla JS).
 */
(function () {
  const {
    escapeHtml,
    formatDate,
    statusBadge,
    renderLoading,
    renderError,
    showToast,
    confirmDelete,
  } = window.LaunchDeskUI;
  const API = window.LaunchDeskAPI;

  const contentEl = document.getElementById("app-content");
  const titleEl = document.getElementById("page-title");
  const subtitleEl = document.getElementById("page-subtitle");

  const state = {
    campaigns: [],
    filterStatus: "all",
    searchQuery: "",
  };

  function setHeader(title, subtitle, activeRoute) {
    titleEl.textContent = title;
    subtitleEl.textContent = subtitle;
    document.querySelectorAll(".nav-link").forEach((link) => {
      link.classList.toggle("active", link.dataset.route === activeRoute);
    });
  }

  function setupMobileSidebar() {
    const sidebar = document.getElementById("sidebar");
    const backdrop = document.getElementById("sidebar-backdrop");
    const openBtn = document.getElementById("sidebar-open-btn");
    const closeBtn = document.getElementById("sidebar-close-btn");

    function close() {
      sidebar.classList.remove("open");
      backdrop.hidden = true;
    }

    openBtn.addEventListener("click", () => {
      sidebar.classList.add("open");
      backdrop.hidden = false;
    });
    closeBtn.addEventListener("click", close);
    backdrop.addEventListener("click", close);
    document.querySelectorAll(".nav-link").forEach((link) => {
      link.addEventListener("click", close);
    });
  }

  async function refreshApiHealthIndicator() {
    const dot = document.getElementById("api-status-dot");
    const label = document.getElementById("api-status-label");
    try {
      const health = await API.health();
      dot.className = "status-dot status-dot-ok";
      label.textContent = `API Online (${health.database})`;
    } catch {
      dot.className = "status-dot status-dot-error";
      label.textContent = "API Unreachable";
    }
  }

  // 1. Dashboard Homepage
  async function renderDashboard() {
    setHeader("Dashboard", "Overview of your marketing campaigns", "dashboard");
    contentEl.innerHTML = renderLoading("Loading campaign metrics...");

    try {
      const data = await API.listCampaigns({ limit: 200 });
      const items = data.items || [];
      state.campaigns = items;

      const total = items.length;
      const published = items.filter((c) => c.status === "published").length;
      const draft = items.filter((c) => c.status === "draft").length;
      const archived = items.filter((c) => c.status === "archived").length;
      const recent = items.slice(0, 5);

      contentEl.innerHTML = `
        <section class="stats-grid" aria-label="Campaign Metrics">
          <div class="stat-card">
            <div class="stat-label">Total Campaigns</div>
            <div class="stat-value">${total}</div>
            <div class="stat-hint">All stored campaigns</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Published</div>
            <div class="stat-value">${published}</div>
            <div class="stat-hint">Live on public URLs</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Drafts</div>
            <div class="stat-value">${draft}</div>
            <div class="stat-hint">Ready for review</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Archived</div>
            <div class="stat-value">${archived}</div>
            <div class="stat-hint">Inactive campaigns</div>
          </div>
        </section>

        <section class="card">
          <div class="section-header">
            <h2 class="section-title">Recently Created Campaigns</h2>
            <a href="#campaigns" class="btn btn-secondary btn-sm">View All</a>
          </div>
          ${
            recent.length === 0
              ? `<div class="empty-state">
                  <p>No campaigns yet. Create your first marketing campaign to get started.</p>
                  <a href="#campaigns/new" class="btn btn-primary">+ Create Campaign</a>
                </div>`
              : `<div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Title</th>
                        <th>Business</th>
                        <th>Type</th>
                        <th>Status</th>
                        <th>Updated</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${recent
                        .map(
                          (c) => `
                        <tr>
                          <td><strong>${escapeHtml(c.title)}</strong></td>
                          <td>${escapeHtml(c.business_name)}</td>
                          <td><span class="badge badge-category">${escapeHtml(c.campaign_type)}</span></td>
                          <td>${statusBadge(c.status)}</td>
                          <td>${formatDate(c.updated_at)}</td>
                          <td class="table-actions">
                            <a href="#campaigns/${encodeURIComponent(c.id)}" class="btn btn-secondary btn-sm">View</a>
                            <a href="#campaigns/${encodeURIComponent(c.id)}/edit" class="btn btn-secondary btn-sm">Edit</a>
                          </td>
                        </tr>
                      `
                        )
                        .join("")}
                    </tbody>
                  </table>
                </div>`
          }
        </section>
      `;
    } catch (err) {
      contentEl.innerHTML = renderError(`Failed to load dashboard: ${err.message}`);
    }
  }

  // 2. Campaign Management Page
  async function renderCampaignsPage() {
    setHeader("Campaigns", "Manage, filter, edit, and publish your campaigns", "campaigns");
    contentEl.innerHTML = renderLoading("Loading campaigns...");

    try {
      const data = await API.listCampaigns({ limit: 200 });
      state.campaigns = data.items || [];
      drawCampaignsList();
    } catch (err) {
      contentEl.innerHTML = renderError(`Failed to load campaigns: ${err.message}`);
    }
  }

  function drawCampaignsList() {
    const query = state.searchQuery.trim().toLowerCase();
    const filtered = state.campaigns.filter((c) => {
      const matchesStatus = state.filterStatus === "all" || c.status === state.filterStatus;
      const matchesQuery =
        !query ||
        c.title.toLowerCase().includes(query) ||
        c.business_name.toLowerCase().includes(query) ||
        c.campaign_type.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });

    const statuses = ["all", "published", "draft", "archived"];

    contentEl.innerHTML = `
      <div class="toolbar">
        <div class="filter-tabs" role="tablist" aria-label="Filter campaigns by status">
          ${statuses
            .map(
              (st) => `
            <button
              type="button"
              class="filter-tab ${state.filterStatus === st ? "active" : ""}"
              data-status="${st}"
            >
              ${st.charAt(0).toUpperCase() + st.slice(1)}
            </button>
          `
            )
            .join("")}
        </div>
        <input
          type="search"
          id="campaign-search"
          class="search-input"
          placeholder="Search title, business, or type..."
          value="${escapeHtml(state.searchQuery)}"
          aria-label="Search campaigns"
        />
      </div>

      ${
        filtered.length === 0
          ? `<div class="card empty-state">
              <p>No campaigns match your current filter.</p>
              <a href="#campaigns/new" class="btn btn-primary">+ New Campaign</a>
            </div>`
          : `<div class="campaigns-grid">
              ${filtered
                .map(
                  (c) => `
                <article class="card campaign-card">
                  <div>
                    <div class="campaign-card-top">
                      <div>
                        <h3 class="campaign-card-title">${escapeHtml(c.title)}</h3>
                        <p class="campaign-card-business">${escapeHtml(c.business_name)}</p>
                      </div>
                      ${statusBadge(c.status)}
                    </div>
                    <div class="campaign-meta" style="margin-top: 12px;">
                      <span class="badge badge-category">${escapeHtml(c.campaign_type)}</span>
                      <span>Updated ${formatDate(c.updated_at)}</span>
                    </div>
                  </div>
                  <div class="campaign-card-actions">
                    <a href="#campaigns/${encodeURIComponent(c.id)}" class="btn btn-secondary btn-sm">View</a>
                    <a href="#campaigns/${encodeURIComponent(c.id)}/edit" class="btn btn-primary btn-sm">Edit</a>
                  </div>
                </article>
              `
                )
                .join("")}
            </div>`
      }
    `;

    document.querySelectorAll(".filter-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.filterStatus = btn.dataset.status;
        drawCampaignsList();
      });
    });

    const searchInput = document.getElementById("campaign-search");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        state.searchQuery = e.target.value;
        drawCampaignsList();
        const nextInput = document.getElementById("campaign-search");
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
        }
      });
    }
  }

  // 3 & 4. Campaign Creation and Editing Form
  async function renderCampaignForm(campaignId = null) {
    const isEdit = Boolean(campaignId);
    setHeader(
      isEdit ? "Edit Campaign" : "New Campaign",
      isEdit ? "Update campaign details and promotional copy" : "Create a new marketing campaign",
      isEdit ? "campaigns" : "new"
    );

    let existing = null;
    if (isEdit) {
      contentEl.innerHTML = renderLoading("Loading campaign details...");
      try {
        existing = await API.getCampaign(campaignId);
      } catch (err) {
        contentEl.innerHTML = renderError(`Failed to load campaign: ${err.message}`);
        return;
      }
    }

    contentEl.innerHTML = `
      <div class="card form-card">
        <div id="form-error-slot"></div>
        <form id="campaign-form" novalidate>
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="title">Title *</label>
              <input class="form-control" id="title" name="title" required maxlength="200"
                value="${escapeHtml(existing ? existing.title : "")}"
                placeholder="e.g., Spring Espresso Launch" />
            </div>

            <div class="form-group">
              <label class="form-label" for="business_name">Business Name *</label>
              <input class="form-control" id="business_name" name="business_name" required maxlength="150"
                value="${escapeHtml(existing ? existing.business_name : "")}"
                placeholder="e.g., Roast & Co." />
            </div>

            <div class="form-group">
              <label class="form-label" for="campaign_type">Campaign Type *</label>
              <input class="form-control" id="campaign_type" name="campaign_type" required maxlength="100"
                value="${escapeHtml(existing ? existing.campaign_type : "")}"
                placeholder="e.g., seasonal_promo, product_launch" />
            </div>

            <div class="form-group">
              <label class="form-label" for="call_to_action">Call to Action *</label>
              <input class="form-control" id="call_to_action" name="call_to_action" required maxlength="120"
                value="${escapeHtml(existing ? existing.call_to_action : "")}"
                placeholder="e.g., Claim 20% Off" />
            </div>

            <div class="form-group full-width">
              <label class="form-label" for="description">Description *</label>
              <textarea class="form-control" id="description" name="description" required maxlength="5000"
                placeholder="Describe the campaign story and value proposition...">${escapeHtml(existing ? existing.description : "")}</textarea>
            </div>

            <div class="form-group full-width">
              <label class="form-label" for="offer_details">Offer Details *</label>
              <textarea class="form-control" id="offer_details" name="offer_details" required maxlength="1000"
                placeholder="e.g., 20% off your first order with code SPRING20">${escapeHtml(existing ? existing.offer_details : "")}</textarea>
            </div>

            <div class="form-group">
              <label class="form-label" for="start_date">Start Date</label>
              <input class="form-control" type="date" id="start_date" name="start_date"
                value="${escapeHtml(existing && existing.start_date ? existing.start_date : "")}" />
            </div>

            <div class="form-group">
              <label class="form-label" for="end_date">End Date</label>
              <input class="form-control" type="date" id="end_date" name="end_date"
                value="${escapeHtml(existing && existing.end_date ? existing.end_date : "")}" />
            </div>

            <div class="form-group full-width">
              <label class="form-label" for="public_slug">Public URL Slug (optional)</label>
              <input class="form-control" id="public_slug" name="public_slug" maxlength="120"
                value="${escapeHtml(existing ? existing.public_slug : "")}"
                placeholder="auto-generated-from-title-if-blank" />
              <span class="form-hint">Used for the public campaign URL: /c/your-slug</span>
            </div>
          </div>

          <div class="form-actions">
            <a href="${isEdit ? `#campaigns/${encodeURIComponent(campaignId)}` : "#campaigns"}" class="btn btn-secondary">
              Cancel
            </a>
            <button type="submit" id="save-campaign-btn" class="btn btn-primary">
              ${isEdit ? "Save Changes" : "Create Campaign"}
            </button>
          </div>
        </form>
      </div>
    `;

    const form = document.getElementById("campaign-form");
    const errorSlot = document.getElementById("form-error-slot");
    const submitBtn = document.getElementById("save-campaign-btn");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      errorSlot.innerHTML = "";

      const payload = {
        title: form.title.value.trim(),
        business_name: form.business_name.value.trim(),
        campaign_type: form.campaign_type.value.trim(),
        description: form.description.value.trim(),
        offer_details: form.offer_details.value.trim(),
        call_to_action: form.call_to_action.value.trim(),
        start_date: form.start_date.value || null,
        end_date: form.end_date.value || null,
      };

      const slugVal = form.public_slug.value.trim();
      if (slugVal) {
        payload.public_slug = slugVal;
      }

      if (
        !payload.title ||
        !payload.business_name ||
        !payload.campaign_type ||
        !payload.description ||
        !payload.offer_details ||
        !payload.call_to_action
      ) {
        errorSlot.innerHTML = renderError("Please fill in all required fields.");
        return;
      }

      if (payload.start_date && payload.end_date && payload.end_date < payload.start_date) {
        errorSlot.innerHTML = renderError("End date cannot be earlier than start date.");
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = isEdit ? "Saving..." : "Creating...";

      try {
        const saved = isEdit
          ? await API.updateCampaign(campaignId, payload)
          : await API.createCampaign(payload);
        showToast(
          isEdit ? "Campaign updated successfully." : "Campaign created successfully.",
          "success"
        );
        window.location.hash = `#campaigns/${encodeURIComponent(saved.id)}`;
      } catch (err) {
        errorSlot.innerHTML = renderError(err.message);
        showToast(err.message, "error");
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? "Save Changes" : "Create Campaign";
      }
    });
  }

  // 5. Campaign Detail View
  async function renderCampaignDetail(campaignId) {
    setHeader("Campaign Details", "Inspect, publish, preview, or delete this campaign", "campaigns");
    contentEl.innerHTML = renderLoading("Loading campaign...");

    try {
      const c = await API.getCampaign(campaignId);
      const isPublished = c.status === "published";
      const isArchived = c.status === "archived";

      contentEl.innerHTML = `
        <div class="detail-header">
          <div>
            <div class="public-hero-badges">
              ${statusBadge(c.status)}
              <span class="badge badge-category">${escapeHtml(c.campaign_type)}</span>
            </div>
            <h2 style="margin: 0 0 4px; font-size: 1.5rem;">${escapeHtml(c.title)}</h2>
            <p class="page-subtitle">${escapeHtml(c.business_name)}</p>
          </div>

          <div class="detail-actions">
            <a href="#campaigns/${encodeURIComponent(c.id)}/edit" class="btn btn-secondary">Edit</a>
            <a href="#preview/${encodeURIComponent(c.id)}" class="btn btn-secondary">Public Preview</a>
            ${
              isPublished
                ? `<button id="unpublish-btn" class="btn btn-secondary">Unpublish</button>`
                : isArchived
                ? `<button id="unpublish-btn" class="btn btn-secondary">Restore to Draft</button>`
                : `<button id="publish-btn" class="btn btn-success">Publish</button>`
            }
            ${
              !isArchived
                ? `<button id="archive-btn" class="btn btn-secondary">Archive</button>`
                : ""
            }
            <button id="delete-btn" class="btn btn-danger">Delete</button>
          </div>
        </div>

        <div class="detail-grid">
          <div class="card">
            <h3 class="detail-section-label">Description</h3>
            <p class="detail-text">${escapeHtml(c.description)}</p>

            <h3 class="detail-section-label">Offer Details</h3>
            <div class="offer-banner" style="margin-top: 8px;">
              <strong>Promotional Offer</strong>
              <p>${escapeHtml(c.offer_details)}</p>
            </div>

            <h3 class="detail-section-label">Call to Action</h3>
            <p class="detail-text"><strong>${escapeHtml(c.call_to_action)}</strong></p>
          </div>

          <div class="card">
            <h3 class="detail-section-label" style="margin-bottom: 14px;">Campaign Metadata</h3>
            <div class="meta-list">
              <div class="meta-item">
                <span>Status</span>
                ${statusBadge(c.status)}
              </div>
              <div class="meta-item">
                <span>Public Slug</span>
                <code>${escapeHtml(c.public_slug)}</code>
              </div>
              <div class="meta-item">
                <span>Public URL</span>
                ${
                  isPublished
                    ? `<a href="/c/${encodeURIComponent(c.public_slug)}" target="_blank" rel="noopener" style="color: var(--accent-indigo); font-weight: 600;">/c/${escapeHtml(c.public_slug)} &#8599;</a>`
                    : `<span class="form-hint">Publish to activate</span>`
                }
              </div>
              <div class="meta-item">
                <span>Start Date</span>
                <span>${formatDate(c.start_date)}</span>
              </div>
              <div class="meta-item">
                <span>End Date</span>
                <span>${formatDate(c.end_date)}</span>
              </div>
              <div class="meta-item">
                <span>Created</span>
                <span>${formatDate(c.created_at)}</span>
              </div>
              <div class="meta-item">
                <span>Last Updated</span>
                <span>${formatDate(c.updated_at)}</span>
              </div>
            </div>
          </div>
        </div>
      `;

      const publishBtn = document.getElementById("publish-btn");
      if (publishBtn) {
        publishBtn.addEventListener("click", async () => {
          publishBtn.disabled = true;
          try {
            await API.publishCampaign(c.id);
            showToast("Campaign published!", "success");
            renderCampaignDetail(c.id);
          } catch (err) {
            showToast(err.message, "error");
            publishBtn.disabled = false;
          }
        });
      }

      const unpublishBtn = document.getElementById("unpublish-btn");
      if (unpublishBtn) {
        unpublishBtn.addEventListener("click", async () => {
          unpublishBtn.disabled = true;
          try {
            await API.unpublishCampaign(c.id);
            showToast("Campaign moved to draft.", "success");
            renderCampaignDetail(c.id);
          } catch (err) {
            showToast(err.message, "error");
            unpublishBtn.disabled = false;
          }
        });
      }

      const archiveBtn = document.getElementById("archive-btn");
      if (archiveBtn) {
        archiveBtn.addEventListener("click", async () => {
          archiveBtn.disabled = true;
          try {
            await API.updateCampaign(c.id, { status: "archived" });
            showToast("Campaign archived.", "success");
            renderCampaignDetail(c.id);
          } catch (err) {
            showToast(err.message, "error");
            archiveBtn.disabled = false;
          }
        });
      }

      const deleteBtn = document.getElementById("delete-btn");
      if (deleteBtn) {
        deleteBtn.addEventListener("click", async () => {
          const confirmed = await confirmDelete(c.title);
          if (!confirmed) return;
          deleteBtn.disabled = true;
          try {
            await API.deleteCampaign(c.id);
            showToast("Campaign deleted.", "success");
            window.location.hash = "#campaigns";
          } catch (err) {
            showToast(err.message, "error");
            deleteBtn.disabled = false;
          }
        });
      }
    } catch (err) {
      contentEl.innerHTML = renderError(`Failed to load campaign: ${err.message}`);
    }
  }

  // 6. Public Campaign Preview (inside dashboard)
  async function renderPublicPreview(campaignId) {
    setHeader("Public Campaign Preview", "How visitors see your campaign landing page", "campaigns");
    contentEl.innerHTML = renderLoading("Loading public preview...");

    try {
      const c = await API.getCampaign(campaignId);
      let publicData = null;
      let isLive = false;

      if (c.status === "published") {
        publicData = await API.getPublicCampaign(c.public_slug);
        isLive = true;
      } else {
        publicData = c;
      }

      contentEl.innerHTML = `
        <div class="toolbar">
          <a href="#campaigns/${encodeURIComponent(c.id)}" class="btn btn-secondary btn-sm">
            &larr; Back to Campaign Details
          </a>
          ${
            isLive
              ? `<a href="/c/${encodeURIComponent(publicData.public_slug)}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">
                  Open Live Public Page &#8599;
                </a>`
              : ""
          }
        </div>

        ${
          !isLive
            ? `<div class="preview-notice">
                Preview Mode: This campaign is currently <strong>${escapeHtml(c.status)}</strong>. Visitors cannot access <code>/c/${escapeHtml(c.public_slug)}</code> until you publish it.
              </div>`
            : ""
        }

        <article class="card public-hero-card" style="max-width: 780px; margin: 0 auto;">
          <div class="public-hero-badges">
            <span class="badge badge-category">${escapeHtml(publicData.campaign_type)}</span>
            ${statusBadge(c.status)}
          </div>
          <h2 class="public-hero-title">${escapeHtml(publicData.title)}</h2>
          <p class="public-hero-business">Presented by ${escapeHtml(publicData.business_name)}</p>

          <p class="detail-text">${escapeHtml(publicData.description)}</p>

          <div class="offer-banner">
            <strong>Special Offer</strong>
            <p>${escapeHtml(publicData.offer_details)}</p>
          </div>

          <div class="public-cta-row">
            <div class="form-hint">
              ${
                publicData.start_date || publicData.end_date
                  ? `Valid: ${formatDate(publicData.start_date)} &ndash; ${formatDate(publicData.end_date)}`
                  : "Limited-time promotion"
              }
            </div>
            <button type="button" class="btn btn-primary">
              ${escapeHtml(publicData.call_to_action)}
            </button>
          </div>
        </article>
      `;
    } catch (err) {
      contentEl.innerHTML = renderError(`Failed to load preview: ${err.message}`);
    }
  }

  // 7. Settings Page
  async function renderSettings() {
    setHeader("Settings", "Workspace configuration and backend connectivity", "settings");
    const currentBaseUrl = API.getBaseUrl() || window.location.origin;

    contentEl.innerHTML = `
      <div class="detail-grid">
        <div class="card">
          <h2 class="section-title" style="margin-bottom: 12px;">API Connection</h2>
          <form id="settings-form">
            <div class="form-group">
              <label class="form-label" for="api-base-url">Backend API Base URL</label>
              <input class="form-control" id="api-base-url" type="url"
                value="${escapeHtml(API.getBaseUrl())}"
                placeholder="Leave blank to use current origin (${escapeHtml(window.location.origin)})" />
              <span class="form-hint">Currently targeting: <code>${escapeHtml(currentBaseUrl)}</code></span>
            </div>
            <div class="form-group" style="margin-top: 14px;">
              <label class="form-label" for="api-auth-token">API Bearer Token (if enabled in production)</label>
              <input class="form-control" id="api-auth-token" type="password"
                value="${escapeHtml(API.getAuthToken())}"
                placeholder="Optional in local dev; required when API_AUTH_TOKEN is set" />
            </div>
            <div class="form-actions" style="justify-content: flex-start;">
              <button type="submit" class="btn btn-primary">Save Settings</button>
              <button type="button" id="check-health-btn" class="btn btn-secondary">Test Connection</button>
            </div>
          </form>
          <div id="health-result" style="margin-top: 16px;"></div>
        </div>

        <div class="card">
          <h2 class="section-title" style="margin-bottom: 12px;">Platform Architecture</h2>
          <div class="meta-list">
            <div class="meta-item">
              <span>Application</span>
              <strong>LaunchDesk SaaS</strong>
            </div>
            <div class="meta-item">
              <span>Backend</span>
              <span>FastAPI + SQLite</span>
            </div>
            <div class="meta-item">
              <span>AI Integration</span>
              <span>None (External via Claude MCP)</span>
            </div>
            <div class="meta-item">
              <span>Swagger Docs</span>
              <a href="/docs" target="_blank" rel="noopener" style="color: var(--accent-indigo); font-weight: 600;">/docs &#8599;</a>
            </div>
          </div>
        </div>
      </div>
    `;

    const settingsForm = document.getElementById("settings-form");
    const checkBtn = document.getElementById("check-health-btn");
    const healthResult = document.getElementById("health-result");

    settingsForm.addEventListener("submit", (e) => {
      e.preventDefault();
      API.setBaseUrl(document.getElementById("api-base-url").value);
      API.setAuthToken(document.getElementById("api-auth-token").value);
      showToast("Settings saved.", "success");
      refreshApiHealthIndicator();
      renderSettings();
    });

    checkBtn.addEventListener("click", async () => {
      healthResult.innerHTML = renderLoading("Checking backend health...");
      try {
        const res = await API.health();
        healthResult.innerHTML = `
          <div class="sidebar-status-card">
            <div class="status-dot-row">
              <span class="status-dot status-dot-ok"></span>
              <span>Healthy &mdash; ${escapeHtml(res.app)} (${escapeHtml(res.environment)})</span>
            </div>
            <p class="sidebar-note">Database: ${escapeHtml(res.database)}</p>
          </div>
        `;
      } catch (err) {
        healthResult.innerHTML = renderError(`Connection failed: ${err.message}`);
      }
    });
  }

  // Router
  function handleRoute() {
    const rawHash = window.location.hash.replace(/^#/, "") || "dashboard";
    const parts = rawHash.split("/").filter(Boolean);

    if (parts[0] === "dashboard") {
      renderDashboard();
    } else if (parts[0] === "campaigns" && parts.length === 1) {
      renderCampaignsPage();
    } else if (parts[0] === "campaigns" && parts[1] === "new") {
      renderCampaignForm(null);
    } else if (parts[0] === "campaigns" && parts.length === 3 && parts[2] === "edit") {
      renderCampaignForm(decodeURIComponent(parts[1]));
    } else if (parts[0] === "campaigns" && parts.length === 2) {
      renderCampaignDetail(decodeURIComponent(parts[1]));
    } else if (parts[0] === "preview" && parts.length === 2) {
      renderPublicPreview(decodeURIComponent(parts[1]));
    } else if (parts[0] === "settings") {
      renderSettings();
    } else {
      renderDashboard();
    }
  }

  setupMobileSidebar();
  refreshApiHealthIndicator();
  window.addEventListener("hashchange", handleRoute);
  handleRoute();
})();
