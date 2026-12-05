// Project Management: constants, API client and data hooks.
// The API client uses the app's own auth layer (crmAuth.authedRequest): JWT header, token refresh, same API base.
import { useEffect, useState } from "react";
import { authedRequest, messageFrom } from "../loginpage/crmAuth";

// ---------------------------------------------------------------- constants.js
export const STATUS = {
  PLANNING: { label: "Planning", tone: "blue" },
  ACTIVE: { label: "Active", tone: "green" },
  ON_HOLD: { label: "On Hold", tone: "amber" },
  COMPLETED: { label: "Completed", tone: "teal" },
  CANCELLED: { label: "Cancelled", tone: "gray" },
};
export const PRIORITY = {
  LOW: { label: "Low", tone: "gray" },
  MEDIUM: { label: "Medium", tone: "blue" },
  HIGH: { label: "High", tone: "amber" },
  CRITICAL: { label: "Critical", tone: "red" },
};
export const MS_STATUS = {
  NOT_STARTED: { label: "Not Started", tone: "gray" },
  IN_PROGRESS: { label: "In Progress", tone: "blue" },
  COMPLETED: { label: "Completed", tone: "green" },
  DELAYED: { label: "Delayed", tone: "red" },
  ON_HOLD: { label: "On Hold", tone: "amber" },
};
export const ACTION_LABEL = {
  project_created: "Project created", project_updated: "Project updated",
  manager_assigned: "Manager assigned", manager_changed: "Manager changed",
  team_assigned: "Team assigned", team_removed: "Team removed",
  member_assigned: "Member assigned", member_updated: "Member updated", member_removed: "Member removed",
  milestone_created: "Milestone created", milestone_updated: "Milestone updated",
  milestone_completed: "Milestone completed", status_changed: "Status changed",
  progress_updated: "Progress updated", project_archived: "Project archived", project_restored: "Project restored",
};
export const BASE_PATH = "/dashboard/project-management";
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" }) : "-");
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString(undefined, { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "-");
export const errText = (e) => {
  const d = e?.response?.data;
  if (!d) return e?.message || "Something went wrong.";
  if (typeof d === "string") return d;
  if (d.detail) return Array.isArray(d.detail) ? d.detail.join(" ") : d.detail;
  return Object.entries(d).map(([k, v]) => `${k.replace(/_/g, " ")}: ${[].concat(v).join(" ")}`).join("  |  ");
};

// ---------------------------------------------------------------- projectService.js
// Uses the app's existing auth layer (crmAuth.authedRequest): JWT header, token refresh, same API base.
// authedRequest prefixes /api/central-users, so these paths hit /api/central-users/project-management/projects/...

const B = "/project-management/projects/";

// Resolves to the JSON body. On failure it throws an Error shaped like an axios error
// (err.response.data / err.message), which is what the module's components expect.
async function request(method, path = "", { params, body } = {}) {
  const qs = params
    ? new URLSearchParams(Object.entries(params).filter(([, v]) => v !== "" && v != null)).toString()
    : "";
  const r = await authedRequest(`${B}${path}${qs ? `?${qs}` : ""}`, { method, body });
  if (!r.ok) {
    if (r.status === 401) window.dispatchEvent(new Event("crm:unauthorized")); // dashboard sends the user to /login
    const err = new Error(messageFrom(r.data, r.status));
    err.response = { status: r.status, data: r.data };
    throw err;
  }
  return r.data;
}
const get = (path, params) => request("GET", path, { params });
const post = (path, body) => request("POST", path, { body });
const patch = (path, body) => request("PATCH", path, { body });
const del = (path) => request("DELETE", path);

export const projectService = {
  options: () => get("options/"),
  dashboard: () => get("dashboard/"),
  list: (params) => get("", params),
  get: (id) => get(`${id}/`),
  create: (body) => post("", body),
  update: (id, body) => patch(`${id}/`, body),
  changeStatus: (id, status, note = "") => post(`${id}/change-status/`, { status, note }),
  archive: (id) => post(`${id}/archive/`),
  restore: (id) => post(`${id}/restore/`),

  teams: (id, history = false) => get(`${id}/teams/`, { include_history: history ? 1 : 0 }),
  availableTeams: (id, search = "") => get(`${id}/available-teams/`, { search }),
  assignTeams: (id, team_ids, start_date, end_date) => post(`${id}/teams/`, { team_ids, start_date, end_date }),
  removeTeam: (id, rowId) => del(`${id}/teams/${rowId}/`),

  members: (id, history = false) => get(`${id}/members/`, { include_history: history ? 1 : 0 }),
  availableMembers: (id, search = "") => get(`${id}/available-members/`, { search }),
  assignMembers: (id, members, start_date, end_date) => post(`${id}/members/`, { members, start_date, end_date }),
  updateMember: (id, rowId, body) => patch(`${id}/members/${rowId}/`, body),
  removeMember: (id, rowId) => del(`${id}/members/${rowId}/`),

  milestones: (id) => get(`${id}/milestones/`),
  createMilestone: (id, body) => post(`${id}/milestones/`, body),
  updateMilestone: (id, msId, body) => patch(`${id}/milestones/${msId}/`, body),
  milestoneStatus: (id, msId, status, progress_percentage) =>
    post(`${id}/milestones/${msId}/status/`, { status, ...(progress_percentage != null ? { progress_percentage } : {}) }),

  progress: (id) => get(`${id}/progress/`),
  updateProgress: (id, progress, note = "") => post(`${id}/progress/`, { progress, note }),
  progressHistory: (id, params) => get(`${id}/progress-history/`, params),
  timeline: (id) => get(`${id}/timeline/`),
  activity: (id, params) => get(`${id}/activity/`, params),
  activityFeed: (params) => get("activity/", params),
};

// ---------------------------------------------------------------- useProjectAccess.js
// Permission flags come from the backend (the API enforces them; this only decides what to show).
let cache = null;
export function useProjectAccess() {
  const [can, setCan] = useState(cache);
  useEffect(() => {
    if (cache) return;
    projectService.options().then((o) => { cache = o.can; setCan(o.can); }).catch(() => setCan({}));
  }, []);
  return can || {};
}

export function useAsync(fn, deps = []) {
  const [state, set] = useState({ loading: true, error: null, data: null });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    set((s) => ({ ...s, loading: true, error: null }));
    fn().then((data) => live && set({ loading: false, error: null, data }))
        .catch((error) => live && set({ loading: false, error, data: null }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}