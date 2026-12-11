import { authedRequest } from "../components/loginpage/crmAuth";
import { fullName } from "../ceo_section/orgApi"; 
import { applyCustomSources, applyCustomStatuses } from "./leadConstants";
import { useLoad } from "../ceo_section/orgApi";

// Re-exported so every lead page imports helpers from one place.
export { useLoad, useDebounced, list, fullName, fmtDate, fmtDateTime } from "../ceo_section/orgApi"; 

// authedRequest adds the VITE_API_URL base and "/central-users" itself.
const BASE = "/lead-management/leads";

const flat = (v) => (Array.isArray(v) ? v.map(flat).join(" ")
  : v && typeof v === "object" ? Object.values(v).map(flat).join(" ") : String(v ?? ""));

export async function lapi(path, { method = "GET", body } = {}) {
  const res = await authedRequest(`${BASE}${path}`, { method, body });
  if (res.status === 401) window.dispatchEvent(new Event("crm:unauthorized"));
  if (!res.ok) {
    const message = flat(res.data?.detail ?? res.data).trim() || `Request failed (HTTP ${res.status}).`;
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
const post = (path, body) => lapi(path, { method: "POST", body: body ?? {} });

export const leadService = {
  dashboard: () => lapi("/dashboard/"),
  pipeline: () => lapi("/pipeline/"),
  list: (p) => lapi(`/${qs(p)}`),
  unassigned: (p) => lapi(`/unassigned/${qs(p)}`),
  get: (id) => lapi(`/${id}/`),
  create: (body) => post("/", body),
  update: (id, body) => lapi(`/${id}/`, { method: "PATCH", body }),
  options: () => lapi("/options/"),                               // projects + dropdown values + custom_statuses
  addStatus: (body) => post("/statuses/", body),                  // { label, color, kind }
  updateStatus: (id, body) => lapi(`/statuses/${id}/`, { method: "PATCH", body }),   // { label, color, kind, is_default }
  deleteStatus: (id, moveTo) => lapi(`/statuses/${id}/${qs({ move_to: moveTo })}`, { method: "DELETE" }),   // moveTo: where leads using it go
  addSource: (body) => post("/sources/", body),                   // { label, color }  (a lead type)
  updateSource: (id, body) => lapi(`/sources/${id}/`, { method: "PATCH", body }),   // { label, color }
  deleteSource: (id) => lapi(`/sources/${id}/`, { method: "DELETE" }),
  assignmentOptions: (team) => lapi(`/assignment-options/${qs({ team })}`), // teams (with leader) + employees
  addField: (body) => post("/fields/", body),                      // { label, field_type: TEXT | NUMBER | DATE }  (an extra column)
  updateField: (id, body) => lapi(`/fields/${id}/`, { method: "PATCH", body }),   // { label }
  deleteField: (id) => lapi(`/fields/${id}/`, { method: "DELETE" }),
  checkDuplicates: (body) => post("/duplicates/", body),

  assign: (body) => post("/assign/", body),                       // { lead_ids, team, employee, note }
  importLeads: (rows, lines, updateExisting, batch) => post("/import/", { rows, lines, update_existing: !!updateExisting, batch: batch || "" }),   // -> { created, updated, skipped[], errors[] }
  transfer: (id, body) => post(`/${id}/transfer/`, body),         // { team, employee, reason }
  unassign: (id, body) => post(`/${id}/unassign/`, body),         // { note }
  assignments: (id) => lapi(`/${id}/assignments/`),

  changeStatus: (id, body) => post(`/${id}/change-status/`, body), // { status, note }
  markLost: (id, body) => post(`/${id}/mark-lost/`, body),         // { reason, notes }
  reopen: (id, body) => post(`/${id}/reopen/`, body),              // { note }
  convert: (id, body) => post(`/${id}/convert/`, body),
  archive: (id) => post(`/${id}/archive/`),
  statusHistory: (id) => lapi(`/${id}/status-history/`),

  activities: (id, p) => lapi(`/${id}/activities/${qs(p)}`),
  addActivity: (id, body) => post(`/${id}/activities/`, body),
  addFollowUp: (id, body) => post(`/${id}/follow-ups/`, body),
  setFollowStage: (id, stage) => post(`/${id}/follow-stage/`, { stage }),   // stage: NEW | ATTEMPT | CONNECTED
  completeFollowUp: (id, fid, body) => post(`/${id}/follow-ups/${fid}/complete/`, body),

  whatsapp: (id) => lapi(`/${id}/whatsapp/`),                      // -> { phone, configured, messages[] }
  sendWhatsapp: (id, { message = "", file = null }) => {           // a file goes as multipart, plain text as JSON
    if (!file) return post(`/${id}/whatsapp/`, { message });
    const fd = new FormData();
    fd.append("file", file);
    if (message) fd.append("message", message);
    return lapi(`/${id}/whatsapp/`, { method: "POST", body: fd });
  },

  // New customer WhatsApp messages after message id `after` (used by WhatsAppNotifier). Not under /leads/, so it has
  // its own request: GET /api/central-users/lead-management/whatsapp-inbox/?after=<id>
  whatsappInbox: async (after = 0) => {
    const res = await authedRequest(`/lead-management/whatsapp-inbox/${qs({ after })}`);
    if (!res.ok) throw Object.assign(new Error(`Request failed (HTTP ${res.status}).`), { status: res.status });
    return res.data;                                               // -> { latest_id, messages[] }
  },

  // Assignment pickers come from the lead API (scoped for the caller, and a team leader gets their own team),
  // so they work for anyone holding lead_management.assign, with or without Team Management access.
  teams: async () => (await lapi("/assignment-options/")).teams || [],
  // Employees you can assign to: the team's active members plus its leader, or (no team) every eligible employee.
  people: async (team) => (await lapi(`/assignment-options/${qs({ team })}`)).employees || [],
};

// Normalises an employee row (team_management emp_brief) to { id, name }.
export const person = (e) => ({ id: e.id, name: e.name || fullName(e) || `#${e.id}` });

// Loads the organization's own statuses and lead types into the shared STATUS / STATUS_COLOR / SOURCE maps. Call it once near the top
// of any page that shows a status; `reload` refreshes after one is added.
export function useStatusRegistry() {
  const { data, reload } = useLoad(() => leadService.options(), []);
  applyCustomStatuses(data?.custom_statuses || []);
  applyCustomSources(data?.custom_sources || []);   // and the organization's own lead types
  return { custom: data?.custom_statuses || [], sources: data?.custom_sources || [], canManage: !!data?.can?.manage_statuses, reload };
}