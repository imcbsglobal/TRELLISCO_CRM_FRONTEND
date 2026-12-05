// All API calls for the module. ADAPTER: only `call` below knows how orgApi.api() is invoked;
// adjust those lines if its signature differs from api(path, { method, body }).
import { api } from "../ceo_section/orgApi";

const AM = "/../activity-management";
const LEADS = "/../lead-management/leads/";
const A = `${AM}/activities`;
const F = `${AM}/follow-ups`;

const qs = (params = {}) => {
  const e = Object.entries(params).filter(([, v]) => v !== "" && v != null);
  return e.length ? `?${new URLSearchParams(e)}` : "";
};
const call = (method, path, body) => api(path, body === undefined ? { method } : { method, body });
const get = (path, params) => call("GET", path + qs(params));
const post = (path, body = {}) => call("POST", path, body);
const patch = (path, body) => call("PATCH", path, body);
const put = (path, body) => call("PUT", path, body);

export const activityApi = {
  options: () => get(`${AM}/meta/options/`),
  reminderSettings: () => get(`${AM}/meta/reminder-settings/`),
  saveReminderSettings: (body) => put(`${AM}/meta/reminder-settings/`, body),
  leadTimeline: (leadId) => get(`${AM}/meta/lead-timeline/${leadId}/`),
  lead: (id) => get(`${LEADS}${id}/`),
  searchLeads: (search) => get(LEADS, { search, page_size: 8 }).then((d) => d.results || d),

  // scope: "" = all, "mine", "team"
  activities: (scope, params) => get(`${A}/${scope ? `${scope}/` : ""}`, params),
  createActivity: (body) => post(`${A}/`, body),
  updateActivity: (id, body) => patch(`${A}/${id}/`, body),
  startActivity: (id) => post(`${A}/${id}/start/`),
  completeActivity: (id, body) => post(`${A}/${id}/complete/`, body),
  cancelActivity: (id, reason) => post(`${A}/${id}/cancel/`, { reason }),
  activityTimeline: (id) => get(`${A}/${id}/timeline/`),
  startCall: (body) => post(`${A}/start-call/`, body),
  logCall: (body) => post(`${A}/log-call/`, body),
  callStatus: (id) => get(`${A}/calls/${id}/`),
  activityDashboard: (params) => get(`${A}/dashboard/`, params),
  activityHistory: (params) => get(`${A}/history/`, params),

  // bucket: "" = all, "today", "upcoming", "overdue", "completed", "mine"
  followUps: (bucket, params) => get(`${F}/${bucket ? `${bucket}/` : ""}`, params),
  createFollowUp: (body) => post(`${F}/`, body),
  updateFollowUp: (id, body) => patch(`${F}/${id}/`, body),
  cancelFollowUp: (id, reason) => post(`${F}/${id}/cancel/`, { reason }),
  completeFollowUp: (id, body) => post(`${F}/${id}/complete/`, body),
  rescheduleFollowUp: (id, body) => post(`${F}/${id}/reschedule/`, body),
  followUpHistoryOf: (id) => get(`${F}/${id}/history/`),
  followUpDashboard: (params) => get(`${F}/dashboard/`, params),
  followUpHistory: (params) => get(`${F}/history/`, params),
  calendar: (start, end) => get(`${F}/calendar/`, { start, end }),
};

// DRF errors -> one readable line
export function errorMessage(e) {
  const d = e?.response?.data;
  if (!d) return e?.message || "Something went wrong. Please try again.";
  if (typeof d === "string") return d.length > 200 ? "Server error. Please try again." : d;
  if (d.detail) return String(d.detail);
  return Object.entries(d)
    .map(([k, v]) => {
      const msg = [].concat(v).map((x) => (typeof x === "object" ? JSON.stringify(x) : x)).join(" ");
      return k === "non_field_errors" ? msg : `${k.replace(/_/g, " ")}: ${msg}`;
    })
    .join(" | ");
}