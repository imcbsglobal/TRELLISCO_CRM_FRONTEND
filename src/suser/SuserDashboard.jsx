import { useCallback, useEffect, useState } from "react";
import {
  createCompany, deleteCompany, listCompanies, lookupClient, updateCompany,
} from "./api";
import CompanyDetails from "./CompanyDetails";
import CrmUsers from "./CrmUsers";

const EMPTY_FORM = {
  name: "", contact_person: "", email: "", phone: "", address: "",
  username: "", password: "",
};

function Detail({ label, children }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children || "—"}</dd>
    </div>
  );
}

export default function SuserDashboard({ username, onLogout, onUnauthorized }) {
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);

  const [clientId, setClientId] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null); // response from the client lookup
  const [form, setForm] = useState(EMPTY_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [creating, setCreating] = useState(false);

  const [selectedId, setSelectedId] = useState(null); // company shown in the details panel
  const [filter, setFilter] = useState("all"); // all | google | suser

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const handle = useCallback(
    (err) => {
      if (err.status === 401) return onUnauthorized();
      setNotice("");
      setError(err.message);
    },
    [onUnauthorized]
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listCompanies();
      setCompanies(Array.isArray(data) ? data : data.results || []);
    } catch (err) {
      handle(err);
    } finally {
      setLoading(false);
    }
  }, [handle]);

  useEffect(() => { load(); }, [load]);

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const check = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setResult(null);
    setChecking(true);
    try {
      const res = await lookupClient(clientId.trim());
      setResult(res);
      // Start the details form with the customer name from the licence
      if (res.details) setForm({ ...EMPTY_FORM, name: res.details.customer_name || "" });
    } catch (err) {
      handle(err);
    } finally {
      setChecking(false);
    }
  };

  const create = async (e) => {
    e.preventDefault();
    setError("");
    setCreating(true);
    try {
      const created = await createCompany({ client_id: result.details.client_id, ...form });
      setCompanies((c) => [created, ...c]);
      setNotice(
        `${created.name} has been created. Its user ID is ${created.username}.` +
          (created.warning ? `\n${created.warning}` : "")
      );
      setResult(null);
      setClientId("");
      setForm(EMPTY_FORM);
      setShowPassword(false);
    } catch (err) {
      handle(err);
    } finally {
      setCreating(false);
    }
  };

  const toggle = async (c) => {
    try {
      const updated = await updateCompany(c.id, { is_active: !c.is_active });
      setCompanies((list) => list.map((x) => (x.id === c.id ? updated : x)));
    } catch (err) {
      handle(err);
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete ${c.name} and its login? This cannot be undone.`)) return;
    try {
      await deleteCompany(c.id);
      setCompanies((list) => list.filter((x) => x.id !== c.id));
      setSelectedId((id) => (id === c.id ? null : id));
    } catch (err) {
      handle(err);
    }
  };

  const onSaved = (updated) =>
    setCompanies((list) => list.map((x) => (x.id === updated.id ? updated : x)));

  const selected = companies.find((c) => c.id === selectedId);
  const visible = companies.filter((c) => filter === "all" || c.source === filter);
  const activeCount = companies.filter((c) => c.is_active).length;
  const d = result?.details;
  const canCreate = result?.valid && !result?.already_registered;

  return (
    <div className="su-page">
      <header className="su-header">
        <div>
          <h1>Dashboard</h1>
          <span className="su-muted">Signed in as {username}</span>
        </div>
        <button className="su-ghost" onClick={onLogout}>Sign out</button>
      </header>

      <div className="su-stats">
        <div className="su-stat"><strong>{companies.length}</strong><span>Companies</span></div>
        <div className="su-stat"><strong>{activeCount}</strong><span>Active</span></div>
        <div className="su-stat"><strong>{companies.length - activeCount}</strong><span>Inactive</span></div>
      </div>

      <section className="su-card">
        <h2>Create company</h2>
        <p className="su-muted">Enter the client ID to check it before creating the company.</p>

        <form className="su-inline" onSubmit={check}>
          <input
            aria-label="Client ID"
            placeholder="Client ID"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            required
          />
          <button type="submit" disabled={checking}>
            {checking ? "Checking…" : "Check client ID"}
          </button>
        </form>

        {error && <div className="su-error" role="alert">{error}</div>}
        {notice && <div className="su-notice" role="status">{notice}</div>}

        {result && !result.found && (
          <div className="su-error" role="alert">{result.message}</div>
        )}

        {d && (
          <div className="su-result">
            <div className="su-row">
              <h3>{d.customer_name}</h3>
              <span className={`su-badge ${result.valid ? "on" : "off"}`}>
                {result.valid ? "Valid and active" : result.expired ? "Expired" : "Not active"}
              </span>
            </div>

            {!result.valid && <div className="su-error" role="alert">{result.message}</div>}
            {result.already_registered && (
              <div className="su-error" role="alert">
                This client is already registered as a company.
              </div>
            )}

            <dl className="su-dl">
              <Detail label="Client ID">{d.client_id}</Detail>
              <Detail label="Project">{d.project_name}</Detail>
              <Detail label="Package">{d.package}</Detail>
              <Detail label="Modules">{d.modules.join(", ")}</Detail>
              <Detail label="License key">{d.license_key}</Detail>
              <Detail label="Status">{d.status}</Detail>
              <Detail label="Expires on">{d.expiry_date}</Detail>
              <Detail label="Days remaining">{d.remaining_days}</Detail>
              <Detail label="Devices">
                {d.registered_devices ?? 0} / {d.max_devices ?? 0}
              </Detail>
            </dl>

            {canCreate && (
              <form className="su-form" onSubmit={create}>
                <div className="su-subhead">Company details</div>

                <div className="su-field su-span">
                  <label htmlFor="c-name">Company name</label>
                  <input id="c-name" value={form.name} onChange={setField("name")} required />
                </div>
                <div className="su-field">
                  <label htmlFor="c-person">Contact person</label>
                  <input id="c-person" value={form.contact_person} onChange={setField("contact_person")} />
                </div>
                <div className="su-field">
                  <label htmlFor="c-phone">Phone</label>
                  <input id="c-phone" value={form.phone} onChange={setField("phone")} required />
                </div>
                <div className="su-field su-span">
                  <label htmlFor="c-email">Email</label>
                  <input id="c-email" type="email" value={form.email} onChange={setField("email")} required />
                </div>
                <div className="su-field su-span">
                  <label htmlFor="c-addr">Address</label>
                  <textarea id="c-addr" rows={2} value={form.address} onChange={setField("address")} />
                </div>

                <div className="su-subhead">Company login</div>

                <div className="su-field">
                  <label htmlFor="c-user">User ID</label>
                  <input
                    id="c-user"
                    autoComplete="off"
                    value={form.username}
                    onChange={setField("username")}
                    required
                  />
                </div>
                <div className="su-field">
                  <label htmlFor="c-pass">Password</label>
                  <input
                    id="c-pass"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={8}
                    value={form.password}
                    onChange={setField("password")}
                    required
                  />
                </div>
                <label className="su-check su-span">
                  <input
                    type="checkbox"
                    checked={showPassword}
                    onChange={(e) => setShowPassword(e.target.checked)}
                  />
                  Show password
                </label>

                <div className="su-span">
                  <button type="submit" disabled={creating}>
                    {creating ? "Creating…" : "Create company"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </section>

      <section className="su-card">
        <div className="su-row">
          <h2>Companies ({visible.length})</h2>
          <select aria-label="Filter by source" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All companies</option>
            <option value="google">Google auth</option>
            <option value="suser">Created by super admin</option>
          </select>
        </div>

        {loading ? (
          <p className="su-muted">Loading…</p>
        ) : visible.length === 0 ? (
          <p className="su-muted">
            {companies.length === 0
              ? "No companies yet. Check a client ID above to create the first one."
              : "No companies match this filter."}
          </p>
        ) : (
          <div className="su-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Company</th><th>Source</th><th>Client ID</th><th>User ID</th><th>Package</th>
                  <th>Expires</th><th>Status</th><th />
                </tr>
              </thead>
              <tbody>
                {visible.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td>
                      <span className={`su-badge ${c.source === "google" ? "google" : "off"}`}>
                        {c.source === "google" ? "Google auth" : "Super admin"}
                      </span>
                    </td>
                    <td>{c.client_id}</td>
                    <td>{c.username || "—"}</td>
                    <td>{c.package_name || "—"}</td>
                    <td>{c.expiry_date || "—"}</td>
                    <td>
                      <span className={`su-badge ${c.is_active ? "on" : "off"}`}>
                        {c.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="su-actions">
                      <button className="su-ghost" onClick={() => setSelectedId(c.id)}>View</button>
                      <button className="su-ghost" onClick={() => toggle(c)}>
                        {c.is_active ? "Deactivate" : "Activate"}
                      </button>
                      <button className="su-danger" onClick={() => remove(c)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {selected && (
        <CompanyDetails
          company={selected}
          onClose={() => setSelectedId(null)}
          onSaved={onSaved}
          onError={handle}
        />
      )}

      <CrmUsers onError={handle} />
    </div>
  );
}