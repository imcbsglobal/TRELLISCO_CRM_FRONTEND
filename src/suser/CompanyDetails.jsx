import { useEffect, useState } from "react";
import { updateCompany } from "./api";

function Detail({ label, children }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children || "—"}</dd>
    </div>
  );
}

const pick = (c) => ({
  name: c.name || "",
  contact_person: c.contact_person || "",
  email: c.email || "",
  phone: c.phone || "",
  address: c.address || "",
});

export default function CompanyDetails({ company, onClose, onSaved, onError }) {
  const [form, setForm] = useState(pick(company));
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  // Reset when a different company is opened
  useEffect(() => {
    setForm(pick(company));
    setMsg("");
    setErr("");
  }, [company.id]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const dirty = Object.keys(form).some((k) => form[k] !== (company[k] || ""));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr("");
    setMsg("");
    try {
      const updated = await updateCompany(company.id, form);
      onSaved(updated);
      setMsg("Details saved.");
    } catch (ex) {
      if (ex.status === 401) return onError(ex);
      setErr(ex.message);
    } finally {
      setSaving(false);
    }
  };

  const fromGoogle = company.source === "google";

  return (
    <section className="su-card">
      <div className="su-row">
        <h2>
          {company.name}{" "}
          <span className={`su-badge ${fromGoogle ? "google" : "off"}`}>
            {fromGoogle ? "Google auth" : "Super admin"}
          </span>
        </h2>
        <button className="su-ghost" onClick={onClose}>Close</button>
      </div>

      <dl className="su-dl">
        <Detail label="Client ID">{company.client_id}</Detail>
        <Detail label="User ID">{company.username}</Detail>
        <Detail label="Status">{company.is_active ? "Active" : "Inactive"}</Detail>
        <Detail label="Package">{company.package_name}</Detail>
        <Detail label="Modules">{(company.modules || []).join(", ")}</Detail>
        <Detail label="License key">{company.license_key}</Detail>
        <Detail label="License status">{company.license_status}</Detail>
        <Detail label="Expires on">{company.expiry_date}</Detail>
        <Detail label="Registered by">{company.created_by}</Detail>
        <Detail label="Created">{company.created_at && new Date(company.created_at).toLocaleString()}</Detail>
      </dl>

      <form className="su-form" onSubmit={save}>
        <div className="su-subhead">Company details {fromGoogle && "(fill in what Google auth could not provide)"}</div>

        <div className="su-field su-span">
          <label htmlFor="d-name">Company name</label>
          <input id="d-name" value={form.name} onChange={set("name")} required />
        </div>
        <div className="su-field">
          <label htmlFor="d-person">Contact person</label>
          <input id="d-person" value={form.contact_person} onChange={set("contact_person")} />
        </div>
        <div className="su-field">
          <label htmlFor="d-phone">Phone</label>
          <input id="d-phone" value={form.phone} onChange={set("phone")} />
        </div>
        <div className="su-field su-span">
          <label htmlFor="d-email">Email</label>
          <input id="d-email" type="email" value={form.email} onChange={set("email")} />
        </div>
        <div className="su-field su-span">
          <label htmlFor="d-addr">Address</label>
          <textarea id="d-addr" rows={3} value={form.address} onChange={set("address")} />
        </div>

        <div className="su-span">
          <button type="submit" disabled={saving || !dirty}>
            {saving ? "Saving…" : "Save details"}
          </button>
        </div>
      </form>

      {err && <div className="su-error" role="alert">{err}</div>}
      {msg && <div className="su-notice" role="status">{msg}</div>}
    </section>
  );
}