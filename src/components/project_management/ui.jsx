// Project Management: shared UI (primitives, charts, progress bar, badges, stat card, project picker).
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PRIORITY, STATUS, fmtDate, projectService } from "./api";

// ---------------------------------------------------------------- ui.jsx
export const Badge = ({ map, value }) => {
  const m = map[value] || { label: value || "-", tone: "gray" };
  return <span className={`tag ${m.tone}`}>{m.label}</span>;
};

export const Spinner = () => <span className="spin" role="status" aria-label="Loading" />;
export const Loading = () => <div className="state"><Spinner /></div>;
export const Empty = ({ children = "Nothing here yet." }) => <div className="empty">{children}</div>;
export const ErrorBox = ({ error, onRetry }) => (
  <div className="state error">
    {error?.response?.data?.detail || error?.message || "Could not load data."}
    {onRetry && <div style={{ marginTop: 10 }}><button className="btn sm" onClick={onRetry}>Try again</button></div>}
  </div>
);

/** Handles the three data states in one place. */
export function Async({ state, empty, children }) {
  if (state.loading && !state.data) return <Loading />;
  if (state.error) return <ErrorBox error={state.error} onRetry={state.reload} />;
  const d = state.data;
  if (empty && (Array.isArray(d) ? d.length === 0 : typeof empty === "function" && empty(d))) return <Empty>{typeof empty === "string" ? empty : "Nothing here yet."}</Empty>;
  return children(d);
}

export const PageHeader = ({ title, sub, children }) => {
  // Black rounded badge beside the title (same look as the rest of the dashboard), e.g. "All Projects" -> "AP".
  const mark = String(title).split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="head">
      <div className="head-title">
        <span className="pm-badge" aria-hidden="true">{mark}</span>
        <div><h1>{title}</h1>{sub && <div className="sub">{sub}</div>}</div>
      </div>
      <div className="row">{children}</div>
    </div>
  );
};

export const Field = ({ label, error, children, className = "" }) => (
  <label className={`f ${className}`}>
    <span>{label}</span>
    {children}
    {error && <div className="err">{[].concat(error).join(" ")}</div>}
  </label>
);

export function Modal({ title, onClose, wide, children, footer }) {
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
        {footer && <div className="row" style={{ justifyContent: "flex-end", marginTop: 18 }}>{footer}</div>}
      </div>
    </div>
  );
}

export function Confirm({ title, message, confirmLabel = "Confirm", danger, busy, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={onClose} footer={<>
      <button className="btn" onClick={onClose}>Cancel</button>
      <button className={`btn ${danger ? "danger" : "primary"}`} disabled={busy} onClick={onConfirm}>{confirmLabel}</button>
    </>}>
      <p style={{ margin: 0 }}>{message}</p>
    </Modal>
  );
}

// Minimal self-contained toast. Replace with your app's toast library if you already have one.
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, bad = false) => {
    const id = Math.random();
    setItems((x) => [...x, { id, text, bad }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 4500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">{items.map((t) => <div key={t.id} className={`toast ${t.bad ? "bad" : ""}`}>{t.text}</div>)}</div>
    </ToastCtx.Provider>
  );
}

export const Pager = ({ page, count, size = 20, onPage }) => {
  const pages = Math.max(1, Math.ceil(count / size));
  return (
    <div className="pager">
      <span className="muted small">{count} project{count === 1 ? "" : "s"}</span>
      <div className="row">
        <button className="btn sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <span className="small">Page {page} of {pages}</span>
        <button className="btn sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
};

export const DateRange = ({ start, end }) => <span>{fmtDate(start)} to {fmtDate(end)}</span>;

// ---------------------------------------------------------------- Charts.jsx
const PALETTE = ["#0b0b0f", "#16794a", "#d9a441", "#b42323", "#6b7280", "#8a6bb5", "#c3c7cd"];

/** Horizontal bar list: [{label,count}] */
export function BarList({ rows, color = PALETTE[0] }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  if (!rows.length) return <Empty>No data.</Empty>;
  return (
    <div className="bars">
      {rows.map((r) => (
        <div className="b" key={r.label}>
          <span title={r.label} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.label}</span>
          <div className="bar"><i style={{ width: `${(r.count / max) * 100}%`, background: color }} /></div>
          <span className="small" style={{ textAlign: "right" }}>{r.count}</span>
        </div>
      ))}
    </div>
  );
}

/** SVG donut: [{label,count}] */
export function Donut({ rows }) {
  const total = rows.reduce((s, r) => s + r.count, 0);
  if (!total) return <Empty>No data.</Empty>;
  const R = 44, C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="donut">
      <svg width="120" height="120" viewBox="0 0 120 120" role="img" aria-label="Distribution chart">
        <g transform="rotate(-90 60 60)">
          {rows.map((r, i) => {
            const len = (r.count / total) * C;
            const el = r.count > 0 && (
              <circle key={r.label} cx="60" cy="60" r={R} fill="none" stroke={PALETTE[i % PALETTE.length]}
                strokeWidth="16" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} />
            );
            offset += len;
            return el;
          })}
        </g>
        <text x="60" y="65" textAnchor="middle" fontSize="20" fontWeight="700" fill="currentColor">{total}</text>
      </svg>
      <div className="legend">
        {rows.map((r, i) => <div key={r.label}><i style={{ background: PALETTE[i % PALETTE.length] }} />{r.label}: <b>{r.count}</b></div>)}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- ProjectProgressBar.jsx
export function ProjectProgressBar({ value = 0, showLabel = true }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
      <div className={`bar grow ${v === 100 ? "done" : ""}`} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
        <i style={{ width: `${v}%` }} />
      </div>
      {showLabel && <span className="small" style={{ minWidth: 34, textAlign: "right" }}>{v}%</span>}
    </div>
  );
}

// ---------------------------------------------------------------- ProjectStatusBadge.jsx
export const ProjectStatusBadge = ({ status }) => <Badge map={STATUS} value={status} />;
export const ProjectPriorityBadge = ({ priority }) => <Badge map={PRIORITY} value={priority} />;

// ---------------------------------------------------------------- ProjectCard.jsx
/** Dashboard stat card. */
export function ProjectCard({ label, value, warn }) {
  return (
    <div className={`stat ${warn && value > 0 ? "warn" : ""}`}>
      <b>{value ?? 0}</b>
      <span>{label}</span>
    </div>
  );
}

// ---------------------------------------------------------------- ProjectPicker.jsx
/** "Select a project" step shared by the assignment / progress / timeline pages. Keeps ?project=ID in the URL. */
export function useSelectedProject() {
  const [params, setParams] = useSearchParams();
  const id = params.get("project");
  return [id ? Number(id) : null, (v) => setParams(v ? { project: v } : {}, { replace: true })];
}

export function ProjectPicker({ value, onChange, includeArchived = false }) {
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState("");
  useEffect(() => {
    const t = setTimeout(() => {
      projectService.list({ search, page_size: 50, ordering: "name", ...(includeArchived ? {} : {}) }).then((r) => setRows(r.results)).catch(() => setRows([]));
    }, 250);
    return () => clearTimeout(t);
  }, [search, includeArchived]);

  return (
    <div className="card row" style={{ marginBottom: 18 }}>
      <label className="f" style={{ minWidth: 220 }}><span>Find project</span>
        <input placeholder="Search name or code" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      <label className="f grow" style={{ minWidth: 260 }}><span>Project</span>
        <select value={value || ""} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
          <option value="">Select a project...</option>
          {rows.map((p) => <option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}
          {value && !rows.some((p) => p.id === value) && <option value={value}>Project #{value}</option>}
        </select></label>
    </div>
  );
}