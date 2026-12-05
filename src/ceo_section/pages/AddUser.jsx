import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, list } from "../orgApi";
import { ErrorState, Modal } from "../ui";
import { ImagePicker } from "./Avatar";

const EMPTY = {
  first_name: "", last_name: "", email: "", phone_number: "", username: "",
  role: "", reporting_manager: "", department: "", designation: "",
};

// The "Add user" form, shown as a popup on the All Users page.
// onCreated(user) is called once the user has been created.
export default function AddUserModal({ me, onClose, onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [image, setImage] = useState(null);
  const [roles, setRoles] = useState([]);
  const [rolesLoaded, setRolesLoaded] = useState(false);
  const [people, setPeople] = useState([]);
  const [lookups, setLookups] = useState({ departments: [], designations: [] });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const myLevel = me.employee.role.level;
    api("/roles/").then((d) => { setRoles(list(d).filter((r) => r.is_active && r.level > myLevel)); setRolesLoaded(true); })
      .catch((e) => setLoadError(e.message));
    // The list never includes you (it only shows people ranked below you), so add yourself as a possible manager.
    const self = me.employee;
    api("/employees/?status=active&page_size=100")
      .then((d) => setPeople([self, ...list(d).filter((p) => p.id !== self.id)]))
      .catch(() => setPeople([self]));
    Promise.all([api("/departments/"), api("/designations/")])
      .then(([d, g]) => setLookups({ departments: list(d), designations: list(g) })).catch(() => {});
  }, [me]);

  const chosen = roles.find((r) => String(r.id) === String(form.role));
  // A reporting manager must hold a higher role (lower level number) than the new user.
  const managers = chosen ? people.filter((p) => p.role && p.role.level < chosen.level) : [];
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value, ...(k === "role" ? { reporting_manager: "" } : {}) });
  const err = (k) => errors[k] && <span className="err">{[].concat(errors[k]).join(" ")}</span>;

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErrors({}); setMessage("");
    const values = Object.fromEntries(Object.entries(form).filter(([, v]) => v !== ""));
    let body = values;
    if (image) {
      body = new FormData();
      Object.entries(values).forEach(([k, v]) => body.append(k, v));
      body.append("profile_image", image);
    } else {
      ["role", "reporting_manager", "department", "designation"].forEach((k) => { if (body[k]) body[k] = Number(body[k]); });
    }
    try {
      const created = await api("/employees/", { method: "POST", body });
      onCreated(created);
    } catch (ex) {
      const d = ex.data && typeof ex.data === "object" ? ex.data : {};
      const fields = d.errors && typeof d.errors === "object" ? d.errors : d;
      setErrors(fields);
      const text = (v) => (typeof v === "string" ? v : [].concat(v).map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" "));
      const summary = Object.entries(fields).map(([k, v]) => `${k}: ${text(v)}`).join("  |  ");
      setMessage(summary || ex.message);
      setBusy(false);
    }
  }

  const field = (k, label, type = "text") => (
    <label>{label}<input className="cd-in" type={type} value={form[k]} onChange={set(k)} required />{err(k)}</label>
  );

  return (
    <Modal title="Add user" wide onClose={busy ? () => {} : onClose}>
      {loadError && <ErrorState message={loadError} />}
      {rolesLoaded && !roles.length && !loadError && (
        <div className="cd-msg warn" role="status">
          <span>There are no roles you can assign yet. Create one in <Link to="/dashboard/roles">Settings, Role Master</Link> first.</span>
        </div>
      )}
      <form className="cd-form" onSubmit={submit}>
        {message && <div className="cd-msg bad cd-span" role="alert">{message}</div>}
        <h3>Personal information</h3>
        <ImagePicker user={form} file={image} onChange={setImage} />
        {err("profile_image")}
        {field("first_name", "First name")}{field("last_name", "Last name")}
        {field("email", "Email", "email")}{field("phone_number", "Mobile number", "tel")}
        <p className="cd-sub cd-span">The employee ID is generated automatically (EMP0001, EMP0002, …).</p>
        <h3>Access role and reporting</h3>
        <label>Access role
          <select className="cd-sel" value={form.role} onChange={set("role")} required>
            <option value="">Select access role…</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>{err("role")}
        </label>
        <label>Reporting manager
          <select className="cd-sel" value={form.reporting_manager} onChange={set("reporting_manager")} disabled={!chosen}>
            <option value="">{chosen ? "None" : "Choose an access role first"}</option>
            {managers.map((p) => <option key={p.id} value={p.id}>{`${p.first_name || ""} ${p.last_name || ""}`.trim() || p.username} ({p.role.name})</option>)}
          </select>{err("reporting_manager")}
        </label>
        <label>Department
          <select className="cd-sel" value={form.department} onChange={set("department")}>
            <option value="">None</option>
            {lookups.departments.filter((x) => x.is_active).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>{err("department")}
        </label>
        <label>Designation
          <select className="cd-sel" value={form.designation} onChange={set("designation")}>
            <option value="">None</option>
            {lookups.designations.filter((x) => x.is_active).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>{err("designation")}
        </label>
        <h3>Login</h3>
        {field("username", "Username")}
        <p className="cd-sub cd-span">
          A temporary password is generated and emailed to the user with the company name, Client ID and User ID.
          It is stored hashed only, and the user can change it after signing in.
        </p>
        <div className="cd-actions cd-span">
          <button className="cd-btn" disabled={busy}>{busy ? "Creating…" : "Create user"}</button>
          <button type="button" className="cd-btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}