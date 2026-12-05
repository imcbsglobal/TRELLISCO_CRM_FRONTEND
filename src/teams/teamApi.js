import { authedRequest } from "../components/loginpage/crmAuth";

// Same pattern as orgApi.api(), pointed at the team_management urls
// (authedRequest adds the VITE_API_URL base and "/central-users" itself).
const API = "/team-management";

const flat = (v) => (Array.isArray(v) ? v.map(flat).join(" ")
  : v && typeof v === "object" ? Object.values(v).map(flat).join(" ") : String(v ?? ""));

export async function tapi(path, { method = "GET", body } = {}) {
  const res = await authedRequest(`${API}${path}`, { method, body });
  if (res.status === 401) window.dispatchEvent(new Event("crm:unauthorized"));
  if (!res.ok) {
    const message = flat(res.data).trim() || `Request failed (HTTP ${res.status}).`;
    throw Object.assign(new Error(message), { data: res.data, status: res.status });
  }
  return res.data;
}

const qs = (o) => {
  const q = new URLSearchParams();
  Object.entries(o || {}).forEach(([k, v]) => { if (v !== "" && v != null) q.set(k, v); });
  const s = q.toString();
  return s ? `?${s}` : "";
};
const post = (path, body) => tapi(path, { method: "POST", body });

export const teamService = {
  stats: () => tapi("/dashboard/stats/"),
  list: (p) => tapi(`/teams/${qs(p)}`),
  get: (id) => tapi(`/teams/${id}/`),
  create: (body) => post("/teams/", body),
  update: (id, body) => tapi(`/teams/${id}/`, { method: "PATCH", body }),
  setStatus: (id, action) => post(`/teams/${id}/${action}/`),
  leader: (id) => tapi(`/teams/${id}/leader/`),
  assignLeader: (id, employee) => post(`/teams/${id}/leader/`, { employee }),
  removeLeader: (id) => post(`/teams/${id}/leader/remove/`),
  members: (id) => tapi(`/teams/${id}/members/`),
  addMembers: (id, employees) => post(`/teams/${id}/members/`, { employees }),
  removeMembers: (id, employees) => post(`/teams/${id}/members/remove/`, { employees }),
  eligible: (p) => tapi(`/eligible/${qs(p)}`),
  hierarchy: () => tapi("/hierarchy/"),
  activity: (p) => tapi(`/activity/${qs(p)}`),
};

export default teamService;