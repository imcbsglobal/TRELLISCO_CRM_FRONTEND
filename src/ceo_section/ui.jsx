import { useEffect } from "react";
import { Icon } from "./icons";

// Closes a popup on outside click or Escape.
export function useDismiss(ref, onClose, active = true) {
  useEffect(() => {
    if (!active) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [ref, onClose, active]);
}

export function PageHeader({ title, sub, actions, badge }) {
  // Black rounded badge beside the title, e.g. "All Users" -> "AU".
  const mark = badge || String(title).split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className="cd-page-head">
      <div className="cd-title">
        <span className="cd-badge" aria-hidden="true">{mark}</span>
        <div>
          <h1>{title}</h1>
          {sub && <p className="cd-sub">{sub}</p>}
        </div>
      </div>
      {actions && <div className="cd-page-actions">{actions}</div>}
    </div>
  );
}

export function Card({ title, children, className = "" }) {
  return (
    <section className={`cd-card ${className}`}>
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}

export function StatCard({ label, value, icon = "users" }) {
  return (
    <div className="cd-card cd-kpi">
      <span className="cd-kpi-ico"><Icon name={icon} size={22} /></span>
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

export function StatusPill({ state }) {
  const text = state ? state.charAt(0) + state.slice(1).toLowerCase() : "";
  return <span className={`cd-pill ${state}`}>{text}</span>;
}

export function LoadingState({ text = "Loading…" }) {
  return <p className="cd-state" role="status">{text}</p>;
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="cd-msg bad" role="alert">
      <span>{message}</span>
      {onRetry && <button type="button" className="cd-btn ghost sm" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function EmptyState({ title, hint, action }) {
  return (
    <div className="cd-empty">
      <strong>{title}</strong>
      {hint && <p>{hint}</p>}
      {action}
    </div>
  );
}

// columns: [{ header, key?, render?(row) }]
export function DataTable({ columns, rows, rowKey = "id" }) {
  return (
    <div className="cd-wrap">
      <table className="cd-table">
        <thead>
          <tr>{columns.map((c, i) => <th key={i}>{c.header}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, n) => (
            <tr key={typeof rowKey === "function" ? rowKey(r, n) : r[rowKey] ?? n}>
              {columns.map((c, i) => <td key={i}>{c.render ? c.render(r) : r[c.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ page, count, pageSize = 20, onPage, noun = "records" }) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  return (
    <div className="cd-pager">
      <button type="button" className="cd-btn ghost sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span>Page {page} of {pages} · {count} {noun}</span>
      <button type="button" className="cd-btn ghost sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}

export function Modal({ title, onClose, children, wide = false }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="cd-modal" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`cd-card cd-modal-box${wide ? " wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmLabel = "Confirm", danger = false, busy = false, onConfirm, onCancel }) {
  return (
    <Modal title={title} onClose={busy ? () => {} : onCancel}>
      <p className="cd-sub" style={{ margin: 0 }}>{message}</p>
      <div className="cd-actions">
        <button type="button" className={`cd-btn ${danger ? "danger" : ""}`} onClick={onConfirm} disabled={busy}>
          {busy ? "Working…" : confirmLabel}
        </button>
        <button type="button" className="cd-btn ghost" onClick={onCancel} disabled={busy}>Cancel</button>
      </div>
    </Modal>
  );
}

// rows: [{ name, count }]
export function BarList({ rows }) {
  if (!rows.length) return <EmptyState title="No data yet" />;
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="cd-bars">
      {rows.map((r) => (
        <div className="cd-bar-row" key={r.name}>
          <span title={r.name}>{r.name}</span>
          <div className="cd-bar-track"><div className="cd-bar-fill" style={{ width: `${(r.count / max) * 100}%` }} /></div>
          <b>{r.count}</b>
        </div>
      ))}
    </div>
  );
}

// rows: [{ label, value }]. Every bar carries its number, so colour is not the only signal.
export function ColumnChart({ rows, title }) {
  if (!rows.length || rows.every((r) => !r.value)) return <EmptyState title="No data yet" />;
  const W = 560, H = 190, top = 22, bottom = 28;
  const max = Math.max(1, ...rows.map((r) => r.value));
  const slot = W / rows.length;
  const bw = Math.min(44, slot * 0.6);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="cd-chart" role="img" aria-label={title}>
      <line x1="0" x2={W} y1={H - bottom} y2={H - bottom} className="cd-base" />
      {rows.map((r, i) => {
        const h = ((H - top - bottom) * r.value) / max;
        const x = slot * i + (slot - bw) / 2;
        const y = H - bottom - h;
        return (
          <g key={`${r.label}-${i}`}>
            <rect x={x} y={y} width={bw} height={Math.max(h, r.value ? 2 : 0)} rx="3" className="cd-col" />
            {r.value > 0 && <text x={x + bw / 2} y={y - 6} textAnchor="middle" className="cd-col-v">{r.value}</text>}
            <text x={x + bw / 2} y={H - 9} textAnchor="middle" className="cd-col-l">{r.label}</text>
          </g>
        );
      })}
    </svg>
  );
}