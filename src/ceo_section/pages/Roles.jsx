import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { api, list, useLoad } from "../orgApi";
import { Card, ConfirmDialog, DataTable, EmptyState, ErrorState, LoadingState, Modal, PageHeader } from "../ui";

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

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const TYPE_LABELS = { ORGANIZATION: "Organization", SUPER_USER: "Super User", ADMIN: "Admin", USER: "User" };
const typeLabel = (r) => TYPE_LABELS[r.role_type] || (r.central_role === "ADMIN" ? "Admin" : "User");
// Mirror SUPER_ROLE_LEVEL / ADMIN_ROLE_LEVEL in user_management/constants.py: only accounts ranked above a tier can
// create roles of that tier (the backend enforces this too).
const SUPER_TIER_LEVEL = 5;
const ADMIN_TIER_LEVEL = 10;

// ---------------------------------------------------------------- add / edit
function RoleForm({ role, canCreateSuper, canCreateAdmin, onClose, onSaved }) {
  const editing = !!role;
  const [name, setName] = useState(role?.name || "");
  const [description, setDescription] = useState(role?.description || "");
  const [roleType, setRoleType] = useState("USER");
  const [active, setActive] = useState(role ? role.is_active : true);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErrors({}); setMessage("");
    setBusy(true);
    try {
      const saved = editing
        ? await api(`/roles/${role.id}/`, { method: "PATCH", body: { name: name.trim(), description, is_active: active } })
        : await api("/roles/", { method: "POST", body: { name: name.trim(), description, role_type: roleType } });
      onSaved(saved, !editing);
    } catch (ex) {
      const r = readError(ex);
      setErrors(r.fields); setMessage(r.message);
    } finally { setBusy(false); }
  }

  const err = (k) => errors[k] && <span className="err">{errors[k]}</span>;

  return (
    <Modal title={editing ? `Edit role: ${role.name}` : "Add role"} onClose={busy ? () => {} : onClose}>
      <form className="cd-form" onSubmit={submit}>
        {message && <div className="cd-msg bad cd-span" role="alert">{message}</div>}
        <label className="cd-span">Role name
          <input className="cd-in" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required />{err("name")}
        </label>
        <label className="cd-span">Description (optional)
          <input className="cd-in" value={description} onChange={(e) => setDescription(e.target.value)} />{err("description")}
        </label>
        {editing ? (
          <p className="cd-sub cd-span">{typeLabel(role)} role. The type cannot be changed after the role is created.</p>
        ) : (
          <label className="cd-span">Role type
            <select className="cd-sel" value={roleType} onChange={(e) => setRoleType(e.target.value)}>
              <option value="USER">User</option>
              <option value="ADMIN" disabled={!canCreateAdmin}>Admin{canCreateAdmin ? "" : " (not available to your account)"}</option>
              <option value="SUPER_USER" disabled={!canCreateSuper}>Super User{canCreateSuper ? "" : " (Organization account only)"}</option>
            </select>{err("role_type")}
            <small className="cd-sub">
              Super User roles outrank Admin roles, and Admin roles outrank User roles. People in Super User and Admin
              roles are sent to Central Master as Admin accounts. Each person only sees and manages people ranked below them.
              Choose User unless the role should outrank other roles.
            </small>
          </label>
        )}
        {editing && (
          <label className="cd-span">
            <span><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active</span>
            <small className="cd-sub">An inactive role cannot be chosen for new users, and people who hold it lose all access.</small>
          </label>
        )}
        {!editing && (
          <p className="cd-sub cd-span">
            A new role has no permissions. You will choose them next; until then people with this role can sign in but see nothing.
          </p>
        )}
        <div className="cd-actions cd-span">
          <button className="cd-btn" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Create role"}</button>
          <button type="button" className="cd-btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

// -------------------------------------------------------- permission editor
function PermissionEditor({ role, perms, intro, onBack, onSaved }) {
  const { data: catalog, error, loading, reload } = useLoad(() => api("/permissions/"), []);
  const [grants, setGrants] = useState(() => Object.fromEntries(role.permissions.map((p) => [p.code, p.scope])));
  const [modScope, setModScope] = useState({});
  const [msg, setMsg] = useState(intro ? { text: intro } : null);
  const [busy, setBusy] = useState(false);

  const header = (
    <PageHeader
      title={`Permissions: ${role.name}`}
      sub={`${typeLabel(role)} role. You can only grant permissions you hold yourself.`}
      actions={<button type="button" className="cd-btn ghost" onClick={onBack}>Back to roles</button>}
    />
  );
  if (error) return <>{header}<ErrorState message={error} onRetry={reload} /></>;
  if (loading || !catalog) return <>{header}<LoadingState /></>;

  const actions = [...new Set(catalog.modules.flatMap((m) => m.actions.map((a) => a.action)))];
  const scopeOf = (m) =>
    modScope[m] ?? Object.entries(grants).find(([code]) => code.startsWith(`${m}.`))?.[1] ?? "OWN";

  const toggle = (code, m) => setGrants((g) => {
    const n = { ...g };
    if (n[code]) delete n[code]; else n[code] = scopeOf(m);
    return n;
  });
  const toggleAll = (mod) => {
    const codes = mod.actions.filter((a) => perms[a.code]).map((a) => a.code);
    const all = codes.length > 0 && codes.every((c) => grants[c]);
    setGrants((g) => {
      const n = { ...g };
      codes.forEach((c) => { if (all) delete n[c]; else n[c] = scopeOf(mod.module); });
      return n;
    });
  };
  const setScope = (m, s) => {
    setModScope((x) => ({ ...x, [m]: s }));
    setGrants((g) => Object.fromEntries(Object.entries(g).map(([code, sc]) => [code, code.startsWith(`${m}.`) ? s : sc])));
  };

  async function save() {
    setBusy(true); setMsg(null);
    try {
      const saved = await api(`/roles/${role.id}/permissions/`, {
        method: "PUT",
        body: { permissions: Object.entries(grants).map(([code, scope]) => ({ code, scope })) },
      });
      setMsg({ text: `Permissions saved (${saved.permissions.length} granted).` });
      onSaved(saved);
    } catch (ex) {
      const r = readError(ex);
      setMsg({ bad: true, text: r.message || Object.values(r.fields).join(" ") });
    } finally { setBusy(false); }
  }

  const count = Object.keys(grants).length;

  return (
    <>
      {header}
      {msg && <div className={`cd-msg ${msg.bad ? "bad" : "ok"}`} role={msg.bad ? "alert" : "status"}>{msg.text}</div>}
      <Card>
        <p className="cd-sub" style={{ marginTop: 0 }}>
          Tick what this role may do in each module. “Data scope” decides whose records it applies to.
          Greyed-out boxes are permissions you do not hold yourself.
        </p>
        <div className="cd-wrap">
          <table className="cd-table">
            <thead>
              <tr>
                <th>Module</th>
                <th>All</th>
                {actions.map((a) => <th key={a}>{cap(a)}</th>)}
                <th>Data scope</th>
              </tr>
            </thead>
            <tbody>
              {catalog.modules.map((mod) => {
                const mine = mod.actions.filter((a) => perms[a.code]);
                const anyGranted = mod.actions.some((a) => grants[a.code]);
                const allOn = mine.length > 0 && mine.every((a) => grants[a.code]);
                return (
                  <tr key={mod.module}>
                    <td>{mod.label}</td>
                    <td>
                      <input type="checkbox" aria-label={`All ${mod.label} permissions`} checked={allOn}
                        disabled={!mine.length} onChange={() => toggleAll(mod)} />
                    </td>
                    {actions.map((a) => {
                      const p = mod.actions.find((x) => x.action === a);
                      return (
                        <td key={a}>
                          {p ? (
                            <input type="checkbox" aria-label={`${mod.label}: ${cap(a)}`} checked={!!grants[p.code]}
                              disabled={!perms[p.code]} onChange={() => toggle(p.code, mod.module)} />
                          ) : "—"}
                        </td>
                      );
                    })}
                    <td>
                      <select className="cd-sel" aria-label={`${mod.label} data scope`} value={scopeOf(mod.module)}
                        disabled={!anyGranted} onChange={(e) => setScope(mod.module, e.target.value)}>
                        {catalog.scopes.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="cd-actions">
          <button type="button" className="cd-btn" onClick={save} disabled={busy}>
            {busy ? "Saving…" : `Save permissions (${count})`}
          </button>
          <button type="button" className="cd-btn ghost" onClick={onBack} disabled={busy}>Close</button>
        </div>
      </Card>
    </>
  );
}

// --------------------------------------------------------------------- page
export default function Roles() {
  const { me, perms } = useOutletContext();
  const myLevel = me.employee.role.level;
  const canCreate = !!perms["role_management.create"];
  const canEdit = !!perms["role_management.edit"];
  const canDelete = !!perms["role_management.delete"];
  const { data, error, loading, reload } = useLoad(() => api("/roles/").then(list), []);
  const [form, setForm] = useState(null);       // { role: object | null }
  const [editing, setEditing] = useState(null); // { role, intro }
  const [msg, setMsg] = useState(null);
  const [confirm, setConfirm] = useState(null); // role to delete
  const [busy, setBusy] = useState(false);

  if (editing) {
    return (
      <PermissionEditor
        key={editing.role.id}
        role={editing.role}
        perms={perms}
        intro={editing.intro}
        onBack={() => { setEditing(null); reload(); }}
        onSaved={(saved) => { setEditing({ role: saved }); reload(); }}
      />
    );
  }

  const addButton = canCreate && (
    <button type="button" className="cd-btn" onClick={() => setForm({ role: null })}>Add role</button>
  );
  const header = <PageHeader title="Role Master" sub="Roles in your organization. Super User outranks Admin, and Admin outranks User." actions={addButton} />;

  if (error) return <>{header}<ErrorState message={error} onRetry={reload} /></>;
  if (loading || !data) return <>{header}<LoadingState /></>;

  // The owner's built-in role is internal: it is never listed or edited here.
  const roles = data.filter((r) => r.code !== "org_owner");
  const ranked = (r) => r.level > myLevel; // you can only change roles ranked below your own

  async function remove() {
    setBusy(true);
    try {
      await api(`/roles/${confirm.id}/`, { method: "DELETE" });
      setMsg({ text: `Role “${confirm.name}” deleted.` });
      reload();
    } catch (ex) {
      setMsg({ bad: true, text: readError(ex).message || "Could not delete the role." });
    } finally { setBusy(false); setConfirm(null); }
  }

  const columns = [
    { header: "Role", render: (r) => <>{r.name}{r.description && <><br /><small className="cd-sub">{r.description}</small></>}</> },
    { header: "Access", render: typeLabel },
    { header: "Permissions", render: (r) => (r.permissions.length ? r.permissions.length : "None yet") },
    { header: "Status", render: (r) => (r.is_active ? "Active" : "Inactive") },
  ];
  if (canEdit || canDelete) {
    columns.push({
      header: "",
      render: (r) => ranked(r) && (
        <>
          {canEdit && <button type="button" className="cd-btn ghost sm" onClick={() => { setMsg(null); setEditing({ role: r }); }}>Permissions</button>}
          {canEdit && <button type="button" className="cd-btn ghost sm" style={{ marginLeft: 6 }} onClick={() => setForm({ role: r })}>Edit</button>}
          {canDelete && <button type="button" className="cd-btn ghost sm" style={{ marginLeft: 6 }} onClick={() => { setMsg(null); setConfirm(r); }}>Delete</button>}
        </>
      ),
    });
  }

  return (
    <>
      {header}
      {msg && <div className={`cd-msg ${msg.bad ? "bad" : "ok"}`} role={msg.bad ? "alert" : "status"}>{msg.text}</div>}
      {!roles.length ? (
        <Card>
          <EmptyState
            title="No roles yet"
            hint="Create the roles your organization needs (for example Manager or Sales Executive). They can then be chosen when adding users."
            action={addButton}
          />
        </Card>
      ) : (
        <Card><DataTable rows={roles} columns={columns} /></Card>
      )}
      {confirm && (
        <ConfirmDialog
          title="Delete role" danger busy={busy} confirmLabel="Delete role"
          message={`Delete “${confirm.name}”? This cannot be undone. A role that people currently hold cannot be deleted.`}
          onConfirm={remove} onCancel={() => setConfirm(null)}
        />
      )}
      {form && (
        <RoleForm
          role={form.role}
          canCreateSuper={myLevel < SUPER_TIER_LEVEL}
          canCreateAdmin={myLevel < ADMIN_TIER_LEVEL}
          onClose={() => setForm(null)}
          onSaved={(saved, created) => {
            setForm(null);
            reload();
            if (created && !canEdit) {
              setMsg({ text: `Role “${saved.name}” created. Someone with the role-edit permission needs to set its permissions.` });
            } else if (created) {
              setEditing({ role: saved, intro: `Role “${saved.name}” created. Choose its permissions below, then save. It is already available when adding users.` });
            } else {
              setMsg({ text: `Role “${saved.name}” updated.` });
            }
          }}
        />
      )}
    </>
  );
}