/**
 * LaunchDesk Premium SaaS Dashboard Router & Views (Vanilla JS).
 */
(function () {
  const {
    COVER_LIBRARY,
    resolveCoverAsset,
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
  const topbarCreateBtn = document.getElementById("topbar-create-btn");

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
    if (topbarCreateBtn) {
      topbarCreateBtn.style.display = activeRoute === "new" ? "none" : "inline-flex";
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

  async function refreshApiHealthIndicator() {
    const dot = document.getElementById("api-status-dot");
    const label = document.getElementById("api-status-label");
    try {
      const health = await API.health();
      dot.className = "status-dot status-dot-ok";
      label.textContent = `Studio Online (${health.database})`;
    } catch {
      dot.className = "status-dot status-dot-error";
      label.textContent = "Studio Offline";
    }
  }

  // 1. Editorial Studio Dashboard
  async function renderDashboard() {
    setHeader("Dashboard", "Overview", "dashboard");
    contentEl.innerHTML = renderLoading("Loading studio overview...");

    try {
      const data = await API.listCampaigns({ limit: 200 });
      const items = data.items || [];
      state.campaigns = items;

      const total = items.length;
      const published = items.filter((c) => c.status === "published").length;
      const draft = items.filter((c) => c.status === "draft").length;
      const archived = items.filter((c) => c.status === "archived").length;

      const featured = items.find((c) => c.status === "published") || items[0] || null;
      const featuredCover = featured
        ? resolveCoverAsset(featured.cover_image, featured.campaign_type)
        : COVER_LIBRARY[0];

      const recentGallery = items.slice(0, 4);
      const activityItems = [...items]
        .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
        .slice(0, 6);

      contentEl.innerHTML = `
        <!-- A. Editorial Welcome Area -->
        <section class="editorial-welcome" aria-label="Editorial Welcome">
          <div>
            <span class="eyebrow">Campaign Studio</span>
            <h2 class="editorial-headline">Good campaigns deserve to be seen.</h2>
            <p class="editorial-subhead">Your ideas, offers and promotions &mdash; all ready to make an impact.</p>
            <a href="#campaigns/new" class="btn btn-primary">Create Campaign</a>
          </div>
          <div class="editorial-welcome-aside">
            <span class="editorial-aside-label">Studio Shortcuts</span>
            <div class="editorial-aside-links">
              <a href="#campaigns" class="editorial-text-link">
                <span>Browse All Campaigns</span>
                <span>&rarr;</span>
              </a>
              <a href="#settings" class="editorial-text-link">
                <span>System &amp; MCP Diagnostics</span>
                <span>&rarr;</span>
              </a>
            </div>
          </div>
        </section>

        <!-- B. Featured Campaign -->
        <section class="featured-spread" aria-label="Featured Campaign">
          <div class="featured-photo-col">
            <img src="${escapeHtml(featuredCover.url)}" alt="${escapeHtml(featuredCover.alt)}" />
          </div>
          <div class="featured-body-col">
            ${
              featured
                ? `<div>
                    <div class="public-hero-badges" style="margin-bottom: 12px;">
                      <span class="badge badge-category">Featured Campaign</span>
                      ${statusBadge(featured.status)}
                    </div>
                    <h2 class="featured-title">${escapeHtml(featured.title)}</h2>
                    <p class="featured-business">${escapeHtml(featured.business_name)}</p>
                    <p class="featured-desc">${escapeHtml(featured.description)}</p>
                  </div>
                  <div class="table-actions">
                    <a href="#campaigns/${encodeURIComponent(featured.id)}" class="btn btn-primary btn-sm">Open Campaign</a>
                    ${
                      featured.status === "published"
                        ? `<a href="/c/${encodeURIComponent(featured.public_slug)}" target="_blank" rel="noopener" class="btn btn-secondary btn-sm">Public Page &#8599;</a>`
                        : ""
                    }
                  </div>`
                : `<div>
                    <div class="public-hero-badges" style="margin-bottom: 12px;">
                      <span class="badge badge-category">Studio Showcase</span>
                    </div>
                    <h2 class="featured-title">Ready for your first launch.</h2>
                    <p class="featured-business">LaunchDesk Editorial Workspace</p>
                    <p class="featured-desc">Draft a promotional offer here or ask Claude to create one directly through MCP. Your published campaigns appear here and on shareable landing pages.</p>
                  </div>
                  <div>
                    <a href="#campaigns/new" class="btn btn-primary btn-sm">Create First Campaign</a>
                  </div>`
            }
          </div>
        </section>

        <!-- C. Campaign Overview (Horizontal Strip) -->
        <section class="metrics-strip" aria-label="Campaign Overview">
          <div class="metric-cell">
            <span class="metric-label">Total Campaigns</span>
            <span class="metric-value">${total}</span>
            <span class="metric-caption">Saved in database</span>
          </div>
          <div class="metric-cell">
            <span class="metric-label">Published</span>
            <span class="metric-value">${published}</span>
            <span class="metric-caption">Live public pages</span>
          </div>
          <div class="metric-cell">
            <span class="metric-label">Draft</span>
            <span class="metric-value">${draft}</span>
            <span class="metric-caption">In editorial review</span>
          </div>
          <div class="metric-cell">
            <span class="metric-label">Archived</span>
            <span class="metric-value">${archived}</span>
            <span class="metric-caption">Completed offers</span>
          </div>
        </section>

        <!-- D. Recent Campaigns (Variable-Size Editorial Gallery) -->
        <section aria-label="Recent Campaigns">
          <div class="section-header">
            <h2 class="section-title">Recent Campaigns</h2>
            <a href="#campaigns" class="btn btn-secondary btn-sm">View All</a>
          </div>
          ${
            recentGallery.length === 0
              ? `<div class="card empty-state">
                  <h3>No campaigns yet</h3>
                  <p>Create your first campaign here or generate one directly from Claude via MCP.</p>
                  <a href="#campaigns/new" class="btn btn-primary">Create Campaign</a>
                </div>`
              : `<div class="editorial-gallery">
                  ${recentGallery
                    .map((c, idx) => {
                      const cover = resolveCoverAsset(c.cover_image, c.campaign_type);
                      const isLead = idx === 0 && recentGallery.length >= 2;
                      return `
                    <article class="gallery-card ${isLead ? "gallery-card-lead" : ""}">
                      <div class="gallery-card-media">
                        <img src="${escapeHtml(cover.url)}" alt="${escapeHtml(cover.alt)}" loading="lazy" />
                      </div>
                      <div class="gallery-card-body">
                        <div class="campaign-card-top">
                          <div>
                            <h3 class="gallery-card-title">${escapeHtml(c.title)}</h3>
                            <p class="gallery-card-business">${escapeHtml(c.business_name)}</p>
                          </div>
                          ${statusBadge(c.status)}
                        </div>
                        <span class="form-hint">Updated ${formatDate(c.updated_at)}</span>
                      </div>
                      <div class="gallery-card-footer">
                        <a href="#campaigns/${encodeURIComponent(c.id)}" class="btn btn-secondary btn-sm">View</a>
                        <a href="#campaigns/${encodeURIComponent(c.id)}/edit" class="btn btn-primary btn-sm">Edit</a>
                      </div>
                    </article>
                  `;
                    })
                    .join("")}
                </div>`
          }
        </section>

        <!-- E. Activity Section (Real Database Updates) -->
        <section class="card" aria-label="Recent Activity">
          <div class="section-header" style="margin-bottom: 8px;">
            <h2 class="section-title">Recent Activity</h2>
            <span class="form-hint">Latest database updates</span>
          </div>
          ${
            activityItems.length === 0
              ? `<p class="form-hint" style="margin: 12px 0 0;">No campaign activity recorded yet.</p>`
              : `<div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Campaign</th>
                        <th>Business</th>
                        <th>Status</th>
                        <th>Last Updated</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${activityItems
                        .map(
                          (c) => `
                        <tr>
                          <td><strong>${escapeHtml(c.title)}</strong></td>
                          <td>${escapeHtml(c.business_name)}</td>
                          <td>${statusBadge(c.status)}</td>
                          <td>${formatDate(c.updated_at)}</td>
                          <td>
                            <a href="#campaigns/${encodeURIComponent(c.id)}" class="btn btn-secondary btn-sm">Open</a>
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
                .map((c, idx) => {
                  const cover = resolveCoverAsset(c.cover_image, c.campaign_type);
                  const isLead = idx === 0 && filtered.length >= 2;
                  return `
                <article class="card campaign-card ${isLead ? "campaign-card-featured" : ""}">
                  <div>
                    <div class="campaign-card-cover-wrap">
                      <img class="campaign-card-cover" src="${escapeHtml(cover.url)}" alt="${escapeHtml(cover.alt)}" loading="lazy" />
                    </div>
                    <div class="campaign-card-inner">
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
                        <span>Updated ${formatDate(c.updated_at)}</span>
                      </div>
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
              `;
                })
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

    let covers = COVER_LIBRARY;
    try {
      const coverRes = await API.listCovers();
      if (coverRes && Array.isArray(coverRes.items) && coverRes.items.length > 0) {
        covers = coverRes.items;
      }
    } catch {
      covers = COVER_LIBRARY;
    }

    let selectedCoverId = existing && existing.cover_image ? existing.cover_image : "";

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

            <div class="form-section">
              <h2 class="form-section-title">Cover Photography (Optional)</h2>
              <input type="hidden" id="cover_image" name="cover_image" value="${escapeHtml(selectedCoverId)}" />
              <div class="cover-gallery-grid" id="cover-gallery-grid" role="radiogroup" aria-label="Choose a campaign cover image">
                <button type="button" class="cover-option ${selectedCoverId === "" ? "selected" : ""}" data-cover-id="">
                  <div class="cover-option-auto-box">Auto Match</div>
                  <span class="cover-option-label">Category Fallback</span>
                </button>
                ${covers
                  .map(
                    (asset) => `
                  <button type="button" class="cover-option ${selectedCoverId === asset.id ? "selected" : ""}" data-cover-id="${escapeHtml(asset.id)}">
                    <img class="cover-thumb" src="${escapeHtml(asset.url)}" alt="${escapeHtml(asset.alt)}" loading="lazy" />
                    <span class="cover-option-label">${escapeHtml(asset.label)}</span>
                  </button>
                `
                  )
                  .join("")}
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
            <div class="public-cover-frame" style="margin-bottom: 16px;">
              <img id="prev-cover-img" src="/static/images/events-seasonal.webp" alt="Campaign cover preview" />
            </div>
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
      const cover = resolveCoverAsset(
        document.getElementById("cover_image").value || null,
        form.campaign_type.value.trim()
      );
      const prevImg = document.getElementById("prev-cover-img");
      if (prevImg) {
        prevImg.src = cover.url;
        prevImg.alt = cover.alt;
      }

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

    document.querySelectorAll(".cover-option").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedCoverId = btn.dataset.coverId || "";
        document.getElementById("cover_image").value = selectedCoverId;
        document.querySelectorAll(".cover-option").forEach((b) => {
          b.classList.toggle("selected", b === btn);
        });
        updateLivePreview();
      });
    });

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
        cover_image: document.getElementById("cover_image").value || null,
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
      const cover = resolveCoverAsset(c.cover_image, c.campaign_type);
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

        <div class="detail-hero-cover">
          <img src="${escapeHtml(cover.url)}" alt="${escapeHtml(cover.alt)}" />
        </div>

        <div class="detail-grid">
          <div class="card">
            <h3 class="detail-section-label">Campaign Briefing &amp; Description</h3>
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
      const cover = resolveCoverAsset(publicData.cover_image, publicData.campaign_type);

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
          <div class="public-cover-frame">
            <img src="${escapeHtml(cover.url)}" alt="${escapeHtml(cover.alt)}" />
          </div>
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
  refreshApiHealthIndicator();
  window.addEventListener("hashchange", handleRoute);
  handleRoute();
})();
