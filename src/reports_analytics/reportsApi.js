// Small API layer for Reports & Analytics. It reuses crmAuth.authedRequest, so token refresh works as everywhere else.
// authedRequest puts "/central-users" in front of the path, so "/reports" lands on /api/central-users/reports/.
import { authedRequest, getSession, messageFrom } from "../components/loginpage/crmAuth";

const BASE = (import.meta.env?.VITE_API_URL || "http://localhost:8000/api").replace(/\/+$/, "");
const ROOT = "/reports";

export function toQuery(params = {}) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== "") q.set(k, v);
  });
  return q.toString();
}

async function getJson(path, params) {
  const query = toQuery(params);
  const r = await authedRequest(`${ROOT}${path}${query ? `?${query}` : ""}`);
  if (!r.ok) {
    if (r.status === 401) window.dispatchEvent(new Event("crm:unauthorized")); // same signal the dashboard shell listens for
    const err = new Error(messageFrom(r.data, r.status));
    err.status = r.status;
    throw err;
  }
  return r.data;
}

export const getMeta = () => getJson("/meta/");
export const getReport = (category, params) => getJson(`/${category}/`, params);
export const getEmployee = (id, params) => getJson(`/employees/${id}/`, params);

// Downloads need the raw file, not JSON, so this one uses fetch directly. A cheap authenticated call comes first:
// if the 15-minute access token has expired it is refreshed there, and the download then uses the new token.
export async function downloadReport(category, params, kind) {
  await getMeta();
  const session = getSession();
  if (!session) throw new Error("Your session has ended. Sign in again.");
  const res = await fetch(`${BASE}/central-users/reports/${category}/export/?${toQuery({ ...params, as: kind })}`, {
    headers: { Authorization: `Bearer ${session.access}` },
  });
  if (!res.ok) {
    let data = null;
    try {
      data = await res.json();
    } catch {
      /* not JSON */
    }
    throw new Error(messageFrom(data, res.status));
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${category}-${new Date().toISOString().slice(0, 10)}.${kind}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}