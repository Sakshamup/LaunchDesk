/**
 * Reusable UI helpers: escaping, formatting, loading skeletons, toasts, and modals.
 */
(function (global) {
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
    escapeHtml,
    formatDate,
    statusBadge,
    renderLoading,
    renderError,
    showToast,
    confirmDelete,
  };
})(window);
