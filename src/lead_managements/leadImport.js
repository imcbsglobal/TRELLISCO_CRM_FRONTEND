import * as XLSXNS from "xlsx";
import { PLATFORM, POTENTIAL, PRIORITY, REFERRER, SOURCE, TEMPERATURE } from "./leadConstants";

// Reading a lead spreadsheet (.xlsx, .xls or .csv) into rows the import API accepts.
// Needs the "xlsx" package:  npm install xlsx

// "xlsx" is a CommonJS package: depending on how Vite bundles it, its API is on the namespace or on `.default`.
const lib = XLSXNS.utils ? XLSXNS : XLSXNS.default;
async function loadXlsx() {
  if (!lib?.utils) throw new Error("The Excel reader did not load. Run “npm install xlsx”, then restart the dev server with “npm run dev -- --force”.");
  return lib;
}

const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

// [lead field, column header in the template, other header names that are understood]
export const IMPORT_COLUMNS = [
  ["name", "Lead name", ["lead", "name", "fullname", "customername", "contactname"]],
  ["phone", "Phone", ["mobile", "mobilenumber", "phonenumber", "contactnumber", "mobileno", "phoneno"]],
  ["email", "Email", ["emailid", "emailaddress", "mail"]],
  ["company_name", "Company", ["companyname", "organization", "organisation", "business"]],
  ["designation", "Title", ["designation", "jobtitle", "position"]],
  ["alternate_phone", "Alternate phone", ["altphone", "secondaryphone", "alternatenumber"]],
  ["contact_person", "Contact person", []],
  ["address", "Address", []],
  ["city", "City", []],
  ["state", "State", []],
  ["country", "Country", []],
  ["postal_code", "Postal code", ["pincode", "zip", "zipcode", "postcode"]],
  ["source", "Lead source", ["source", "leadtype"]],
  ["lead_category", "How they reached us", ["howdidtheyreachyou", "category", "leadcategory", "channel"]],
  ["source_platform", "Platform", ["sourceplatform", "socialplatform"]],
  ["campaign_name", "Campaign name", ["campaign"]],
  ["external_lead_id", "External lead ID", ["externalid", "leadid"]],
  ["referrer_type", "Referred by (type)", ["referrertype", "referredby"]],
  ["referral_name", "Referrer name", ["referralname", "referredbyname"]],
  ["referral_contact", "Referrer contact", ["referralcontact"]],
  ["product_or_service_interest", "Product or service", ["product", "service", "serviceinterested", "interest", "productorserviceinterest"]],
  ["expected_value", "Expected value", ["estimateddeal", "dealvalue", "value", "amount"]],
  ["expected_closing_date", "Expected closing date", ["closingdate", "expectedclose", "closedate"]],
  ["priority", "Priority", []],
  ["temperature", "Temperature", []],
  ["potential", "Potential", []],
  ["description", "Description", []],
  ["remarks", "Remarks", ["notes", "note", "comments"]],
];

const LOOKUP = {};
IMPORT_COLUMNS.forEach(([field, header, aliases]) => {
  [field, header, ...aliases].forEach((n) => { LOOKUP[norm(n)] = LOOKUP[norm(n)] || field; });
});

// Label or key -> API key ("Social Media" / "social_media" -> SOCIAL_MEDIA). Unknown text goes through unchanged,
// so the server reports it against its row.
const key = (map, v, extra = {}) => {
  const n = norm(v);
  if (!n) return "";
  if (extra[n]) return extra[n];
  const hit = Object.entries(map).find(([k, label]) => norm(k) === n || norm(label) === n);
  return hit ? hit[0] : String(v).trim();
};
// Lead-form exports (Meta, Google...) use short codes: fb, ig, an (Audience Network), msg (Messenger)...
const PLATFORM_EXTRA = {
  facebook: "FACEBOOK", fb: "FACEBOOK", meta: "FACEBOOK", metaads: "FACEBOOK", messenger: "FACEBOOK", msg: "FACEBOOK",
  audiencenetwork: "FACEBOOK", an: "FACEBOOK", instagram: "INSTAGRAM", ig: "INSTAGRAM",
  google: "GOOGLE_ADS", googleads: "GOOGLE_ADS", youtube: "YOUTUBE", yt: "YOUTUBE",
  linkedin: "LINKEDIN", li: "LINKEDIN", whatsapp: "WHATSAPP", wa: "WHATSAPP",
};
const SOURCE_EXTRA = { social: "SOCIAL_MEDIA", socialmedia: "SOCIAL_MEDIA", walkin: "DIRECT", referred: "REFERRAL" };

const pad = (n) => String(n).padStart(2, "0");
const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function toDate(v) {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? "" : isoDay(new Date(v.getTime() + 12 * 3600 * 1000));   // +12h: safe against the library's time-zone skew
  if (typeof v === "number") {   // an Excel serial date
    const d = new Date(Math.round((v - 25569) * 86400000));
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  const t = String(v ?? "").trim();
  if (!t) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);   // day first (dd/mm/yyyy)
  return m ? `${m[3]}-${pad(m[2])}-${pad(m[1])}` : t;
}

// "p:+91 98765-43210" (lead-form exports prefix "p:") -> "+919876543210": digits, and a leading + only.
function cleanPhone(text) {
  const t = String(text).replace(/^\s*p:\s*/i, "").trim();
  const digits = t.replace(/\D/g, "");
  if (digits.length < 7) return t;   // not a phone we can tidy: let the server say what is wrong
  return (t.startsWith("+") ? "+" : "") + digits;
}

function clean(field, v) {
  if (v == null) return "";
  if (field === "expected_closing_date") return toDate(v);
  if (field === "expected_value") return String(v).replace(/[^0-9.]/g, "");
  const text = typeof v === "number" ? String(v) : String(v).trim();
  switch (field) {
    case "source": return key(SOURCE, text, SOURCE_EXTRA);
    case "source_platform": { const k = key(PLATFORM, text, PLATFORM_EXTRA); return PLATFORM[k] ? k : "OTHER"; }   // an unknown platform becomes Other
    case "phone":
    case "alternate_phone": return cleanPhone(text);
    case "referrer_type": return key(REFERRER, text);
    case "priority": return key(PRIORITY, text);
    case "temperature": return key(TEMPERATURE, text);
    case "potential": return key(POTENTIAL, text);
    default: return text;
  }
}

// Excel files (.xlsx is a zip: "PK"; .xls is an old OLE file) go to the library as they are. Anything else is a text file
// (.csv, tab-separated, "Unicode text"): decode it here, UTF-8 or UTF-16, and read it as text. The browser build of the
// library cannot decode UTF-16 itself (it fails with "Cannot read properties of undefined (reading 'utils')"), and
// `raw` keeps values as typed, so a phone like 0471 2345 does not lose its leading zero.
function openBook(XLSX, bytes) {
  const zip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  const ole = bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0;
  if (zip || ole) return XLSX.read(bytes, { type: "array", cellDates: true });
  let enc = "utf-8";
  if (bytes[0] === 0xff && bytes[1] === 0xfe) enc = "utf-16le";
  else if (bytes[0] === 0xfe && bytes[1] === 0xff) enc = "utf-16be";
  const text = new TextDecoder(enc).decode(bytes).replace(/^\uFEFF/, "");
  return XLSX.read(text, { type: "string", raw: true, cellDates: true });
}

// ---- column mapping (what the import dialog's "Map columns" step uses) ----
// A mapping is one target per file column:  ""  = don't import,  "f:<lead field>"  = a built-in lead column,
// "c:<key>"  = one of the organization's extra columns,  "new"  = create a new extra column named like the header.
export const SKIP = "";
export const NEW = "new";

const CHECKS = {   // fields whose text must be one of a fixed set: [options, extra spellings]
  source: [SOURCE, SOURCE_EXTRA], referrer_type: [REFERRER, {}],
  priority: [PRIORITY, {}], temperature: [TEMPERATURE, {}], potential: [POTENTIAL, {}],
};

// Reads the file into { heads: [header text], body: [{ line, cells }] }. Nothing is sent anywhere yet.
export async function readLeadSheet(file) {
  // Each stage names itself in its error, so a failure says exactly where it happened.
  const step = async (name, fn) => {
    try { return await fn(); } catch (x) { throw new Error(`${name}: ${x?.message || x}`); }
  };
  const XLSX = await step("Loading the Excel reader", loadXlsx);
  const buffer = await step("Reading the file", () => file.arrayBuffer());
  const book = await step("Opening the workbook", () => openBook(XLSX, new Uint8Array(buffer)));
  const sheet = book.Sheets?.[book.SheetNames?.[0]];
  if (!sheet) throw new Error("The file has no sheets.");
  const grid = await step("Reading the sheet", () => XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", blankrows: true, raw: true }));
  const headAt = grid.findIndex((r) => r.some((c) => String(c).trim() !== ""));
  if (headAt < 0) throw new Error("The file is empty.");
  const heads = grid[headAt].map((h) => String(h ?? "").trim());
  const body = [];
  grid.slice(headAt + 1).forEach((cells, i) => {
    if (cells.some((c) => String(c ?? "").trim() !== "")) body.push({ line: headAt + 2 + i, cells });
  });
  return { heads, body };
}

// First guess for every column: a header the importer knows (or an extra column with the same name) is mapped;
// anything else is left as "don't import" for the person to decide.
export function guessMapping(heads, customFields = []) {
  const used = new Set();
  return heads.map((h) => {
    const n = norm(h);
    if (!n) return SKIP;
    const field = LOOKUP[n];
    if (field && !used.has(`f:${field}`)) { used.add(`f:${field}`); return `f:${field}`; }
    const extra = customFields.find((f) => norm(f.label) === n && !used.has(`c:${f.key}`));
    if (extra) { used.add(`c:${extra.key}`); return `c:${extra.key}`; }
    return SKIP;
  });
}

// What a new column should hold, judged from the values under its header: TEXT, NUMBER or DATE.
export function guessType(body, col) {
  const vals = body.map((r) => r.cells[col]).filter((v) => v !== "" && v != null).slice(0, 50);
  if (!vals.length) return "TEXT";
  const isDate = (v) => v instanceof Date || (typeof v === "string" && /^(\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{4})$/.test(v.trim()));
  if (vals.every(isDate)) return "DATE";
  if (vals.every((v) => typeof v === "number" || (typeof v === "string" && /^-?[\d,]+(\.\d+)?$/.test(v.trim())))) return "NUMBER";
  return "TEXT";
}

// A couple of example values from a column, for the mapping table.
export function samples(body, col, n = 2) {
  const out = [];
  for (const r of body) {
    const v = r.cells[col];
    if (v === "" || v == null) continue;
    out.push(v instanceof Date ? toDate(v) : String(v).trim());
    if (out.length === n) break;
  }
  return out;
}

// Distinct values in a column that the importer would not recognise for a fixed-choice field (source, priority...).
export function unrecognised(body, col, field) {
  const chk = CHECKS[field];
  if (!chk) return [];
  const bad = new Set();
  body.forEach(({ cells }) => {
    const v = String(cells[col] ?? "").trim();
    if (v && !Object.prototype.hasOwnProperty.call(chk[0], key(chk[0], v, chk[1]))) bad.add(v);
  });
  return [...bad];
}

function cleanCustom(type, v) {
  if (v == null) return "";
  if (type === "DATE") return toDate(v);
  if (type === "NUMBER") return String(v).replace(/[^0-9.-]/g, "");
  return v instanceof Date ? toDate(v) : String(v).trim();
}

// -> [{ line, data }] ready for the import API. `created` = { column index: key } for the "new" columns once they exist,
// `typeOf` = { extra column key: type }.
export function buildRows({ body }, mapping, created = {}, typeOf = {}) {
  const out = [];
  body.forEach(({ line, cells }) => {
    const data = {};
    const custom = {};
    cells.forEach((cell, c) => {
      const t = mapping[c];
      if (!t) return;
      if (t.startsWith("f:")) {
        const v = clean(t.slice(2), cell);
        if (v !== "") data[t.slice(2)] = v;
      } else {
        const k = t === NEW ? created[c] : t.slice(2);
        const v = k ? cleanCustom(typeOf[k], cell) : "";
        if (v !== "") custom[k] = v;
      }
    });
    // A "lead source" that is not one of the sources (e.g. "Website Enquiry", "Cold Call") is how the lead reached you: Direct.
    if (data.source && !Object.prototype.hasOwnProperty.call(SOURCE, data.source)) {
      if (!data.lead_category) data.lead_category = data.source;
      data.source = "DIRECT";
    }
    if (data.source === "SOCIAL_MEDIA" && !data.source_platform) data.source_platform = "OTHER";   // Social Media needs a platform
    if (data.source_platform && !data.source) data.source = "SOCIAL_MEDIA";   // a platform without a lead source: it came from social media
    if (Object.keys(custom).length) data.custom_data = custom;
    if (Object.keys(data).length) out.push({ line, data });
  });
  return out;
}

// Downloads a ready-to-fill workbook: a header row on "Leads" (plus the organization's extra columns) and the accepted values on "Guide".
export async function downloadLeadTemplate(customFields = []) {
  const XLSX = await loadXlsx();
  const heads = [...IMPORT_COLUMNS.map(([, header]) => header), ...customFields.map((f) => f.label)];
  const sheet = XLSX.utils.aoa_to_sheet([heads]);
  sheet["!cols"] = heads.map((header) => ({ wch: Math.max(14, header.length + 4) }));
  const guide = XLSX.utils.aoa_to_sheet([
    ["Column", "Notes"],
    ["Lead name, Phone", "Required on every row."],
    ["Lead source", Object.values(SOURCE).join(", ") + ". Blank means Direct."],
    ["How they reached us", "For Direct leads: Walk-in, Phone call, Website enquiry, WhatsApp, Email, Event or exhibition, Other."],
    ["Platform", "Needed for Social Media leads: " + Object.values(PLATFORM).join(", ")],
    ["Referred by (type) + Referrer name", "Needed for Referral leads. Type: " + Object.values(REFERRER).join(", ")],
    ["Priority", Object.values(PRIORITY).join(", ") + ". Blank means Medium."],
    ["Temperature", Object.values(TEMPERATURE).join(", ")],
    ["Potential", Object.values(POTENTIAL).join(", ")],
    ["Expected closing date", "Use a date cell, or dd/mm/yyyy or yyyy-mm-dd."],
    ["Extra columns", "Columns your file has that are not on this list can be imported too: choose “Create new column” when mapping."],
    ["Existing leads", "A row with the same phone, alternate phone or email as an existing lead is skipped, or updates that lead if you tick “Update existing leads”."],
  ]);
  guide["!cols"] = [{ wch: 36 }, { wch: 110 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Leads");
  XLSX.utils.book_append_sheet(book, guide, "Guide");
  XLSX.writeFile(book, "lead-import-template.xlsx");
}