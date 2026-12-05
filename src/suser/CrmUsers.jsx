import { useCallback, useEffect, useState } from "react";
import { listCrmUsers, setCrmUserPassword } from "./api";

export default function CrmUsers({ onError }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [editId, setEditId] = useState(null);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async (q) => {
    setLoading(true);
    try {
      setUsers(await listCrmUsers(q));
    } catch (ex) {
      if (ex.status === 401) return onError(ex);
      setErr(ex.message);
    } finally {
      setLoading(false);
    }
  }, [onError]);

  useEffect(() => { load(""); }, [load]);

  const open = (u) => {
    setEditId(u.id);
    setPassword("");
    setShow(false);
    setErr("");
    setMsg("");
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr("");
    setMsg("");
    try {
      const res = await setCrmUserPassword(editId, password);
      setMsg(res.detail);
      setEditId(null);
      setPassword("");
    } catch (ex) {
      if (ex.status === 401) return onError(ex);
      setErr(ex.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="su-card">
      <div className="su-row">
        <h2>CRM users ({users.length})</h2>
        <form className="su-inline" onSubmit={(e) => { e.preventDefault(); load(search.trim()); }}>
          <input aria-label="Search users" placeholder="Search user, email or client ID"
            value={search} onChange={(e) => setSearch(e.target.value)} />
          <button type="submit" className="su-ghost">Search</button>
        </form>
      </div>
      <p className="su-muted">Users with Trellisco CRM access. A new password is saved in Central Master and in this system (as a hash).</p>

      {err && <div className="su-error" role="alert">{err}</div>}
      {msg && <div className="su-notice" role="status">{msg}</div>}

      {loading ? (
        <p className="su-muted">Loading…</p>
      ) : users.length === 0 ? (
        <p className="su-muted">No users with CRM access found.</p>
      ) : (
        <div className="su-table-wrap">
          <table>
            <thead>
              <tr>
                <th>User ID</th><th>Name</th><th>Company</th><th>Client ID</th>
                <th>Role</th><th>Status</th><th />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.username}</td>
                  <td>{u.name || "—"}</td>
                  <td>{u.company || "—"}</td>
                  <td>{u.client_id}</td>
                  <td>{u.user_role}</td>
                  <td>
                    <span className={`su-badge ${u.status === "ACTIVE" ? "on" : "off"}`}>
                      {u.status === "ACTIVE" ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="su-actions">
                    <button className="su-ghost" onClick={() => open(u)}>Change password</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editId && (
        <form className="su-form" onSubmit={save}>
          <div className="su-subhead">
            New password for {users.find((u) => u.id === editId)?.username}
          </div>
          <div className="su-field su-span">
            <label htmlFor="cu-pass">Password</label>
            <input id="cu-pass" type={show ? "text" : "password"} autoComplete="new-password"
              minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          <label className="su-check su-span">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} />
            Show password
          </label>
          <div className="su-span su-actions" style={{ justifyContent: "flex-start" }}>
            <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save password"}</button>
            <button type="button" className="su-ghost" onClick={() => setEditId(null)}>Cancel</button>
          </div>
        </form>
      )}
    </section>
  );
}