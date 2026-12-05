import { authedRequest } from "../components/loginpage/crmAuth";

// Same authentication and API prefix pattern as teamService.js
const API = "/target-management";
// Lead Management API prefix: used for the lead table columns (custom fields) shown on the Deals board.
const LEAD_API = "/lead-management";

const flattenError = (value) =>
  Array.isArray(value)
    ? value.map(flattenError).join(" ")
    : value && typeof value === "object"
      ? Object.values(value).map(flattenError).join(" ")
      : String(value ?? "");

// Resolves to the parsed JSON body. On failure throws an Error with a readable
// message plus .data (field-keyed errors from DRF) and .status.
async function request(path, { method = "GET", body, base = API } = {}) {
  const res = await authedRequest(`${base}${path}`, { method, body });

  if (res.status === 401) {
    window.dispatchEvent(new Event("crm:unauthorized"));
  }

  if (!res.ok) {
    const message =
      flattenError(res.data).trim() || `Request failed (HTTP ${res.status}).`;
    throw Object.assign(new Error(message), { data: res.data, status: res.status });
  }

  return res.data;
}

const queryString = (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== "" && value !== null && value !== undefined) {
      query.set(key, value);
    }
  });
  const result = query.toString();
  return result ? `?${result}` : "";
};

// multipart upload: pass a FormData body untouched (do not JSON.stringify it) so the browser sets the boundary.
const upload = (path, formData) => request(path, { method: "POST", body: formData });

const post = (path, body) => request(path, { method: "POST", body });

export const targetService = {
  list: (params = {}) => request(`/targets/${queryString(params)}`),
  get: (id) => request(`/targets/${id}/`),
  // payload may include target_value (count) and target_amount (optional)
  create: (payload) => post("/targets/", payload),
  update: (id, payload) => request(`/targets/${id}/`, { method: "PATCH", body: payload }),
  activate: (id) => post(`/targets/${id}/activate/`),
  cancel: (id, reason = "") => post(`/targets/${id}/cancel/`, reason ? { reason } : undefined),
  // Pass { date_from, date_to, exact: 1 } to get only targets whose period is exactly that range.
  dashboard: (params = {}) => request(`/targets/dashboard/${queryString(params)}`),
  history: (id) => request(`/targets/${id}/history/`),
  // Won / open deals behind a target's amount.
  deals: (id) => request(`/targets/${id}/deals/`),
  // Qualified leads created in { date_from, date_to } (Deals board).
  // Closed (won) leads closed in { date_from, date_to }: what each person has delivered.
  closedLeads: (params = {}) => request(`/targets/closed-leads/${queryString(params)}`),
  // Activity timeline of a lead: the same Lead Management endpoints the Leads board uses. POST body: { activity_type, activity_at, notes, outcome, next_follow_up_at }.
  leadActivities: (lead) => request(`/leads/${lead}/activities/`, { base: LEAD_API }),
  addLeadActivity: (lead, payload) => request(`/leads/${lead}/activities/`, { method: "POST", body: payload, base: LEAD_API }),
  // Extra columns of the Lead Management table (same custom fields, same API as the Leads page).
  leadOptions: () => request("/leads/options/", { base: LEAD_API }),
  addLeadField: (payload) => request("/leads/fields/", { method: "POST", body: payload, base: LEAD_API }),
  addLeadStatus: (payload) => request("/leads/statuses/", { method: "POST", body: payload, base: LEAD_API }),
  changeLeadStatus: (id, payload) => request(`/leads/${id}/change-status/`, { method: "POST", body: payload, base: LEAD_API }),
  updateLead: (id, payload) => request(`/leads/${id}/`, { method: "PATCH", body: payload, base: LEAD_API }),
  // Target status of a lead (kept in Target Management only). status "" clears it.
  setLeadTargetStatus: (lead, status) => post("/targets/lead-target-status/", { lead, status }),
  // Statuses the organization defined for the Target status column.
  targetStatuses: () => request("/targets/target-statuses/"),
  addTargetStatus: (payload) => post("/targets/target-statuses/add/", payload),
  updateTargetStatus: (payload) => post("/targets/target-statuses/update/", payload),
  deleteTargetStatus: (id) => post("/targets/target-statuses/delete/", { id }),
  // Quotations / invoices attached to a lead. files: File[]; kind: QUOTATION | INVOICE | OTHER
  uploadLeadDocuments: (lead, files, kind = "OTHER") => {
    const fd = new FormData();
    fd.append("lead", lead);
    fd.append("kind", kind);
    files.forEach((f) => fd.append("files", f));
    return upload("/targets/lead-documents/upload/", fd);
  },
  deleteLeadDocument: (id) => post("/targets/lead-documents/delete/", { id }),
  // Pipeline board: leads grouped by their Target status. Pass { target } to limit it to one target, or a year range.
  // -> { target, targets: [...], statuses: [{ id, name, color }], leads: [...] }
  // Moving a card = setLeadTargetStatus(lead, statusName); managing columns = add / update / deleteTargetStatus.
  pipeline: (params = {}) => request(`/targets/pipeline/${queryString(params)}`),
  qualifiedLeads: (params = {}) => request(`/targets/qualified-leads/${queryString(params)}`),
  // Distinct periods that have targets visible to the user (feeds the period selector).
  periods: () => request("/targets/periods/"),
  // Distribution of a target among child targets: count + amount balances, children with live progress, eligible members.
  distribution: (id) => request(`/targets/${id}/distribution/`),
  // The lead splits a target among staff and chooses every number.
  // payload: { allocations: [{ employee, value, amount }], activate: true }
  distribute: (id, payload) => post(`/targets/${id}/distribute/`, payload),
  // Levels / employees / teams / projects / departments the current user may assign to.
  // Pass { mode: "edit" } when editing so the choices match the permission used to reassign.
  options: (params = {}) => request(`/targets/options/${queryString(params)}`),
  targetTypes: () => request("/target-types/"),
  createTargetType: (payload) => post("/target-types/", payload),
};

export default targetService;