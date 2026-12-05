import { useCallback, useEffect, useRef, useState } from "react";
import { useDebounced, useLoad } from "../ceo_section/orgApi";
import { teamService } from "./teamApi";

// Toast: const [toast, notify] = useNotice(); render {toast}; notify("Saved") or notify("Failed", true)
export function useNotice() {
  const [n, setN] = useState(null);
  const timer = useRef(null);
  const notify = useCallback((text, bad = false) => {
    clearTimeout(timer.current);
    setN({ text, bad });
    timer.current = setTimeout(() => setN(null), 5000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const node = n && <div className={`cd-msg cd-toast ${n.bad ? "bad" : "ok"}`} role={n.bad ? "alert" : "status"}>{n.text}</div>;
  return [node, notify];
}

export function TeamSelect({ value, onChange, allowEmpty = false, emptyLabel = "All teams", onlyActive = false }) {
  const { data, loading } = useLoad(
    () => teamService.list({ page_size: 100, ordering: "name", status: onlyActive ? "ACTIVE" : "" }), [onlyActive]);
  const rows = data?.results || [];
  return (
    <select className="cd-sel" aria-label="Team" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{allowEmpty ? emptyLabel : loading ? "Loading teams…" : "Select a team…"}</option>
      {rows.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.code}){t.status === "INACTIVE" ? " - inactive" : ""}</option>)}
    </select>
  );
}

// Searchable list of eligible employees. purpose: "leader" | "member". value: array of employee ids.
export function EmployeePicker({ purpose, team, value, onChange, multi = true, reloadKey = 0 }) {
  const [search, setSearch] = useState("");
  const q = useDebounced(search);
  const { data, error, loading } = useLoad(() => teamService.eligible({ purpose, team, search: q }), [purpose, team, q, reloadKey]);
  const rows = data?.results || [];
  const toggle = (id) => onChange(multi ? (value.includes(id) ? value.filter((x) => x !== id) : [...value, id]) : [id]);
  return (
    <div style={{ display: "grid", gap: 8 }}>
      <input className="cd-in" aria-label="Search employees" placeholder="Search name, email, ID…" value={search} onChange={(e) => setSearch(e.target.value)} />
      {error ? <div className="cd-msg bad" role="alert">{error}</div> : (
        <div className="cd-pick">
          {loading && !rows.length ? <p className="cd-state">Loading…</p> : !rows.length ? <p className="cd-state">No eligible users found.</p> : rows.map((e) => (
            <label key={e.id} className="cd-pick-row">
              <input type={multi ? "checkbox" : "radio"} name={`pick-${purpose}`} checked={value.includes(e.id)} onChange={() => toggle(e.id)} />
              <span>
                <strong>{e.name}</strong> <small>{e.employee_id}</small><br />
                <small>{[e.role?.name, e.designation, e.department].filter(Boolean).join(" · ") || "—"}</small>
              </span>
            </label>
          ))}
        </div>
      )}
      {value.length > 0 && (
        <div className="cd-actions">
          <small className="cd-sub">{value.length} selected</small>
          <button type="button" className="cd-btn ghost sm" onClick={() => onChange([])}>Clear selection</button>
        </div>
      )}
    </div>
  );
}

export const fieldErrors = (ex) => {
  const d = ex && ex.data && typeof ex.data === "object" && !Array.isArray(ex.data) ? ex.data : {};
  const out = {};
  Object.entries(d).forEach(([k, v]) => { out[k] = [].concat(v).map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" "); });
  return out;
};