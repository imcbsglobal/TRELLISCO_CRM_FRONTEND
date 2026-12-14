import { useEffect, useMemo, useState } from "react";
import { api, list } from "../orgApi";
import { Modal } from "../ui";

const name = (p) => `${p.first_name || ""} ${p.last_name || ""}`.trim() || p.username || p.email || "—";

// Turns an API error into one readable sentence.
function readMessage(ex) {
  const d = ex && ex.data && typeof ex.data === "object" ? ex.data : {};
  const src = d.errors && typeof d.errors === "object" ? d.errors : d;
  const flat = (v) => (Array.isArray(v) ? v.map(flat).join(" ") : v && typeof v === "object" ? Object.values(v).map(flat).join(" ") : String(v));
  const text = Object.entries(src).map(([k, v]) => (k === "detail" ? flat(v) : `${k}: ${flat(v)}`)).join("  |  ");
  return text || (ex && ex.message) || "Something went wrong.";
}

const box = { border: "1px solid #e5e7eb", borderRadius: 8 };

// "Import from HRMS" popup on the All Users page.
//   1. Sign in to Trellisco HRMS (Client ID, username, password: used once on the server, never stored).
//   2. See the company details and the HRMS employees, tick who to import, choose a CRM role and manager.
//   3. See who was imported and who was skipped.
// onDone(result) is called when the popup closes: result = { imported: [...], skipped: [...] }.
export default function ImportHrmsModal({ me, onClose, onDone }) {
  const [login, setLogin] = useState({ client_id: "", username: "", password: "" });
  const [hrms, setHrms] = useState(null); // { company, employees, ticket }
  const [roles, setRoles] = useState([]);
  const [people, setPeople] = useState([]);
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState(() => new Set());
  const [role, setRole] = useState("");
  const [manager, setManager] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const myLevel = me.employee.role.level;
    const self = me.employee;
    api("/roles/").then((d) => setRoles(list(d).filter((r) => r.is_active && r.level > myLevel))).catch(() => {});
    // The list never includes you, so add yourself as a possible manager.
    api("/employees/?status=active&page_size=100")
      .then((d) => setPeople([self, ...list(d).filter((p) => p.id !== self.id)]))
      .catch(() => setPeople([self]));
  }, [me]);

  const chosen = roles.find((r) => String(r.id) === String(role));
  const managers = chosen ? people.filter((p) => p.role && p.role.level < chosen.level) : [];
  const setL = (k) => (e) => setLogin({ ...login, [k]: e.target.value });

  async function connect(e) {
    e.preventDefault();
    setBusy(true); setMessage("");
    try {
      const body = { username: login.username.trim(), password: login.password };
      if (login.client_id.trim()) body.client_id = login.client_id.trim();
      setHrms(await api("/employees/hrms-connect/", { method: "POST", body }));
      setPicked(new Set());
    } catch (ex) {
      setMessage(readMessage(ex));
    } finally {
      setBusy(false);
      setLogin((l) => ({ ...l, password: "" })); // never keep the password in memory longer than needed
    }
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (hrms?.employees || []).filter((r) =>
      !q || [name(r), r.email, r.phone_number, r.employee_code, r.department, r.designation].some((v) => (v || "").toLowerCase().includes(q)));
  }, [hrms, search]);
  const importable = visible.filter((r) => r.importable);
  const allTicked = importable.length > 0 && importable.every((r) => picked.has(r.key));
  const toggle = (k) => setPicked((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const toggleAll = () => setPicked((s) => {
    const n = new Set(s);
    importable.forEach((r) => (allTicked ? n.delete(r.key) : n.add(r.key)));
    return n;
  });

  async function submit(e) {
    e.preventDefault();
    setMessage("");
    if (!picked.size) { setMessage("Select at least one employee."); return; }
    if (picked.size > 50) { setMessage("Import at most 50 employees at a time."); return; }
    if (!role) { setMessage("Choose the access role these employees will get in the CRM."); return; }
    setBusy(true);
    try {
      const body = { ticket: hrms.ticket, users: [...picked], role: Number(role) };
      if (manager) body.reporting_manager = Number(manager);
      setResult(await api("/employees/hrms-import/", { method: "POST", body }));
    } catch (ex) {
      setMessage(readMessage(ex));
    } finally { setBusy(false); }
  }

  // ---------------------------------------------------------- step 3: result
  if (result) {
    const notEmailed = result.imported.filter((u) => !u.emailed);
    return (
      <Modal title="Import from HRMS" wide onClose={() => onDone(result)}>
        <div className={`cd-msg ${result.imported.length ? "ok" : "warn"}`} role="status">
          {result.imported.length} employee{result.imported.length === 1 ? "" : "s"} imported
          {result.skipped.length ? `, ${result.skipped.length} skipped.` : "."}
        </div>
        {result.imported.length > 0 && (
          <ul className="cd-sub">
            {result.imported.map((u) => <li key={u.id}><b>{u.name}</b> as {u.employee_id} (username <b>{u.username}</b>){u.emailed ? "" : " — email failed"}</li>)}
          </ul>
        )}
        {notEmailed.length > 0 && (
          <div className="cd-msg warn" role="status">
            Login details could not be emailed to {notEmailed.map((u) => u.name).join(", ")}. Use "Reset password" on this page to send them.
          </div>
        )}
        {result.skipped.length > 0 && (
          <>
            <h3>Skipped</h3>
            <ul className="cd-sub">
              {result.skipped.map((s) => <li key={s.key}><b>{s.name}</b>: {s.reason}</li>)}
            </ul>
          </>
        )}
        <div className="cd-actions">
          <button type="button" className="cd-btn" onClick={() => onDone(result)}>Done</button>
        </div>
      </Modal>
    );
  }

  // ---------------------------------------------------------- step 1: HRMS sign-in
  if (!hrms) {
    return (
      <Modal title="Import users from Trellisco HRMS" onClose={busy ? () => {} : onClose}>
        <form className="cd-form" onSubmit={connect} autoComplete="off">
          {message && <div className="cd-msg bad cd-span" role="alert">{message}</div>}
          <p className="cd-sub cd-span">
            Sign in with the HRMS admin login. It is used once to read the company and employee list, and is never saved.
          </p>
          <label className="cd-span">HRMS Client ID
            <input className="cd-in" name="hrms-client-id" autoComplete="off" placeholder="Leave blank to use your CRM Client ID"
                   value={login.client_id} onChange={setL("client_id")} />
          </label>
          <label>HRMS username
            <input className="cd-in" name="hrms-username" autoComplete="off" value={login.username} onChange={setL("username")} required />
          </label>
          <label>HRMS password
            <input className="cd-in" type="password" name="hrms-password" autoComplete="new-password" value={login.password} onChange={setL("password")} required />
          </label>
          <div className="cd-actions cd-span">
            <button className="cd-btn" disabled={busy}>{busy ? "Connecting…" : "Connect to HRMS"}</button>
            <button type="button" className="cd-btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
          </div>
        </form>
      </Modal>
    );
  }

  // ---------------------------------------------------------- step 2: company + employees
  const c = hrms.company || {};
  const details = [["Company", c.name], ["Client ID", c.client_id], ["Email", c.email], ["Phone", c.phone], ["Address", c.address]].filter(([, v]) => v);
  return (
    <Modal title="Import users from Trellisco HRMS" wide onClose={busy ? () => {} : onClose}>
      <form className="cd-form" onSubmit={submit} autoComplete="off">
        {message && <div className="cd-msg bad cd-span" role="alert">{message}</div>}

        <h3>Company details</h3>
        <div className="cd-span" style={{ ...box, padding: "10px 14px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "6px 24px" }}>
          {details.length ? details.map(([k, v]) => (
            <div key={k}><span className="cd-sub">{k}</span><br /><b>{v}</b></div>
          )) : <span className="cd-sub">The HRMS did not return company details.</span>}
          <div><span className="cd-sub">Employees in HRMS</span><br /><b>{hrms.employees.length}</b></div>
        </div>

        <h3>Employees</h3>
        <input className="cd-in cd-span" type="text" name="hrms-employee-filter" autoComplete="off" aria-label="Search HRMS employees"
               placeholder="Search name, email, employee ID, department…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="cd-span" style={{ ...box, maxHeight: 280, overflowY: "auto" }}>
          <label style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 12px", fontWeight: 600, borderBottom: "1px solid #e5e7eb" }}>
            <input type="checkbox" checked={allTicked} onChange={toggleAll} disabled={!importable.length} />
            Select all importable ({importable.length})
          </label>
          {visible.map((r) => (
            <label key={r.key} style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 12px", opacity: r.importable ? 1 : 0.55, borderBottom: "1px solid #f1f5f9" }}>
              <input type="checkbox" disabled={!r.importable} checked={picked.has(r.key)} onChange={() => toggle(r.key)} />
              <span style={{ flex: 1 }}>
                <b>{name(r)}</b>{r.employee_code && <span className="cd-sub"> · {r.employee_code}</span>}<br />
                <span className="cd-sub">{[r.email, r.phone_number, r.designation, r.department].filter(Boolean).join(" · ")}</span>
              </span>
              {r.reason && <span className="cd-sub">{r.reason}</span>}
            </label>
          ))}
          {!visible.length && <p className="cd-sub" style={{ padding: 12 }}>No employees match.</p>}
        </div>

        <label>Access role in the CRM
          <select className="cd-sel" value={role} onChange={(e) => { setRole(e.target.value); setManager(""); }} required>
            <option value="">Select access role…</option>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </label>
        <label>Reporting manager
          <select className="cd-sel" value={manager} onChange={(e) => setManager(e.target.value)} disabled={!chosen}>
            <option value="">{chosen ? "None" : "Choose an access role first"}</option>
            {managers.map((p) => <option key={p.id} value={p.id}>{`${name(p)} (${p.role.name})`}</option>)}
          </select>
        </label>
        <p className="cd-sub cd-span">
          Selected employees get this role and manager. Each one is created as a CRM user and emailed a temporary password;
          change individuals later with Edit.
        </p>
        <div className="cd-actions cd-span">
          <button className="cd-btn" disabled={busy || !picked.size}>{busy ? "Importing…" : `Import ${picked.size || ""} selected`.replace("  ", " ")}</button>
          <button type="button" className="cd-btn ghost" onClick={() => { setHrms(null); setMessage(""); }} disabled={busy}>Change HRMS login</button>
          <button type="button" className="cd-btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}