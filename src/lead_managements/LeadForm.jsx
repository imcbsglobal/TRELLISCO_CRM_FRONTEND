import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { leadService, useLoad, useStatusRegistry } from "./leadService";
import { DIRECT_CHANNEL, opts, PLATFORM, POTENTIAL, PRIORITY, REFERRER, SOURCE, TEMPERATURE } from "./leadConstants";
import { ErrorState, LoadingState } from "./leadParts";
import LeadHeader from "./LeadHeader";

const BLANK = {
  name: "", phone: "", alternate_phone: "", email: "", company_name: "", contact_person: "", designation: "",
  address: "", city: "", state: "", country: "", postal_code: "",
  source: "DIRECT", source_platform: "", campaign_name: "", external_lead_id: "",
  referrer_type: "", referral_name: "", referral_contact: "", referral_description: "",
  lead_category: "", product_or_service_interest: "", description: "", expected_value: "", expected_closing_date: "",
  priority: "MEDIUM", temperature: "", potential: "", remarks: "",
};

// Cleared values of these go to the API as null (an empty string is not a valid date).
const NULLABLE = ["expected_value", "expected_closing_date"];

// Add lead (/new) and edit lead (/leads/:id/edit) share this form.
export default function LeadForm() {
  const { id } = useParams();
  useStatusRegistry();   // so the organization's own lead types are in the Lead source list
  const { data, error, loading, reload } = useLoad(() => (id ? leadService.get(id) : Promise.resolve(null)), [id]);
  if (id && loading) return <LoadingState />;
  if (id && error) return <ErrorState message={error} onRetry={reload} />;
  const initial = id ? Object.fromEntries(Object.keys(BLANK).map((k) => [k, data[k] ?? ""])) : BLANK;
  return <Form id={id} initial={initial} />;
}

function Form({ id, initial }) {
  const nav = useNavigate();
  const [f, setF] = useState(initial);
  const [errors, setErrors] = useState({});
  const [general, setGeneral] = useState("");
  const [dups, setDups] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const err = (k) => errors[k] && <span className="err">{[].concat(errors[k]).join(" ")}</span>;
  const text = (k, label, type = "text") => (
    <label>{label}<input className="cd-in" type={type} value={f[k]} onChange={set(k)} />{err(k)}</label>
  );
  const channels = f.lead_category && !DIRECT_CHANNEL.includes(f.lead_category) ? [f.lead_category, ...DIRECT_CHANNEL] : DIRECT_CHANNEL;
  const pick = (k, label, map, blank = "Select…") => (
    <label>{label}
      <select className="cd-sel" value={f[k]} onChange={set(k)}>
        <option value="">{blank}</option>
        {opts(map).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>{err(k)}
    </label>
  );

  async function save(confirm = false) {
    setBusy(true); setGeneral(""); setErrors({}); setDups(null);
    const body = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== ""));
    if (confirm) body.confirm_duplicate = true;
    // Only send the fields of the chosen lead type.
    if (f.source !== "SOCIAL_MEDIA") ["source_platform", "campaign_name", "external_lead_id"].forEach((k) => delete body[k]);
    if (f.source !== "REFERRAL") ["referrer_type", "referral_name", "referral_contact", "referral_description"].forEach((k) => delete body[k]);
    // Edit sends only what changed: an untouched phone must not re-run the duplicate check on every save.
    const patch = {};
    Object.entries(f).forEach(([key, v]) => {
      if (v === initial[key]) return;
      patch[key] = v === "" && NULLABLE.includes(key) ? null : v;
    });
    if (confirm) patch.confirm_duplicate = true;
    try {
      if (id && !Object.keys(patch).length) { nav(`/dashboard/lead-management/leads/${id}`); return; }
      const saved = id ? await leadService.update(id, patch) : await leadService.create(body);
      nav(`/dashboard/lead-management/leads/${id || saved.id}`);
    } catch (x) {
      if (x.status === 409 && x.data?.duplicates) setDups(x.data.duplicates);
      else if (x.status === 400 && x.data && typeof x.data === "object" && !x.data.detail) {
        setErrors(x.data); setGeneral("Fix the highlighted fields and save again.");
      } else setGeneral(x.message);
      setBusy(false);
    }
  }

  return (
    <>
      <LeadHeader active={id ? "" : "form"} title={id ? "Edit lead" : "Leads"} />
      {general && <ErrorState message={general} />}
      {dups && (
        <div className="cd-dup" role="alert">
          <strong>This looks like an existing lead.</strong>
          <ul>
            {dups.map((d, i) => (
              <li key={d.id ?? i}>
                {d.lead_reference || `#${d.id}`} {d.name} (matched on {[].concat(d.matched_on || []).join(", ")})
                {d.id && <> · <Link className="cd-link-a" to={`/dashboard/lead-management/leads/${d.id}`}>Open</Link></>}
              </li>
            ))}
          </ul>
          <button type="button" className="cd-btn sm" disabled={busy} onClick={() => save(true)}>Create anyway</button>
        </div>
      )}

      <form className="lf" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="lf-bar" />
        <div className="lf-body">
          <div className="cd-form">
            <label>Lead *<input className="cd-in" value={f.name} onChange={set("name")} required />{err("name")}</label>
            <label>Phone *<input className="cd-in" type="tel" value={f.phone} onChange={set("phone")} required />{err("phone")}</label>
            {text("company_name", "Company")}
            {text("designation", "Title")}
            {text("email", "Email", "email")}
            {pick("source", "Lead source", SOURCE, "Direct")}

            {f.source === "DIRECT" && (
              <label>How did they reach you? *
                <select className="cd-sel" value={f.lead_category} onChange={set("lead_category")} required>
                  <option value="">Select…</option>
                  {channels.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>{err("lead_category")}
              </label>
            )}
            {f.source === "SOCIAL_MEDIA" && <>
              {pick("source_platform", "Platform *", PLATFORM)}
              {text("campaign_name", "Campaign name")}
              {text("external_lead_id", "External lead ID")}
            </>}
            {f.source === "REFERRAL" && <>
              {pick("referrer_type", "Referred by *", REFERRER)}
              {text("referral_name", "Referred by (name) *")}
              {text("referral_contact", "Referrer contact")}
              {text("referral_description", "Referral note")}
            </>}
          </div>

          <details className="lf-more" open={!!id}>
            <summary>More details</summary>
            <div className="cd-form">
              {text("alternate_phone", "Alternate phone")}
              {text("contact_person", "Contact person")}
              <label className="cd-span">Address<textarea className="cd-in" rows={2} style={{ padding: 8 }} value={f.address} onChange={set("address")} /></label>
              {text("city", "City")}{text("state", "State")}{text("country", "Country")}{text("postal_code", "Postal code")}
              {f.source !== "DIRECT" && text("lead_category", "Category")}
              {text("product_or_service_interest", "Product or service")}
              {text("expected_value", "Expected value", "number")}
              {text("expected_closing_date", "Expected closing date", "date")}
              <label className="cd-span">Description<textarea className="cd-in" rows={2} style={{ padding: 8 }} value={f.description} onChange={set("description")} /></label>
              {pick("priority", "Priority", PRIORITY)}
              {pick("temperature", "Temperature", TEMPERATURE, "Not set")}
              {pick("potential", "Potential", POTENTIAL, "Not set")}
              <label className="cd-span">Remarks<textarea className="cd-in" rows={2} style={{ padding: 8 }} value={f.remarks} onChange={set("remarks")} /></label>
            </div>
          </details>

          <div className="cd-actions">
            <button className="cd-btn" disabled={busy}>{busy ? "Saving…" : id ? "Save changes" : "Add lead"}</button>
            <Link className="cd-btn ghost" to={id ? `/dashboard/lead-management/leads/${id}` : "/dashboard/lead-management/leads"}>Cancel</Link>
          </div>
        </div>
      </form>
    </>
  );
}