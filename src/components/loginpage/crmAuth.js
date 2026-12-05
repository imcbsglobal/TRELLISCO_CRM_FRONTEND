// Talks to the Django central_users API. Request bodies (they hold passwords) are never logged.
//
// The backend address comes from src/config/env.js (VITE_API_URL in .env).
import { CENTRAL_USERS_API } from "../../config/env";

const API = CENTRAL_USERS_API;
const STORE_KEY = "crm_session";

export const DEFAULT_PRODUCT = "trellisco_crm";

export const PRODUCTS = [
  { key: "trellisco_crm", label: "Trellisco CRM" },
  { key: "trellisco", label: "Trellisco" },
  { key: "claudius", label: "Claudius" },
  { key: "melone", label: "Melone" },
  { key: "tixelise", label: "Tixelise" },
  { key: "melone_stay", label: "Melone Stay" },
  { key: "trellisco_books", label: "Trellisco Books" },
];

export const PRODUCT_LABELS = Object.fromEntries(PRODUCTS.map((p) => [p.key, p.label]));

// ---- Session (sessionStorage: it ends when the tab is closed) --------------
export function getSession() {
  try {
    return JSON.parse(sessionStorage.getItem(STORE_KEY));
  } catch {
    return null;
  }
}

export function saveSession(session) {
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify(session));
  } catch {
    /* storage blocked: the user simply has to sign in again after a reload */
  }
}

export function clearSession() {
  try {
    sessionStorage.removeItem(STORE_KEY);
  } catch {
    /* ignore */
  }
}

// ---- Errors -----------------------------------------------------------------
// Turn a DRF error body into one readable sentence.
export function messageFrom(data, status) {
  if (data && typeof data === "object") {
    const parts = [];
    for (const [key, value] of Object.entries(data)) {
      // Central-style bodies carry booleans like success/project_enabled: not messages.
      if (typeof value === "boolean") continue;
      const list = Array.isArray(value) ? value : [value];
      for (const item of list) {
        const plain = key === "detail" || key === "message" || key === "non_field_errors";
        parts.push(plain ? String(item) : `${key}: ${item}`);
      }
    }
    if (parts.length) return parts.join(" ");
  }
  if (status === 429) return "Too many attempts. Wait a minute, then try again.";
  if (status === 503) return "The user service is unavailable. Try again in a moment.";
  return `Something went wrong (HTTP ${status}). Try again.`;
}

// ---- Requests ---------------------------------------------------------------
// Always resolves to { ok, status, data }. A network failure gives status 0.
// A FormData body (file uploads) is sent as is: the browser adds the multipart
// Content-Type and boundary itself, so it must not be set or JSON-encoded here.
async function call(path, { method = "GET", body, token } = {}) {
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const headers = { Accept: "application/json" };
  if (body !== undefined && !isForm) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(API + path, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      data: { detail: "Cannot reach the server. Check that the backend is running." },
    };
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    /* empty body, e.g. 204 */
  }
  return { ok: response.ok, status: response.status, data };
}

export function loginRequest({ client_id, username, password, product }) {
  return call("/crm/login/", { method: "POST", body: { client_id, username, password, product } });
}

export async function logoutRequest() {
  const session = getSession();
  if (session) {
    await call("/crm/logout/", {
      method: "POST",
      body: { refresh: session.refresh },
      token: session.access,
    });
  }
  clearSession(); // always clear locally, even if the server call failed
}

// Refresh tokens rotate (the old one is blacklisted), so when several requests
// hit an expired access token at once only ONE refresh may run. The others wait
// for it; otherwise they would send the already-blacklisted token, fail, and
// log the user out.
let refreshInFlight = null;
function refreshOnce(refreshToken) {
  if (!refreshInFlight) {
    refreshInFlight = call("/crm/refresh/", { method: "POST", body: { refresh: refreshToken } }).finally(
      () => {
        refreshInFlight = null;
      }
    );
  }
  return refreshInFlight;
}

// For every signed-in request after login. If the 15-minute access token has
// expired it refreshes the pair once and retries. If that fails the session is cleared.
//   const r = await authedRequest("/crm/me/");
export async function authedRequest(path, options = {}) {
  let session = getSession();
  if (!session) return { ok: false, status: 401, data: null };

  let result = await call(path, { ...options, token: session.access });
  if (result.status === 401 && session.refresh) {
    const latest = getSession();
    let retryWith = null;
    if (latest && latest.access !== session.access) {
      // Another request already renewed the pair while this one was in flight.
      retryWith = latest;
    } else {
      const renewed = await refreshOnce(session.refresh);
      if (renewed.ok) {
        retryWith = { ...session, access: renewed.data.access, refresh: renewed.data.refresh };
        saveSession(retryWith);
      }
    }
    if (retryWith) result = await call(path, { ...options, token: retryWith.access });
  }
  if (result.status === 401) clearSession(); // 403 is a permission denial, not a dead session
  return result;
}