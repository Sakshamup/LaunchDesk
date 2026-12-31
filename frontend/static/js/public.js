/**
 * Standalone public campaign page controller (/c/{slug}).
 */
(function () {
  const root = document.getElementById("public-campaign-root");
  const { escapeHtml, formatDate, renderLoading, renderError } = window.LaunchDeskUI;

  async function init() {
    const parts = window.location.pathname.split("/").filter(Boolean);
    const slug = parts[parts.length - 1];

    if (!slug) {
      root.innerHTML = renderError("Invalid campaign URL.");
      return;
    }

    root.innerHTML = renderLoading("Loading public campaign...");

    try {
      const c = await window.LaunchDeskAPI.getPublicCampaign(slug);
      document.title = `${c.title} — ${c.business_name}`;

      root.innerHTML = `
        <article class="card public-hero-card">
          <div class="public-hero-badges">
            <span class="badge badge-category">${escapeHtml(c.campaign_type)}</span>
            <span class="badge badge-published">Published</span>
          </div>
          <h1 class="public-hero-title">${escapeHtml(c.title)}</h1>
          <p class="public-hero-business">Presented by ${escapeHtml(c.business_name)}</p>

          <p class="detail-text">${escapeHtml(c.description)}</p>

          <div class="offer-banner">
            <strong>Special Offer</strong>
            <p>${escapeHtml(c.offer_details)}</p>
          </div>

          <div class="public-cta-row">
            <div class="form-hint">
              ${
                c.start_date || c.end_date
                  ? `Valid: ${formatDate(c.start_date)} &ndash; ${formatDate(c.end_date)}`
                  : "Limited-time promotion"
              }
            </div>
            <button type="button" class="btn btn-primary" id="public-cta-btn">
              ${escapeHtml(c.call_to_action)}
            </button>
          </div>
        </article>
      `;

      const ctaBtn = document.getElementById("public-cta-btn");
      if (ctaBtn) {
        ctaBtn.addEventListener("click", () => {
          ctaBtn.textContent = "Offer Claimed!";
          ctaBtn.disabled = true;
        });
      }
    } catch (err) {
      root.innerHTML = `
        <div class="card empty-state">
          <h2>Campaign Not Available</h2>
          <p>${escapeHtml(err.message || "This campaign is not published or does not exist.")}</p>
          <a href="/" class="btn btn-primary">Return to LaunchDesk</a>
        </div>
      `;
    }
  }

  init();
})();
