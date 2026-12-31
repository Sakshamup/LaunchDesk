/**
 * LaunchDesk Premium SaaS Dashboard Router & Views (Vanilla JS).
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
  const breadcrumbCurrentEl = document.getElementById("breadcrumb-current");
  const globalSearchInput = document.getElementById("global-search");

  const state = {
    campaigns: [],
    filterStatus: "all",
    searchQuery: "",
  };

  function setHeader(title, breadcrumbLabel, activeRoute) {
    titleEl.textContent = title;
    if (breadcrumbCurrentEl) {
      breadcrumbCurrentEl.textContent = breadcrumbLabel;
    }
    document.querySelectorAll(".nav-link").forEach((link) => {
      link.classList.toggle("active", link.dataset.route === activeRoute);
    });
  }

  function animateView() {
    contentEl.classList.remove("view-enter");
    void contentEl.offsetWidth;
    contentEl.classList.add("view-enter");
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

  function setupGlobalSearch() {
    if (!globalSearchInput) return;
    globalSearchInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        state.searchQuery = globalSearchInput.value;
        if (window.location.hash !== "#campaigns") {
          window.location.hash = "#campaigns";
        } else {
          drawCampaignsList();
        }
      }
    });
  }

  async function refreshApiHealthIndicator() {
    const dot = document.getElementById("api-status-dot");
    const label = document.getElementById("api-status-label");
    try {
      const health = await API.health();
      dot.className = "status-dot status-dot-ok";
      label.textContent = `LaunchDesk Online (${health.database})`;
    } catch {
      dot.className = "status-dot status-dot-error";
      label.textContent = "LaunchDesk Offline";
    }
  }

  // 1. Dashboard Overview
  async function renderDashboard() {
    setHeader("Dashboard", "Overview", "dashboard");
    contentEl.innerHTML = renderLoading("Loading campaign metrics...");

    try {
      const data = await API.listCampaigns({ limit: 200 });
      const items = data.items || [];
      state.campaigns = items;

      const total = items.length;
      const published = items.filter((c) => c.status === "published").length;
      const draft = items.filter((c) => c.status === "draft").length;
      const archived = items.filter((c) => c.status === "archived").length;
      const recent = items.slice(0, 6);

      contentEl.innerHTML = `
        <section class="welcome-banner" aria-label="Welcome">
          <div>
            <h2 class="welcome-title">Good morning, welcome to LaunchDesk.</h2>
            <p class="welcome-subtitle">Your marketing campaigns, organized and ready to launch.</p>
          </div>
          <a href="#campaigns/new" class="btn btn-primary">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            <span>Create Campaign</span>
          </a>
        </section>

        <section class="stats-grid" aria-label="Campaign Metrics">
          <div class="stat-card">
            <div class="stat-top">
              <span class="stat-label">Total Campaigns</span>
              <span class="stat-icon stat-icon-indigo" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M3 11l18-5v12L3 14v-3z"></path>
                  <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"></path>
                </svg>
              </span>
            </div>
            <div class="stat-value">${total}</div>
            <div class="stat-hint">Saved in workspace database</div>
          </div>

          <div class="stat-card">
            <div class="stat-top">
              <span class="stat-label">Published</span>
              <span class="stat-icon stat-icon-teal" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="2" y1="12" x2="22" y2="12"></line>
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
                </svg>
              </span>
            </div>
            <div class="stat-value">${published}</div>
            <div class="stat-hint">Live on public campaign URLs</div>
          </div>

          <div class="stat-card">
            <div class="stat-top">
              <span class="stat-label">Drafts</span>
              <span class="stat-icon stat-icon-amber" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9"></path>
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                </svg>
              </span>
            </div>
            <div class="stat-value">${draft}</div>
            <div class="stat-hint">Ready for review &amp; editing</div>
          </div>

          <div class="stat-card">
            <div class="stat-top">
              <span class="stat-label">Archived</span>
              <span class="stat-icon stat-icon-slate" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="21 8 21 21 3 21 3 8"></polyline>
                  <rect x="1" y="3" width="22" height="5"></rect>
                  <line x1="10" y1="12" x2="14" y2="12"></line>
                </svg>
              </span>
            </div>
            <div class="stat-value">${archived}</div>
            <div class="stat-hint">Paused or completed offers</div>
          </div>
        </section>

        <section class="quick-actions-grid" aria-label="Quick Actions">
          <a href="#campaigns/new" class="quick-action-card">
            <span class="stat-icon stat-icon-indigo" aria-hidden="true">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
            </span>
            <div class="quick-action-text">
              <strong>Create a Campaign</strong>
              <span>Draft &amp; preview a new offer</span>
            </div>
          </a>

          <a href="#campaigns" class="quick-action-card">
            <span class="stat-icon stat-icon-slate" aria-hidden="true">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="8" y1="6" x2="21" y2="6"></line>
                <line x1="8" y1="12" x2="21" y2="12"></line>
                <line x1="8" y1="18" x2="21" y2="18"></line>
                <line x1="3" y1="6" x2="3.01" y2="6"></line>
                <line x1="3" y1="12" x2="3.01" y2="12"></line>
                <line x1="3" y1="18" x2="3.01" y2="18"></line>
              </svg>
            </span>
            <div class="quick-action-text">
              <strong>View All Campaigns</strong>
              <span>Search, filter, and organize</span>
            </div>
          </a>

          <button type="button" id="quick-published-btn" class="quick-action-card" style="text-align: left;">
            <span class="stat-icon stat-icon-teal" aria-hidden="true">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
            </span>
            <div class="quick-action-text">
              <strong>Manage Published</strong>
              <span>${published} active public campaign${published === 1 ? "" : "s"}</span>
            </div>
          </button>
        </section>

        <section class="card">
          <div class="section-header">
            <h2 class="section-title">Recently Created Campaigns</h2>
            <a href="#campaigns" class="btn btn-secondary btn-sm">View All</a>
          </div>
          ${
            recent.length === 0
              ? `<div class="empty-state">
                  <div class="empty-state-icon" aria-hidden="true">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M3 11l18-5v12L3 14v-3z"></path>
                      <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"></path>
                    </svg>
                  </div>
                  <h3>No campaigns yet</h3>
                  <p>Create your first campaign here or generate one directly from Claude via MCP.</p>
                  <a href="#campaigns/new" class="btn btn-primary">Create Campaign</a>
                </div>`
              : `<div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Campaign</th>
                        <th>Business</th>
                        <th>Type</th>
                        <th>Status</th>
                        <th>Created</th>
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
                          <td>${formatDate(c.created_at)}</td>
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

      const pubQuickBtn = document.getElementById("quick-published-btn");
      if (pubQuickBtn) {
        pubQuickBtn.addEventListener("click", () => {
          state.filterStatus = "published";
          window.location.hash = "#campaigns";
        });
      }
      animateView();
    } catch (err) {
      contentEl.innerHTML = renderError(`Failed to load dashboard: ${err.message}`);
    }
  }

  // 2. Campaign Management Page
  async function renderCampaignsPage() {
    setHeader("Campaigns", "Campaigns", "campaigns");
    contentEl.innerHTML = renderLoading("Loading campaigns...");

    try {
      const data = await API.listCampaigns({ limit: 200 });
      state.campaigns = data.items || [];
      drawCampaignsList();
      animateView();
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

    const counts = {
      all: state.campaigns.length,
      published: state.campaigns.filter((c) => c.status === "published").length,
      draft: state.campaigns.filter((c) => c.status === "draft").length,
      archived: state.campaigns.filter((c) => c.status === "archived").length,
    };

    const statuses = ["all", "published", "draft", "archived"];

    contentEl.innerHTML = `
      <div class="page-intro">
        <div>
          <h2 class="page-intro-title">All Campaigns</h2>
          <p class="page-intro-subtitle">Filter, edit, publish, and manage your marketing promotions.</p>
        </div>
        <a href="#campaigns/new" class="btn btn-primary btn-sm">+ New Campaign</a>
      </div>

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
              ${st.charAt(0).toUpperCase() + st.slice(1)} (${counts[st]})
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
              <div class="empty-state-icon" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
              </div>
              <h3>No campaigns found</h3>
              <p>${
                state.campaigns.length === 0
                  ? "Your workspace is empty. Create your first marketing campaign to get started."
                  : "No campaigns match your current filter or search query."
              }</p>
              <a href="#campaigns/new" class="btn btn-primary">Create Campaign</a>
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
                    <p class="campaign-card-excerpt">${escapeHtml(c.description)}</p>
                    <div class="campaign-meta">
                      <span class="badge badge-category">${escapeHtml(c.campaign_type)}</span>
                      <span>Created ${formatDate(c.created_at)}</span>
                    </div>
                  </div>
                  <div class="campaign-card-actions">
                    <div class="campaign-card-actions-left">
                      <a href="#campaigns/${encodeURIComponent(c.id)}" class="btn btn-secondary btn-sm">View</a>
                      <a href="#campaigns/${encodeURIComponent(c.id)}/edit" class="btn btn-primary btn-sm">Edit</a>
                    </div>
                    <button
                      type="button"
                      class="btn btn-ghost-danger btn-sm card-delete-btn"
                      data-id="${escapeHtml(c.id)}"
                      data-title="${escapeHtml(c.title)}"
                    >
                      Delete
                    </button>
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

    document.querySelectorAll(".card-delete-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const cid = btn.dataset.id;
        const ctitle = btn.dataset.title;
        const confirmed = await confirmDelete(ctitle);
        if (!confirmed) return;

        btn.disabled = true;
        try {
          await API.deleteCampaign(cid);
          state.campaigns = state.campaigns.filter((item) => item.id !== cid);
          showToast("Campaign deleted.", "success");
          drawCampaignsList();
        } catch (err) {
          showToast(err.message, "error");
          btn.disabled = false;
        }
      });
    });
  }

  // 3 & 4. Campaign Creation and Editing Workspace with Live Preview
  async function renderCampaignForm(campaignId = null) {
    const isEdit = Boolean(campaignId);
    setHeader(
      isEdit ? "Edit Campaign" : "New Campaign",
      isEdit ? "Edit Campaign" : "New Campaign",
      isEdit ? "campaigns" : "new"
    );

    let existing = null;
    if (isEdit) {
      contentEl.innerHTML = renderLoading("Loading campaign editor...");
      try {
        existing = await API.getCampaign(campaignId);
      } catch (err) {
        contentEl.innerHTML = renderError(`Failed to load campaign: ${err.message}`);
        return;
      }
    }

    contentEl.innerHTML = `
      <div class="editor-layout">
        <div class="card">
          <div id="form-error-slot"></div>
          <form id="campaign-form" novalidate>
            <div class="form-section">
              <h2 class="form-section-title">Campaign Information</h2>
              <div class="form-grid">
                <div class="form-group full-width">
                  <label class="form-label" for="title">Campaign Title *</label>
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
              </div>
            </div>

            <div class="form-section">
              <h2 class="form-section-title">Promotional Content</h2>
              <div class="form-grid">
                <div class="form-group full-width">
                  <label class="form-label" for="description">Campaign Description *</label>
                  <textarea class="form-control" id="description" name="description" required maxlength="5000"
                    placeholder="Describe the story, audience benefit, and why this promotion matters...">${escapeHtml(existing ? existing.description : "")}</textarea>
                </div>

                <div class="form-group full-width">
                  <label class="form-label" for="offer_details">Offer Details *</label>
                  <textarea class="form-control" id="offer_details" name="offer_details" required maxlength="1000" style="min-height: 76px;"
                    placeholder="e.g., 20% off your first bag with code SPRING20">${escapeHtml(existing ? existing.offer_details : "")}</textarea>
                </div>

                <div class="form-group full-width">
                  <label class="form-label" for="call_to_action">Call-to-Action Text *</label>
                  <input class="form-control" id="call_to_action" name="call_to_action" required maxlength="120"
                    value="${escapeHtml(existing ? existing.call_to_action : "")}"
                    placeholder="e.g., Claim 20% Off" />
                </div>
              </div>
            </div>

            <div class="form-section">
              <h2 class="form-section-title">Schedule &amp; Public Link</h2>
              <div class="form-grid">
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
                  <span class="form-hint">Public landing page path: <code>/c/your-slug</code></span>
                </div>
              </div>
            </div>

            <div class="form-actions">
              <a href="${isEdit ? `#campaigns/${encodeURIComponent(campaignId)}` : "#campaigns"}" class="btn btn-secondary">
                Cancel
              </a>
              <button type="submit" id="save-campaign-btn" class="btn btn-primary">
                ${isEdit ? "Save Changes" : "Save Draft"}
              </button>
            </div>
          </form>
        </div>

        <aside class="live-preview-sticky" aria-label="Live Campaign Preview">
          <div class="preview-panel-label">
            <span>Live Public Preview</span>
            <span class="badge badge-category">Real-time</span>
          </div>
          <article class="card public-hero-card" style="padding: 26px;">
            <div class="public-hero-badges">
              <span class="badge badge-category" id="prev-type">seasonal_promo</span>
              ${statusBadge(existing ? existing.status : "draft")}
            </div>
            <h3 class="public-hero-title" id="prev-title" style="font-size: 1.45rem;">Your Campaign Title</h3>
            <p class="public-hero-business" id="prev-business" style="margin-bottom: 14px;">Presented by Your Business</p>
            <p class="detail-text" id="prev-description" style="font-size: 0.9rem;">Your promotional description will appear here as you type.</p>
            <div class="offer-banner" style="padding: 14px 16px; margin: 16px 0;">
              <strong>Special Offer</strong>
              <p id="prev-offer" style="font-size: 0.96rem;">Your offer details appear here</p>
            </div>
            <div class="public-cta-row" style="margin-top: 18px; padding-top: 14px;">
              <span class="form-hint" id="prev-dates">Limited-time promotion</span>
              <span class="btn btn-primary btn-sm" id="prev-cta">Claim Offer</span>
            </div>
          </article>
        </aside>
      </div>
    `;

    const form = document.getElementById("campaign-form");
    const errorSlot = document.getElementById("form-error-slot");
    const submitBtn = document.getElementById("save-campaign-btn");

    function updateLivePreview() {
      document.getElementById("prev-title").textContent =
        form.title.value.trim() || "Your Campaign Title";
      document.getElementById("prev-business").textContent =
        `Presented by ${form.business_name.value.trim() || "Your Business"}`;
      document.getElementById("prev-type").textContent =
        form.campaign_type.value.trim() || "campaign_type";
      document.getElementById("prev-description").textContent =
        form.description.value.trim() || "Your promotional description will appear here as you type.";
      document.getElementById("prev-offer").textContent =
        form.offer_details.value.trim() || "Your offer details appear here";
      document.getElementById("prev-cta").textContent =
        form.call_to_action.value.trim() || "Claim Offer";

      const sd = form.start_date.value;
      const ed = form.end_date.value;
      document.getElementById("prev-dates").textContent =
        sd || ed
          ? `Valid: ${sd ? formatDate(sd) : "Now"} – ${ed ? formatDate(ed) : "Ongoing"}`
          : "Limited-time promotion";
    }

    form.addEventListener("input", updateLivePreview);
    updateLivePreview();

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
      submitBtn.textContent = isEdit ? "Saving..." : "Saving Draft...";

      try {
        const saved = isEdit
          ? await API.updateCampaign(campaignId, payload)
          : await API.createCampaign(payload);
        showToast(
          isEdit ? "Campaign updated successfully." : "Campaign draft saved.",
          "success"
        );
        window.location.hash = `#campaigns/${encodeURIComponent(saved.id)}`;
      } catch (err) {
        errorSlot.innerHTML = renderError(err.message);
        showToast(err.message, "error");
        submitBtn.disabled = false;
        submitBtn.textContent = isEdit ? "Save Changes" : "Save Draft";
      }
    });

    animateView();
  }

  // 5. Campaign Details Page
  async function renderCampaignDetail(campaignId) {
    setHeader("Campaign Details", "Campaign Details", "campaigns");
    contentEl.innerHTML = renderLoading("Loading campaign details...");

    try {
      const c = await API.getCampaign(campaignId);
      const isPublished = c.status === "published";
      const isArchived = c.status === "archived";
      const publicUrl = `${window.location.origin}/c/${encodeURIComponent(c.public_slug)}`;

      contentEl.innerHTML = `
        <div class="detail-header">
          <div>
            <div class="public-hero-badges" style="margin-bottom: 10px;">
              ${statusBadge(c.status)}
              <span class="badge badge-category">${escapeHtml(c.campaign_type)}</span>
            </div>
            <h2 style="margin: 0 0 4px; font-size: 1.55rem; letter-spacing: -0.02em;">${escapeHtml(c.title)}</h2>
            <p class="page-intro-subtitle">${escapeHtml(c.business_name)}</p>
          </div>

          <div class="detail-actions">
            <a href="#campaigns/${encodeURIComponent(c.id)}/edit" class="btn btn-secondary">Edit</a>
            ${
              isPublished
                ? `<a href="/c/${encodeURIComponent(c.public_slug)}" target="_blank" rel="noopener" class="btn btn-primary">Open Public Page &#8599;</a>`
                : `<a href="#preview/${encodeURIComponent(c.id)}" class="btn btn-secondary">Preview Page</a>`
            }
            ${
              isPublished
                ? `<button id="unpublish-btn" class="btn btn-secondary">Unpublish</button>`
                : isArchived
                ? `<button id="unpublish-btn" class="btn btn-secondary">Restore to Draft</button>`
                : `<button id="publish-btn" class="btn btn-success">Publish Campaign</button>`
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
            <h3 class="detail-section-label">Campaign Description</h3>
            <p class="detail-text">${escapeHtml(c.description)}</p>

            <h3 class="detail-section-label">Promotional Offer</h3>
            <div class="offer-banner" style="margin-top: 8px;">
              <strong>Special Offer</strong>
              <p>${escapeHtml(c.offer_details)}</p>
            </div>

            <h3 class="detail-section-label">Call-to-Action Button</h3>
            <p class="detail-text" style="margin-bottom: 0;">
              <span class="btn btn-primary btn-sm" style="pointer-events: none;">${escapeHtml(c.call_to_action)}</span>
            </p>
          </div>

          <div class="card">
            <h3 class="detail-section-label" style="margin-bottom: 14px;">Campaign Summary</h3>
            <div class="meta-list">
              <div class="meta-item">
                <span>Status</span>
                ${statusBadge(c.status)}
              </div>
              <div class="meta-item">
                <span>Duration</span>
                <span>${
                  c.start_date || c.end_date
                    ? `${formatDate(c.start_date)} &ndash; ${formatDate(c.end_date)}`
                    : "Ongoing"
                }</span>
              </div>
              <div class="meta-item">
                <span>Public Slug</span>
                <code>${escapeHtml(c.public_slug)}</code>
              </div>
              <div class="meta-item">
                <span>Public URL</span>
                ${
                  isPublished
                    ? `<button type="button" id="copy-url-btn" class="btn btn-secondary btn-sm">Copy Link</button>`
                    : `<span class="form-hint">Publish to activate</span>`
                }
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

      const copyUrlBtn = document.getElementById("copy-url-btn");
      if (copyUrlBtn) {
        copyUrlBtn.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(publicUrl);
            showToast("Public campaign URL copied!", "success");
          } catch {
            showToast(publicUrl, "default");
          }
        });
      }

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

      animateView();
    } catch (err) {
      contentEl.innerHTML = renderError(`Failed to load campaign: ${err.message}`);
    }
  }

  // 6. Internal Preview View (for drafts before publishing)
  async function renderPublicPreview(campaignId) {
    setHeader("Public Preview", "Preview", "campaigns");
    contentEl.innerHTML = renderLoading("Loading public preview...");

    try {
      const c = await API.getCampaign(campaignId);
      const isLive = c.status === "published";
      const publicData = isLive ? await API.getPublicCampaign(c.public_slug) : c;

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
            ? `<div class="alert-error" style="background: var(--warning-bg); color: var(--warning-text); border-color: #fde68a;">
                Draft Preview: Visitors cannot access <code>/c/${escapeHtml(c.public_slug)}</code> until you publish this campaign.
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
            <button type="button" class="btn btn-primary btn-lg">
              ${escapeHtml(publicData.call_to_action)}
            </button>
          </div>
        </article>
      `;
      animateView();
    } catch (err) {
      contentEl.innerHTML = renderError(`Failed to load preview: ${err.message}`);
    }
  }

  // 7. Sophisticated Settings Page (Login-Free, No Secrets Exposed)
  async function renderSettings() {
    setHeader("Settings", "Settings", "settings");
    contentEl.innerHTML = renderLoading("Checking system diagnostics...");

    let health = null;
    let healthErr = null;
    try {
      health = await API.health();
    } catch (err) {
      healthErr = err.message;
    }

    let mcpStatus = "Checking...";
    let mcpOk = false;
    try {
      const mcpResp = await fetch("/mcp/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "initialize",
          params: {
            protocolVersion: "2025-03-26",
            capabilities: {},
            clientInfo: { name: "LaunchDesk-Health", version: "0.1.0" },
          },
        }),
      });
      if (mcpResp.ok) {
        mcpOk = true;
        mcpStatus = "Streamable HTTP Reachable (Discovery Active)";
      } else {
        mcpStatus = `HTTP ${mcpResp.status}`;
      }
    } catch {
      mcpStatus = "Unreachable";
    }

    contentEl.innerHTML = `
      <div class="page-intro">
        <div>
          <h2 class="page-intro-title">Platform Settings &amp; System Status</h2>
          <p class="page-intro-subtitle">Live diagnostics for LaunchDesk backend, database persistence, and MCP connectivity.</p>
        </div>
        <button type="button" id="recheck-status-btn" class="btn btn-secondary btn-sm">Refresh Diagnostics</button>
      </div>

      <div class="detail-grid">
        <div class="card">
          <h3 class="detail-section-label" style="margin-bottom: 14px;">System Connectivity</h3>
          <div class="meta-list">
            <div class="meta-item">
              <span>Application Name</span>
              <strong>${escapeHtml(health ? health.app : "LaunchDesk")}</strong>
            </div>
            <div class="meta-item">
              <span>Application Status</span>
              ${
                health
                  ? `<span class="badge badge-published">Online</span>`
                  : `<span class="badge badge-archived">Offline</span>`
              }
            </div>
            <div class="meta-item">
              <span>Backend Connectivity</span>
              <span>${health ? "FastAPI Connected" : escapeHtml(healthErr || "Error")}</span>
            </div>
            <div class="meta-item">
              <span>Database Connectivity</span>
              <span>${health ? escapeHtml(health.database) : "Unavailable"}</span>
            </div>
            <div class="meta-item">
              <span>MCP Integration</span>
              <span class="badge ${mcpOk ? "badge-published" : "badge-draft"}">${escapeHtml(mcpStatus)}</span>
            </div>
          </div>
        </div>

        <div class="card">
          <h3 class="detail-section-label" style="margin-bottom: 14px;">Application Information</h3>
          <div class="meta-list">
            <div class="meta-item">
              <span>Environment</span>
              <code>${escapeHtml(health ? health.environment : "unknown")}</code>
            </div>
            <div class="meta-item">
              <span>Dashboard Access</span>
              <span>Public Workspace (No Login)</span>
            </div>
            <div class="meta-item">
              <span>AI Execution</span>
              <span>External via Claude + MCP</span>
            </div>
            <div class="meta-item">
              <span>MCP Endpoint</span>
              <code>/mcp/</code>
            </div>
            <div class="meta-item">
              <span>API Documentation</span>
              <a href="/docs" target="_blank" rel="noopener" style="color: var(--color-indigo); font-weight: 600;">Open Swagger UI &#8599;</a>
            </div>
          </div>
        </div>
      </div>
    `;

    const recheckBtn = document.getElementById("recheck-status-btn");
    if (recheckBtn) {
      recheckBtn.addEventListener("click", () => {
        refreshApiHealthIndicator();
        renderSettings();
      });
    }

    animateView();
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
  setupGlobalSearch();
  refreshApiHealthIndicator();
  window.addEventListener("hashchange", handleRoute);
  handleRoute();
})();
