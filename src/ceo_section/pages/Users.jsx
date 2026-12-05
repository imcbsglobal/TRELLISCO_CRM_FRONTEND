import { useCallback, useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { api, fmtDate, fullName, list, useDebounced } from "../orgApi";
import AddUserModal from "./AddUser";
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
  const [busy, setBusy] = useState(false);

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

  const openAdd = () => { setMsg(null); setAdding(true); };
  function onCreated(u) {
    setAdding(false);
    setMsg(u.invitation_sent
      ? { text: `${fullName(u)} created as ${u.employee_id}. Login details emailed.` }
      : { warn: true, text: `${fullName(u)} created as ${u.employee_id}, but the email failed. Use "Reset password" on this page to send new login details.` });
    if (page !== 1) setPage(1); else load();
  }

  const filtered = !!(search.trim() || filters.role || filters.status);

  return (
    <>
      <PageHeader
        title="All Users"
        sub="People ranked below you in your organization"
        actions={canCreate && <button type="button" className="cd-btn" onClick={openAdd}>Add user</button>}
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
          <Card><DataTable rows={state.rows} columns={columns} /></Card>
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