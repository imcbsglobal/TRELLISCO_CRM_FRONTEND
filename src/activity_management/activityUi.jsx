// Module-only helpers. Cards, tables, modals, pager and charts come from ../ceo_section/ui.
import { useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "../ceo_section/ui";
import { activityApi, errorMessage } from "./activityService";

export const BASE = "/dashboard/activity-management";
export const PAGE_SIZE = 20;

// ---------------------------------------------------------------- dates
const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const splitLocal = (iso) => {
  const d = iso ? new Date(iso) : new Date();
  return { date: dayKey(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
};
export const toIso = (date, time) => new Date(`${date}T${time || "00:00"}`).toISOString();
export const fmtDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString(undefined, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";
export const fmtTime = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
export const titleCase = (s) => String(s || "").replace(/_/g, " ").toLowerCase().replace(/(^|\s)\w/g, (m) => m.toUpperCase());

// ---------------------------------------------------------------- data hooks
export function useAsync(fn, deps) {
  const [s, setS] = useState({ data: null, loading: true, error: "" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setS((p) => ({ ...p, loading: true, error: "" }));
    fn()
      .then((data) => live && setS({ data, loading: false, error: "" }))
      .catch((e) => live && setS({ data: null, loading: false, error: errorMessage(e) }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  // any list / dashboard refreshes after a call (or other change) is saved elsewhere on the page
  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    window.addEventListener("am:changed", bump);
    return () => window.removeEventListener("am:changed", bump);
  }, []);
  return { ...s, reload: () => setTick((t) => t + 1) };
}

// /meta/options/: choices, employee lists and the caller's real permissions (`can`).
// Never kept after the request finishes: a cached answer would survive a logout/login (or a permission change)
// and show the previous user's employees and permissions. Components mounted together share one request.
let pending = null;
export const clearActivityOptions = () => { pending = null; };
export function useOptions() {
  return useAsync(() => {
    if (!pending) pending = activityApi.options().finally(() => { pending = null; });
    return pending;
  }, []);
}

export function useSubmit(fn, onDone) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (e) => {
    e?.preventDefault?.();
    setBusy(true);
    setError("");
    try { onDone?.(await fn()); } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };
  return { busy, error, run };
}

// ---------------------------------------------------------------- layout + states
export const Page = ({ title, subtitle, actions, children }) => (
  <>
    <PageHeader title={title} sub={subtitle} actions={actions && <div className="cd-actions">{actions}</div>} />
    {children}
  </>
);

export function Feedback({ loading, error, empty, onRetry }) {
  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (empty) return <EmptyState title={empty} />;
  return null;
}

// Extra gate for pages that need more than view (the route already checks activity_management.view).
export function Guard({ need, children }) {
  const { data, loading, error, reload } = useOptions();
  if (loading || error) return <Feedback loading={loading} error={error} onRetry={reload} />;
  return data.can[need] ? children : <ErrorState message="You do not have access to this page." />;
}

export const Badge = ({ value, label }) =>
  value ? <span className={`cd-pill am-${String(value).toLowerCase().replace(/_/g, "-")}`}>{label || titleCase(value)}</span> : null;

// ---------------------------------------------------------------- form bits
export const Field = ({ label, children, className = "" }) => <label className={className}><span>{label}</span>{children}</label>;

export const Select = ({ value, onChange, options = [], placeholder, ...rest }) => (
  <select className="cd-sel" value={value ?? ""} onChange={onChange} {...rest}>
    {placeholder !== undefined && <option value="">{placeholder}</option>}
    {options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
  </select>
);

export const people = (list = []) => list.map((e) => [e.id, e.name]);

export const emptyNext = () => ({ on: false, ...splitLocal(new Date(Date.now() + 864e5).toISOString()), description: "" });
export const nextPayload = (n) => (n.on && n.date ? { due_at: toIso(n.date, n.time), description: n.description } : undefined);

export function NextFollowUp({ value, onChange }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="cd-span am-next">
      <label className="am-check">
        <input type="checkbox" checked={value.on} onChange={(e) => onChange({ ...value, on: e.target.checked })} />
        <span>Schedule the next follow-up</span>
      </label>
      {value.on && (
        <div className="cd-form">
          <Field label="Date"><input type="date" className="cd-in" required value={value.date} onChange={set("date")} /></Field>
          <Field label="Time"><input type="time" className="cd-in" required value={value.time} onChange={set("time")} /></Field>
          <Field label="Note" className="cd-span"><input className="cd-in" value={value.description} onChange={set("description")} /></Field>
        </div>
      )}
    </div>
  );
}

// search + selects + date range; calls onChange(patch)
export function Filters({ value, onChange, selects = [], dates = true, search = true }) {
  const [text, setText] = useState(value.search || "");
  useEffect(() => {
    const t = setTimeout(() => text !== (value.search || "") && onChange({ search: text }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);
  return (
    <div className="cd-filters">
      {search && <input className="cd-in" placeholder="Search reference, title, lead, phone" aria-label="Search" value={text} onChange={(e) => setText(e.target.value)} />}
      {selects.map((s) => (
        <Select key={s.key} aria-label={s.placeholder} value={value[s.key]} placeholder={s.placeholder} options={s.options}
          onChange={(e) => onChange({ [s.key]: e.target.value })} />
      ))}
      {dates && (
        <>
          <input type="date" className="cd-in am-date" aria-label="From date" value={value.date_from || ""} onChange={(e) => onChange({ date_from: e.target.value })} />
          <input type="date" className="cd-in am-date" aria-label="To date" value={value.date_to || ""} onChange={(e) => onChange({ date_to: e.target.value })} />
        </>
      )}
    </div>
  );
}

export const Timeline = ({ items }) => (
  <ol className="am-timeline">
    {items.map((i) => (
      <li key={i.key}>
        <span className="am-dot" />
        <div>
          <div className="am-timeline__top">
            <Badge value={i.action} />{i.title && <strong>{i.title}</strong>}<time>{fmtDateTime(i.at)}</time>
          </div>
          {i.meta && <p className="am-muted">{i.meta}</p>}
          {i.note && <p>{i.note}</p>}
          {i.reason && <p className="am-muted">Reason: {i.reason}</p>}
        </div>
      </li>
    ))}
  </ol>
);