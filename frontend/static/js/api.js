/**
 * Reusable Fetch API client for the LaunchDesk FastAPI backend.
 */
(function (global) {
  const STORAGE_KEY = "launchdesk_api_base_url";
  const TOKEN_KEY = "launchdesk_api_auth_token";

  function getBaseUrl() {
    const saved = global.localStorage ? global.localStorage.getItem(STORAGE_KEY) : "";
    return (saved || "").replace(/\/+$/, "");
  }

  function setBaseUrl(url) {
    if (!global.localStorage) return;
    const cleaned = (url || "").trim().replace(/\/+$/, "");
    if (cleaned) {
      global.localStorage.setItem(STORAGE_KEY, cleaned);
    } else {
      global.localStorage.removeItem(STORAGE_KEY);
    }
  }

  function getAuthToken() {
    return global.localStorage ? global.localStorage.getItem(TOKEN_KEY) || "" : "";
  }

  function setAuthToken(token) {
    if (!global.localStorage) return;
    const cleaned = (token || "").trim();
    if (cleaned) {
      global.localStorage.setItem(TOKEN_KEY, cleaned);
    } else {
      global.localStorage.removeItem(TOKEN_KEY);
    }
  }

  async function request(path, options = {}) {
    const url = `${getBaseUrl()}${path}`;
    const token = getAuthToken();
    const headers = Object.assign(
      { "Content-Type": "application/json" },
      token ? { Authorization: `Bearer ${token}` } : {},
      options.headers || {}
    );

    const response = await fetch(url, {
      method: options.method || "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    if (response.status === 204) {
      return null;
    }

    let data = null;
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      data = await response.json();
    } else {
      const text = await response.text();
      data = text ? { detail: text } : null;
    }

    if (!response.ok) {
      let message = `Request failed (${response.status})`;
      if (data && data.detail) {
        if (Array.isArray(data.detail)) {
          message = data.detail
            .map((err) => {
              const loc = Array.isArray(err.loc) ? err.loc.slice(1).join(".") : "";
              return loc ? `${loc}: ${err.msg}` : err.msg;
            })
            .join("; ");
        } else {
          message = String(data.detail);
        }
      }
      const error = new Error(message);
      error.status = response.status;
      throw error;
    }

    return data;
  }

  global.LaunchDeskAPI = {
    getBaseUrl,
    setBaseUrl,
    getAuthToken,
    setAuthToken,
    health: () => request("/api/health"),
    listCampaigns: (params = {}) => {
      const qs = new URLSearchParams();
      if (params.status) qs.set("status", params.status);
      if (params.limit) qs.set("limit", String(params.limit));
      if (params.offset !== undefined) qs.set("offset", String(params.offset));
      const query = qs.toString();
      return request(`/api/campaigns${query ? `?${query}` : ""}`);
    },
    getCampaign: (id) => request(`/api/campaigns/${encodeURIComponent(id)}`),
    createCampaign: (payload) =>
      request("/api/campaigns", { method: "POST", body: payload }),
    updateCampaign: (id, payload) =>
      request(`/api/campaigns/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: payload,
      }),
    deleteCampaign: (id) =>
      request(`/api/campaigns/${encodeURIComponent(id)}`, { method: "DELETE" }),
    publishCampaign: (id) =>
      request(`/api/campaigns/${encodeURIComponent(id)}/publish`, { method: "POST" }),
    unpublishCampaign: (id) =>
      request(`/api/campaigns/${encodeURIComponent(id)}/unpublish`, { method: "POST" }),
    getPublicCampaign: (slug) =>
      request(`/api/public/campaigns/${encodeURIComponent(slug)}`),
  };
})(window);
