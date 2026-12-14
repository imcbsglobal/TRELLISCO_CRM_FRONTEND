// Labels mirror lead_management/constants.py. Keep both in sync.
export const PRIORITY = { LOW: "Low", MEDIUM: "Medium", HIGH: "High", CRITICAL: "Critical" };
export const TEMPERATURE = { HOT: "Hot", WARM: "Warm", COLD: "Cold" };
export const POTENTIAL = { HIGH: "High", MEDIUM: "Medium", LOW: "Low" };
export const SOURCE = { DIRECT: "Direct", SOCIAL_MEDIA: "Social Media", REFERRAL: "Referral" };
export const PLATFORM = {
  FACEBOOK: "Meta (Facebook)", INSTAGRAM: "Meta (Instagram)", GOOGLE_ADS: "Google Ads", YOUTUBE: "YouTube",
  LINKEDIN: "LinkedIn", WHATSAPP: "WhatsApp", OTHER: "Other",
};
// How a Direct lead reached the business. Stored in the lead's `lead_category` field (the Lead dashboard groups by it).
export const DIRECT_CHANNEL = ["Walk-in", "Phone call", "Website enquiry", "WhatsApp", "Email", "Event or exhibition", "Other"];
export const REFERRER = { CUSTOMER: "Existing Customer", EMPLOYEE: "Employee", PARTNER: "Business Partner", OTHER: "Other" };
export const LOST_REASON = {
  NOT_INTERESTED: "Not Interested", BUDGET: "Budget Issue", COMPETITOR: "Competitor Selected",
  NO_RESPONSE: "No Response", INVALID_CONTACT: "Invalid Contact", PROJECT_CANCELLED: "Project Cancelled",
  NOT_ELIGIBLE: "Not Eligible", OTHER: "Other",
};
export const ACTIVITY_TYPE = {
  CALL: "Phone Call", WHATSAPP: "WhatsApp Message", EMAIL: "Email", MEETING: "Meeting",
  SITE_VISIT: "Site Visit", DEMO: "Demo", PROPOSAL: "Proposal Discussion", OTHER: "Other",
};

// The "+" menu on the Activities timeline: [type, label, icon (see boardCells.jsx), colour].
// Each type is one of ACTIVITY_TYPE above, so whatever is picked is saved as that kind of activity.
export const ACTIVITY_MENU = [
  ["MEETING", "Log meeting", "calendar", "#a25ddc"],
  ["CALL", "Call summary", "phone", "#fdab3d"],
  ["OTHER", "Note", "note", "#e2445c"],
  ["EMAIL", "Email", "mail", "#579bfc"],
  ["WHATSAPP", "WhatsApp message", "chat", "#00c875"],
  ["SITE_VISIT", "Site visit", "pin", "#037f4c"],
  ["DEMO", "Demo", "screen", "#784bd1"],
  ["PROPOSAL", "Proposal discussion", "note", "#ff642e"],
];

// { KEY: "Label" } -> [{ value, label }]
export const opts = (o) => Object.entries(o).map(([value, label]) => ({ value, label }));
// ---- monday-style board (shared by the list, assignment and dashboard pages) ----
export const PRIORITY_COLOR = { LOW: "#579bfc", MEDIUM: "#fdab3d", HIGH: "#e2445c", CRITICAL: "#333333" };
export const SOURCE_COLOR = { DIRECT: "#579bfc", SOCIAL_MEDIA: "#e2445c", REFERRAL: "#00c875" };

// ---- lead types (sources) the organization added ----
// SOURCE / SOURCE_COLOR start with the three built-in sources. applyCustomSources() adds the organization's own
// (key CUSTOM_<id>, from the API) to the same maps in place, so every page that reads them sees the current set.
const BUILTIN_SOURCES = new Set(Object.keys(SOURCE));
export function applyCustomSources(list = []) {
  Object.keys(SOURCE).forEach((k) => { if (!BUILTIN_SOURCES.has(k)) { delete SOURCE[k]; delete SOURCE_COLOR[k]; } });
  list.forEach((s) => { SOURCE[s.key] = s.label; SOURCE_COLOR[s.key] = s.color; });
}

// ---- statuses ----
// No status is built in. The organization creates its own (key CUSTOM_<id>, from the API) and
// applyCustomStatuses() fills these maps in place, so every page that reads them sees the current set.
// KIND mirrors STATUS_KIND_CHOICES in constants.py: it is what gives a status its meaning.
export const KIND = { OPEN: "Open", PROG: "In progress", HOLD: "On hold", WON: "Qualified (converted)", LOST: "Lost" };
export const isWorking = (kind) => kind === "OPEN" || kind === "PROG";   // statuses a lead is worked in
export const STATUS = {};         // key -> label
export const STATUS_COLOR = {};   // key -> colour
export const STATUS_KIND = {};    // key -> OPEN | WON | LOST | HOLD
export const customStatusKeys = () => Object.keys(STATUS);
export const hasKind = (kind) => Object.values(STATUS_KIND).includes(kind);
export function applyCustomStatuses(list = []) {
  [STATUS, STATUS_COLOR, STATUS_KIND].forEach((m) => Object.keys(m).forEach((k) => delete m[k]));
  list.forEach((s) => { STATUS[s.key] = s.label; STATUS_COLOR[s.key] = s.color; STATUS_KIND[s.key] = s.kind; });
}
// Text colour that stays readable on a label colour (white on most, dark on very light ones).
export function ink(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return "#fff";
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.7 ? "#323338" : "#fff";
}
// Colours offered when adding a status (monday-style palette).
export const STATUS_SWATCHES = ["#00c875", "#9cd326", "#cab641", "#ffcb00", "#fdab3d", "#ff642e", "#e2445c", "#bb3354",
  "#ff158a", "#ff5ac4", "#a25ddc", "#784bd1", "#579bfc", "#66ccff", "#037f4c", "#9aa0a6"];