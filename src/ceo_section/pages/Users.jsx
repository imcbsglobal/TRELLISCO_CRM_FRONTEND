import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { api, fmtDate, fullName, list, useDebounced } from "../orgApi";
import AddUserModal from "./AddUser";
import ImportHrmsModal from "./ImportHrms";
import Avatar, { ImagePicker } from "./Avatar";
import { Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, Modal, PageHeader, Pagination, StatusPill } from "../ui";

const STATUSES = ["ACTIVE", "INVITED", "INACTIVE", "SUSPENDED"];
const PAGE_SIZE = 20;

// Turns an API error into { fields: {name: "text"}, message: "text" }.
function readError(ex) {
  const d = ex && ex.data && typeof ex.data === "object" ? ex.data : {};
  const src = d.errors && typeof d.errors === "object" ? d.errors : d;
  const text = (v) => [].concat(v).map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ");
  const fields = {};
  Object.entries(src).forEach(([k, v]) => { if (k !== "detail") fields[k] = text(v); });
  const message = src.detail ? text(src.detail) : Object.keys(fields).length ? "" : (ex && ex.message) || "Something went wrong.";
  return { fields, message };
}

// ------------------------------------------------------------------- edit
function EditUser({ user, me, onClose, onSaved }) {
  const [form, setForm] = useState({
    first_name: user.first_name || "",
    last_name: user.last_name || "",
    email: user.email || "",
    phone_number: user.phone_number || "",
    department: user.department ? String(user.department) : "",
    designation: user.designation ? String(user.designation) : "",
    reporting_manager: user.reporting_manager ? String(user.reporting_manager) : "",
  });
  const [image, setImage] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [lookups, setLookups] = useState({ departments: [], designations: [], people: [] });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([api("/departments/"), api("/designations/")])
      .then(([d, g]) => setLookups((l) => ({ ...l, departments: list(d), designations: list(g) }))).catch(() => {});
    api("/employees/?status=active&page_size=100").then((d) => setLookups((l) => ({ ...l, people: list(d) }))).catch(() => {});
  }, []);

  // A reporting manager must hold a higher role (lower level number) than this user. The list API never
  // returns you, so you are added back as a choice.
  const level = user.role ? user.role.level : Infinity;
  const pool = [me.employee, ...lookups.people.filter((p) => p.id !== me.employee.id)];
  const managers = pool.filter((p) => p.id !== user.id && p.role && p.role.level < level);
  if (user.reporting_manager && !managers.some((p) => p.id === user.reporting_manager)) {
    managers.unshift({ id: user.reporting_manager, first_name: user.reporting_manager_name || "Current manager", last_name: "", username: "", role: null });
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const err = (k) => errors[k] && <span className="err">{errors[k]}</span>;
  const toId = (v) => (v === "" ? null : Number(v));

  async function submit(e) {
    e.preventDefault();
    setErrors({}); setMessage("");
    const next = {
      first_name: form.first_name.trim(), last_name: form.last_name.trim(), email: form.email.trim(),
      phone_number: form.phone_number.trim(), department: toId(form.department),
      designation: toId(form.designation), reporting_manager: toId(form.reporting_manager),
    };
    const prev = {
      first_name: user.first_name || "", last_name: user.last_name || "", email: user.email || "",
      phone_number: user.phone_number || "", department: user.department ?? null,
      designation: user.designation ?? null, reporting_manager: user.reporting_manager ?? null,
    };
    let body = Object.fromEntries(Object.entries(next).filter(([k, v]) => v !== prev[k]));
    const imageChanged = !!image || (removeImage && !!user.profile_image);
    if (!Object.keys(body).length && !imageChanged) { onClose(); return; }
    if (imageChanged) {
      const fd = new FormData();
      Object.entries(body).forEach(([k, v]) => fd.append(k, v === null ? "" : v));
      if (image) fd.append("profile_image", image); else fd.append("profile_image", "");
      body = fd;
    }
    setBusy(true);
    try {
      const saved = await api(`/employees/${user.id}/`, { method: "PATCH", body });
      onSaved(saved);
    } catch (ex) {
      const r = readError(ex);
      setErrors(r.fields); setMessage(r.message);
    } finally { setBusy(false); }
  }

  return (
    <Modal title={`Edit user: ${fullName(user)}`} wide onClose={busy ? () => {} : onClose}>
      <form className="cd-form" onSubmit={submit}>
        {message && <div className="cd-msg bad cd-span" role="alert">{message}</div>}
        <ImagePicker
          user={form}
          currentUrl={user.profile_image}
          file={image}
          removed={removeImage}
          onChange={(f) => { setImage(f); if (f) setRemoveImage(false); }}
          onRemove={() => setRemoveImage(true)}
        />
        {err("profile_image")}
        <label>First name
          <input className="cd-in" value={form.first_name} onChange={set("first_name")} required />{err("first_name")}
        </label>
        <label>Last name
          <input className="cd-in" value={form.last_name} onChange={set("last_name")} required />{err("last_name")}
        </label>
        <label>Email
          <input className="cd-in" type="email" value={form.email} onChange={set("email")} required />{err("email")}
        </label>
        <label>Mobile number
          <input className="cd-in" type="tel" value={form.phone_number} onChange={set("phone_number")} required />{err("phone_number")}
        </label>
        <label>Department
          <select className="cd-sel" value={form.department} onChange={set("department")}>
            <option value="">None</option>
            {lookups.departments.filter((x) => x.is_active || String(x.id) === form.department)
              .map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>{err("department")}
        </label>
        <label>Designation
          <select className="cd-sel" value={form.designation} onChange={set("designation")}>
            <option value="">None</option>
            {lookups.designations.filter((x) => x.is_active || String(x.id) === form.designation)
              .map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>{err("designation")}
        </label>
        <label className="cd-span">Reporting manager
          <select className="cd-sel" value={form.reporting_manager} onChange={set("reporting_manager")}>
            <option value="">None</option>
            {managers.map((p) => <option key={p.id} value={p.id}>{fullName(p)}{p.role ? ` (${p.role.name})` : ""}</option>)}
          </select>{err("reporting_manager")}
        </label>
        <p className="cd-sub cd-span">
          Role: {user.role?.name || "—"}. Username ({user.username}) and role cannot be changed here.
        </p>
        <div className="cd-actions cd-span">
          <button className="cd-btn" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
          <button type="button" className="cd-btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

// ------------------------------------------------------------------- card view
const CARD_CSS = `
.uc-group{background:#fff;border:1px solid #eef0f4;border-radius:20px;padding:18px 20px;margin-bottom:18px;box-shadow:0 1px 2px rgba(16,24,40,.04)}
.uc-ghead{display:flex;align-items:center;gap:12px;margin-bottom:14px}
.uc-bar{width:4px;height:22px;border-radius:4px;background:#2563eb}
.uc-gtitle{font-size:18px;font-weight:700;margin:0;color:#0f172a}
.uc-count{font-size:12px;font-weight:600;color:#475467;background:#f2f4f7;border-radius:999px;padding:2px 10px}
.uc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}
.uc-card{position:relative;display:flex;gap:14px;padding:14px;border:1px solid #eef0f4;border-radius:16px;background:#fff;transition:box-shadow .15s,transform .15s}
.uc-card:hover{box-shadow:0 8px 22px rgba(16,24,40,.08);transform:translateY(-1px)}
.uc-card.off{opacity:.62}
.uc-avatar{width:64px;height:64px;border-radius:16px;overflow:hidden;flex:none;display:flex}
.uc-avatar>*{width:100%!important;height:100%!important;border-radius:inherit!important;object-fit:cover;font-size:22px}
.uc-body{min-width:0;flex:1;padding-right:22px}
.uc-name{font-weight:700;font-size:15px;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.uc-email{color:#667085;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.uc-pills{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;align-items:center}
.uc-pill{display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;border-radius:999px;padding:3px 10px;background:#eff4ff;color:#1d4ed8}
.uc-pill.owner{background:#e8f8ee;color:#15803d}
.uc-pill.super{background:#f1ecff;color:#6d28d9}
.uc-pill.admin{background:#fff1e6;color:#c2410c}
.uc-pill.user{background:#eff4ff;color:#1d4ed8}
.uc-meta{margin-top:8px;font-size:12px;color:#667085;display:flex;flex-direction:column;gap:2px}
.uc-meta b{color:#344054;font-weight:600}
.uc-kebab{position:absolute;top:8px;right:8px}
.uc-kbtn{border:0;background:transparent;border-radius:8px;width:28px;height:28px;font-size:18px;line-height:1;cursor:pointer;color:#475467}
.uc-kbtn:hover{background:#f2f4f7}
.uc-menu{position:absolute;right:0;top:30px;z-index:20;min-width:160px;background:#fff;border:1px solid #e4e7ec;border-radius:12px;box-shadow:0 12px 28px rgba(16,24,40,.14);padding:6px;display:flex;flex-direction:column}
.uc-menu button{border:0;background:transparent;text-align:left;padding:8px 10px;border-radius:8px;font-size:13px;cursor:pointer;color:#101828}
.uc-menu button:hover{background:#f2f4f7}
.uc-menu button.danger{color:#b42318}
.uc-toggle{display:inline-flex;gap:6px;margin-left:auto}
`;

// Role pill colour comes from the role rank (0 owner, 5 Super User, 10 Admin, 20 User).
const roleClass = (level) => (level === 0 ? "owner" : level === 5 ? "super" : level === 10 ? "admin" : "user");

function UserCard({ u, canEdit, canManage, canDelete, busy, onEdit, onAsk, onActivate }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  const act = (fn) => () => { setOpen(false); fn(); };
  const items = [];
  if (canEdit) items.push(<button key="e" type="button" onClick={act(onEdit)}>Edit</button>);
  if (canManage && u.account_state === "ACTIVE") items.push(<button key="d" type="button" onClick={act(() => onAsk(u, "deactivate"))}>Deactivate</button>);
  if (canManage && u.account_state === "INACTIVE") items.push(<button key="a" type="button" disabled={busy} onClick={act(() => onActivate(u))}>Activate</button>);
  if (canManage && (u.account_state === "ACTIVE" || u.account_state === "INVITED")) items.push(<button key="r" type="button" onClick={act(() => onAsk(u, "resend-invitation"))}>Reset password</button>);
  if (canDelete) items.push(<button key="x" type="button" className="danger" onClick={act(() => onAsk(u, "delete"))}>Delete</button>);

  const off = u.account_state === "INACTIVE" || u.account_state === "SUSPENDED";
  return (
    <div className={`uc-card${off ? " off" : ""}`}>
      <div className="uc-avatar"><Avatar user={u} /></div>
      <div className="uc-body">
        <div className="uc-name" title={fullName(u)}>{fullName(u)}</div>
        <div className="uc-email" title={u.email}>{u.email}</div>
        <div className="uc-pills">
          <span className={`uc-pill ${roleClass(u.role?.level)}`}>{u.role?.name || "No role"}</span>
          <StatusPill state={u.account_state} />
        </div>
        <div className="uc-meta">
          <span><b>{u.employee_id}</b>{u.phone_number ? ` · ${u.phone_number}` : ""}</span>
          <span>Reports to: {u.reporting_manager_name || "—"}</span>
          <span>Added {fmtDate(u.created_at)}</span>
        </div>
      </div>
      {items.length > 0 && (
        <div className="uc-kebab" ref={ref}>
          <button type="button" className="uc-kbtn" aria-label={`Actions for ${fullName(u)}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>⋮</button>
          {open && <div className="uc-menu" role="menu">{items}</div>}
        </div>
      )}
    </div>
  );
}

// Groups the current page of users by role, highest rank first.
function groupByRole(rows) {
  const map = new Map();
  rows.forEach((u) => {
    const key = u.role ? u.role.id : "none";
    if (!map.has(key)) map.set(key, { key, name: u.role?.name || "No role", level: u.role ? u.role.level : 999, users: [] });
    map.get(key).users.push(u);
  });
  return [...map.values()].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}

// ------------------------------------------------------------------- page
export default function Users() {
  const { me, perms } = useOutletContext();
  const canManage = !!perms["user_management.manage"];
  const canCreate = !!perms["user_management.create"];
  const canEdit = !!perms["user_management.edit"];
  const canDelete = !!perms["user_management.delete"];

  const [filters, setFilters] = useState({ search: "", role: "", status: "" });
  const search = useDebounced(filters.search);
  const [page, setPage] = useState(1);
  const [state, setState] = useState({ rows: [], count: 0, loading: true, error: "" });
  const [roles, setRoles] = useState([]);
  const [msg, setMsg] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [editing, setEditing] = useState(null); // user being edited
  const [adding, setAdding] = useState(false); // add-user popup open
  const [importing, setImporting] = useState(false); // import-from-HRMS popup open
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState("cards"); // "cards" or "table"

  const load = useCallback(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: "" }));
    const q = new URLSearchParams({ page });
    if (search.trim()) q.set("search", search.trim());
    if (filters.role) q.set("role", filters.role);
    if (filters.status) q.set("status", filters.status);
    api(`/employees/?${q}`)
      .then((d) => live && setState({ rows: d.results, count: d.count, loading: false, error: "" }))
      .catch((e) => live && setState((s) => ({ ...s, loading: false, error: e.message })));
    return () => { live = false; };
  }, [page, search, filters.role, filters.status]);
  useEffect(() => load(), [load]);
  useEffect(() => { api("/roles/").then((d) => setRoles(list(d))).catch(() => {}); }, []);

  const setFilter = (k) => (e) => { setPage(1); setFilters({ ...filters, [k]: e.target.value }); };

  async function perform(user, action) {
    setBusy(true);
    try {
      if (action === "delete") {
        await api(`/employees/${user.id}/`, { method: "DELETE" });
        setMsg({ text: `${fullName(user)} (${user.employee_id}) deleted.` });
        if (state.rows.length === 1 && page > 1) setPage(page - 1); else load();
      } else {
        const r = await api(`/employees/${user.id}/${action}/`, { method: "POST" });
        if (action === "resend-invitation") {
          setMsg(r.invitation_sent
            ? { text: `New login details emailed to ${user.email}.` }
            : { bad: true, text: "A new password was generated but the email failed. Check the Django terminal for the SMTP error, then reset again." });
        } else {
          setMsg({ text: `${fullName(user)} ${action === "activate" ? "activated" : "deactivated"}.` });
        }
        load();
      }
    } catch (e) {
      setMsg({ bad: true, text: e.message });
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  }

  const ask = (user, action) => {
    if (action === "deactivate") {
      setConfirm({ user, action, title: "Deactivate user", danger: true, label: "Deactivate",
        message: `Deactivate ${fullName(user)}? They will be locked out immediately.` });
    } else if (action === "delete") {
      setConfirm({ user, action, title: "Delete user", danger: true, label: "Delete user",
        message: `Permanently delete ${fullName(user)} (${user.employee_id})? Their login is removed and this cannot be undone. `
          + "Anyone who reports to them will be left with no reporting manager." });
    } else {
      setConfirm({ user, action, title: "Reset password", label: "Reset password",
        message: `Generate a new password for ${fullName(user)} and email it to ${user.email}?` });
    }
  };

  const columns = [
    {
      header: "Name",
      render: (u) => (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
          <Avatar user={u} />
          {fullName(u)}
        </span>
      ),
    },
    { header: "Employee ID", key: "employee_id" },
    { header: "Email", key: "email" },
    { header: "Mobile", key: "phone_number" },
    { header: "Role", render: (u) => u.role?.name || "—" },
    { header: "Reports to", render: (u) => u.reporting_manager_name || "—" },
    { header: "Status", render: (u) => <StatusPill state={u.account_state} /> },
    { header: "Created", render: (u) => fmtDate(u.created_at) },
  ];
  if (canManage || canEdit || canDelete) {
    columns.push({
      header: "",
      render: (u) => (
        <div className="cd-rowact">
          {canEdit && <button type="button" className="cd-btn ghost sm" onClick={() => { setMsg(null); setEditing(u); }}>Edit</button>}
          {canManage && u.account_state === "ACTIVE" && <button type="button" className="cd-btn ghost sm" onClick={() => ask(u, "deactivate")}>Deactivate</button>}
          {canManage && u.account_state === "INACTIVE" && <button type="button" className="cd-btn ghost sm" onClick={() => perform(u, "activate")} disabled={busy}>Activate</button>}
          {canManage && (u.account_state === "ACTIVE" || u.account_state === "INVITED") && (
            <button type="button" className="cd-btn ghost sm" onClick={() => ask(u, "resend-invitation")}>Reset password</button>
          )}
          {canDelete && <button type="button" className="cd-btn ghost sm" onClick={() => ask(u, "delete")}>Delete</button>}
        </div>
      ),
    });
  }

  const groups = useMemo(() => groupByRole(state.rows), [state.rows]);

  const openAdd = () => { setMsg(null); setAdding(true); };
  function onCreated(u) {
    setAdding(false);
    setMsg(u.invitation_sent
      ? { text: `${fullName(u)} created as ${u.employee_id}. Login details emailed.` }
      : { warn: true, text: `${fullName(u)} created as ${u.employee_id}, but the email failed. Use "Reset password" on this page to send new login details.` });
    if (page !== 1) setPage(1); else load();
  }

  function onImported(r) {
    setImporting(false);
    if (r.imported.length) {
      setMsg({
        warn: r.skipped.length > 0,
        text: `${r.imported.length} user${r.imported.length === 1 ? "" : "s"} imported from HRMS`
          + (r.skipped.length ? `, ${r.skipped.length} skipped.` : "."),
      });
      if (page !== 1) setPage(1); else load();
    }
  }

  const filtered = !!(search.trim() || filters.role || filters.status);

  return (
    <>
      <style>{CARD_CSS}</style>
      <PageHeader
        title="All Users"
        sub="People ranked below you in your organization"
        actions={canCreate && (
          <span style={{ display: "inline-flex", gap: 10 }}>
            <button type="button" className="cd-btn ghost" onClick={() => { setMsg(null); setImporting(true); }}>Import from HRMS</button>
            <button type="button" className="cd-btn" onClick={openAdd}>Add user</button>
          </span>
        )}
      />
      {msg && <div className={`cd-msg ${msg.bad ? "bad" : msg.warn ? "warn" : "ok"}`} role={msg.bad ? "alert" : "status"}>{msg.text}</div>}
      <div className="cd-filters">
        <input className="cd-in" aria-label="Search users" placeholder="Search name, email, ID…" value={filters.search} onChange={setFilter("search")} />
        <select className="cd-sel" aria-label="Filter by role" value={filters.role} onChange={setFilter("role")}>
          <option value="">All roles</option>
          {roles.filter((r) => r.level > me.employee.role.level).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <select className="cd-sel" aria-label="Filter by status" value={filters.status} onChange={setFilter("status")}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase()}</option>)}
        </select>
        <span className="uc-toggle" role="group" aria-label="Change layout">
          <button type="button" className={`cd-btn sm${view === "cards" ? "" : " ghost"}`} aria-pressed={view === "cards"} onClick={() => setView("cards")}>Cards</button>
          <button type="button" className={`cd-btn sm${view === "table" ? "" : " ghost"}`} aria-pressed={view === "table"} onClick={() => setView("table")}>Table</button>
        </span>
      </div>
      {state.error ? (
        <ErrorState message={state.error} onRetry={load} />
      ) : state.loading && !state.rows.length ? (
        <LoadingState />
      ) : !state.rows.length ? (
        <Card>
          <EmptyState
            title={filtered ? "No users match these filters" : "No users yet"}
            hint={filtered ? "Try a different search or clear the filters." : "Add the first user to get started."}
            action={!filtered && canCreate ? <button type="button" className="cd-btn" onClick={openAdd}>Add user</button> : null}
          />
        </Card>
      ) : (
        <>
          {view === "table" ? (
            <Card><DataTable rows={state.rows} columns={columns} /></Card>
          ) : (
            groups.map((g) => (
              <section className="uc-group" key={g.key} aria-label={g.name}>
                <div className="uc-ghead">
                  <span className="uc-bar" />
                  <h2 className="uc-gtitle">{g.name}</h2>
                  <span className="uc-count">{g.users.length}</span>
                </div>
                <div className="uc-grid">
                  {g.users.map((u) => (
                    <UserCard
                      key={u.id} u={u} busy={busy}
                      canEdit={canEdit} canManage={canManage} canDelete={canDelete}
                      onEdit={() => { setMsg(null); setEditing(u); }}
                      onAsk={ask}
                      onActivate={(x) => perform(x, "activate")}
                    />
                  ))}
                </div>
              </section>
            ))
          )}
          <Pagination page={page} count={state.count} pageSize={PAGE_SIZE} onPage={setPage} noun="users" />
        </>
      )}
      {confirm && (
        <ConfirmDialog
          title={confirm.title} message={confirm.message} confirmLabel={confirm.label}
          danger={confirm.danger} busy={busy}
          onConfirm={() => perform(confirm.user, confirm.action)} onCancel={() => setConfirm(null)}
        />
      )}
      {adding && <AddUserModal me={me} onClose={() => setAdding(false)} onCreated={onCreated} />}
      {importing && <ImportHrmsModal me={me} onClose={() => setImporting(false)} onDone={onImported} />}
      {editing && (
        <EditUser
          key={editing.id}
          user={editing}
          me={me}
          onClose={() => setEditing(null)}
          onSaved={(saved) => { setEditing(null); setMsg({ text: `${fullName(saved)} updated.` }); load(); }}
        />
      )}
    </>
  );
}