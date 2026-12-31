/**
 * Reusable UI helpers: escaping, formatting, loading skeletons, toasts, and modals.
 */
(function (global) {
  const COVER_LIBRARY = [
    {
      id: "coffee-cafe",
      label: "Coffee & Cafes",
      url: "/static/images/coffee-cafe.webp",
      alt: "Two porcelain cups of artisan espresso with latte art on a warm wooden cafe table",
    },
    {
      id: "restaurant-food",
      label: "Restaurants & Food",
      url: "/static/images/restaurant-food.webp",
      alt: "Freshly prepared cafe brunch sandwich served in warm sunlight on a wooden table",
    },
    {
      id: "fashion-boutique",
      label: "Fashion & Boutiques",
      url: "/static/images/fashion-boutique.webp",
      alt: "Curated boutique storefront displaying tailored dresses and seasonal apparel",
    },
    {
      id: "beauty-salon",
      label: "Beauty & Salons",
      url: "/static/images/beauty-salon.webp",
      alt: "Warm cedar-paneled spa and beauty salon interior with tranquil water feature",
    },
    {
      id: "bakery-dessert",
      label: "Bakery & Desserts",
      url: "/static/images/bakery-dessert.webp",
      alt: "Golden flaky freshly baked croissant on a white porcelain plate",
    },
    {
      id: "fitness-wellness",
      label: "Fitness & Wellness",
      url: "/static/images/fitness-wellness.webp",
      alt: "Modern fitness and wellness studio overlooking a sunlit indoor lap pool",
    },
    {
      id: "retail-products",
      label: "Retail Products",
      url: "/static/images/retail-products.webp",
      alt: "Artisan ceramic vessel being shaped by hand on a studio pottery wheel",
    },
    {
      id: "events-seasonal",
      label: "Events & Seasonal",
      url: "/static/images/events-seasonal.webp",
      alt: "Hand-painted seasonal glass lanterns glowing at an artisan market",
    },
  ];

  function resolveCoverAsset(coverImage, campaignType) {
    if (coverImage) {
      const exact = COVER_LIBRARY.find((item) => item.id === coverImage);
      if (exact) return exact;
    }
    const cat = String(campaignType || "").toLowerCase();
    if (/coffee|cafe|espresso|latte|tea/.test(cat)) return COVER_LIBRARY[0];
    if (/bakery|pastry|dessert|cake|bread|gelato/.test(cat)) return COVER_LIBRARY[4];
    if (/food|restaurant|dining|brunch|bistro|kitchen/.test(cat)) return COVER_LIBRARY[1];
    if (/fashion|boutique|apparel|clothing|wear/.test(cat)) return COVER_LIBRARY[2];
    if (/beauty|salon|spa|skin|hair|cosmetic/.test(cat)) return COVER_LIBRARY[3];
    if (/fitness|wellness|yoga|gym|pilates|health/.test(cat)) return COVER_LIBRARY[5];
    if (/retail|product|shop|store|craft|ceramic/.test(cat)) return COVER_LIBRARY[6];
    return COVER_LIBRARY[7];
  }

  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDate(isoString) {
    if (!isoString) return "Not set";
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return escapeHtml(isoString);
    return date.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  function statusBadge(status) {
    const clean = escapeHtml(status || "draft").toLowerCase();
    return `<span class="badge badge-${clean}">${clean}</span>`;
  }

  function renderLoading(message = "Loading...") {
    return `
      <div class="card loading-card" aria-busy="true" aria-label="${escapeHtml(message)}">
        <div class="skeleton skeleton-badge" style="margin: 0 auto 16px;"></div>
        <div class="skeleton skeleton-title" style="margin: 0 auto 12px;"></div>
        <div class="skeleton skeleton-line" style="margin: 0 auto 8px; width: 70%;"></div>
        <div class="skeleton skeleton-line" style="margin: 0 auto; width: 45%;"></div>
      </div>
    `;
  }

  function renderError(message) {
    return `<div class="alert-error" role="alert">${escapeHtml(message)}</div>`;
  }

  function showToast(message, type = "default") {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast ${type !== "default" ? `toast-${type}` : ""}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  function confirmDelete(campaignTitle) {
    return new Promise((resolve) => {
      const modal = document.getElementById("confirm-modal");
      const messageEl = document.getElementById("confirm-modal-message");
      const okBtn = document.getElementById("confirm-ok-btn");
      const cancelBtn = document.getElementById("confirm-cancel-btn");
      const closeBtn = document.getElementById("confirm-modal-close");

      if (!modal || !okBtn || !cancelBtn || !closeBtn) {
        resolve(false);
        return;
      }

      messageEl.textContent = `Are you sure you want to delete "${campaignTitle}"? This action cannot be undone.`;
      modal.hidden = false;

      function cleanup(result) {
        modal.hidden = true;
        okBtn.removeEventListener("click", onConfirm);
        cancelBtn.removeEventListener("click", onCancel);
        closeBtn.removeEventListener("click", onCancel);
        resolve(result);
      }

      function onConfirm() {
        cleanup(true);
      }

      function onCancel() {
        cleanup(false);
      }

      okBtn.addEventListener("click", onConfirm);
      cancelBtn.addEventListener("click", onCancel);
      closeBtn.addEventListener("click", onCancel);
    });
  }

  global.LaunchDeskUI = {
    COVER_LIBRARY,
    resolveCoverAsset,
    escapeHtml,
    formatDate,
    statusBadge,
    renderLoading,
    renderError,
    showToast,
    confirmDelete,
  };
})(window);
