import { Fragment, useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { targetService } from "./targetService";
import {
  TYPES, ROLE_LABEL, endOf, fmtDate, initials, money, num, pct, pretty, short, toneOf, useTargets,
} from "./TargetsContext";

// ---------- small building blocks ----------
export const Skeleton = ({ rows = 3, h = 18 }) => (
  <div className="tm2-skel-wrap" aria-hidden="true">
    {Array.from({ length: rows }, (_, i) => <div key={i} className="tm2-skel" style={{ height: h, width: `${100 - i * 9}%` }} />)}
  </div>
);

export const EmptyState = ({ title, children, action }) => (
  <div className="cd-card tm2-empty">
    <h3>{title}</h3>
    {children && <p>{children}</p>}
    {action}
  </div>
);

export const ErrorState = ({ message, onRetry }) => (
  <div className="cd-msg bad" role="alert">
    <span>{message}</span>
    {onRetry && <button type="button" className="cd-btn ghost sm" onClick={onRetry}>Try again</button>}
  </div>
);

export const Avatar = ({ name }) => <span className="tm2-av" aria-hidden="true">{initials(name)}</span>;

export function Toasts() {
  const { toasts, dismiss } = useTargets();
  return (
    <div className="tm2-toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`tm2-toast ${t.kind}`} onClick={() => dismiss(t.id)}>{t.message}</div>
      ))}
    </div>
  );
}

export function PeriodSelector() {
  const { type, setType, periods, period, setPeriodKey } = useTargets();
  return (
    <div className="tm2-period">
      <select className="cd-sel" aria-label="Period type" value={type} onChange={(e) => setType(e.target.value)}>
        {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <select className="cd-sel" aria-label="Period" value={period?.key || ""} onChange={(e) => setPeriodKey(e.target.value)}>
        {periods.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
      </select>
    </div>
  );
}

export const StatCard = ({ label, value, sub, tone }) => (
  <div className={`cd-card cd-kpi tm2-stat ${tone || ""}`}>
    <span>{label}</span>
    <strong>{value}</strong>
    {sub && <small className="tm-hint">{sub}</small>}
  </div>
);

export const StageTile = ({ label, value, count, tone }) => (
  <div className={`tm2-tile ${tone}`}>
    <span>{label}</span>
    <strong>{value}</strong>
    <small>{count === undefined ? "" : `${count} deal${count === 1 ? "" : "s"}`}</small>
  </div>
);

// red below 50%, amber 50-99%, green from 100%
export function ProgressBar({ value, label = "Attainment" }) {
  const v = num(value);
  return (
    <div className="tm2-bar">
      <div className="tm-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v)}>
        <div className={`tm-fill ${toneOf(v)}`} style={{ width: `${Math.min(100, Math.max(v, 0))}%` }} />
      </div>
      <small>{pct(v)}</small>
    </div>
  );
}

export function ProgressRing({ value, size = 190, stroke = 16 }) {
  const v = num(value);
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  return (
    <div className="tm2-ring" style={{ width: size, height: size }} role="img" aria-label={`${pct(v)} of target achieved`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--tint)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          className={`tm2-ring-arc ${toneOf(v)}`} strokeDasharray={circ}
          strokeDashoffset={circ * (1 - Math.min(100, Math.max(v, 0)) / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div className="tm2-ring-label"><strong>{pct(v)}</strong><span>attained</span></div>
    </div>
  );
}

export const fmtCount = (v) => String(Math.round(v * 100) / 100);

// amount is null when the parent has no amount (count-only target)
export const UnallocatedBadge = ({ amount, count }) => {
  const over = [amount !== null && amount < -0.005 && money(-amount), count < -0.005 && `${fmtCount(-count)} count`].filter(Boolean);
  const left = [amount !== null && money(Math.max(amount, 0)), `${fmtCount(Math.max(count, 0))} count`].filter(Boolean);
  return (
    <span className={`tm2-badge ${over.length ? "over" : ""}`} role="status">
      {over.length ? `Over by ${over.join(" and ")}` : `Unallocated ${left.join(" · ")}`}
    </span>
  );
};

const StagePill = ({ stage }) => <span className={`tm2-stage ${String(stage).toLowerCase()}`}>{pretty(stage)}</span>;

export function DealsTable({ rows, loading, empty = "No deals." }) {
  if (loading) return <Skeleton rows={3} />;
  if (!rows?.length) return <p className="cd-state">{empty}</p>;
  return (
    <div className="cd-wrap">
      <table className="cd-table">
        <thead><tr><th>Deal</th><th>Value</th><th>Stage</th><th>Close date</th></tr></thead>
        <tbody>
          {rows.map((d) => (
            <tr key={d.id}><td>{d.name}</td><td>{money(d.value)}</td><td><StagePill stage={d.stage} /></td><td>{fmtDate(d.close_date)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------- charts / lists ----------
export function TargetVsAchievedChart({ data }) {
  return (
    <div className="tm2-chart">
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="name" interval={0} tick={{ fontSize: 12 }} tickFormatter={(n) => (n.length > 12 ? `${n.slice(0, 11)}…` : n)} />
          <YAxis tickFormatter={short} width={58} tick={{ fontSize: 12 }} />
          <Tooltip formatter={(v) => money(v)} />
          <Legend />
          <Bar dataKey="target" name="Target" fill="#c5d3cb" radius={[4, 4, 0, 0]} />
          <Bar dataKey="achieved" name="Achieved" fill="var(--leaf)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Leaderboard({ rows }) {
  if (!rows.length) return <p className="cd-state">No attainment to rank yet.</p>;
  return (
    <ol className="tm2-lb">
      {rows.map((r, i) => (
        <li key={r.id}>
          <span className="tm2-rank">{i + 1}</span>
          <Avatar name={r.name} />
          <div className="tm2-lb-main"><b>{r.name}</b><ProgressBar value={r.pct} label={`${r.name} attainment`} /></div>
        </li>
      ))}
    </ol>
  );
}

// ---------- Team Targets table ----------
const COLS = [["name", "Employee"], ["role", "Role"], ["target", "Target"], ["achieved", "Achieved"],
  ["pending", "Pending"], ["pct", "Attainment"], ["gap", "Gap to target"]];

export function TargetTable({ rows, total, sort, onSort, onRow }) {
  return (
    <div className="cd-wrap">
      <table className="cd-table tm2-team">
        <thead>
          <tr>
            {COLS.map(([k, l]) => (
              <th key={k} aria-sort={sort.key === k ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                <button type="button" className="tm2-th" onClick={() => onSort(k)}>
                  {l}{sort.key === k ? (sort.dir === "asc" ? " ▲" : " ▼") : ""}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="tm2-click" tabIndex={0} onClick={() => onRow(r)}
              onKeyDown={(e) => { if (e.key === "Enter") onRow(r); }}>
              <td><span className="tm2-who"><Avatar name={r.name} />{r.name}</span></td>
              <td>{ROLE_LABEL[r.role] || "—"}</td>
              <td>{money(r.target)}</td><td>{money(r.achieved)}</td><td>{money(r.pending)}</td>
              <td><ProgressBar value={r.pct} label={`${r.name} attainment`} /></td>
              <td>{money(r.gap)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={2}>Total</td>
            <td>{money(total.target)}</td><td>{money(total.achieved)}</td><td>{money(total.pending)}</td>
            <td><ProgressBar value={total.pct} label="Total attainment" /></td><td>{money(total.gap)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

// ---------- Set Targets row (+ the staff under a team lead when expanded) ----------
export function TargetInputRow({ c, reportsTo, amount, count, onAmount, onCount, dirty, expanded, onToggle, subs, disabled, noAmount }) {
  const allocA = subs.reduce((s, x) => s + num(x.target_amount), 0);
  const allocV = subs.reduce((s, x) => s + num(x.target), 0);
  const status = dirty ? ["IN_PROGRESS", "Edited"] : c.child ? [c.status, pretty(c.status)] : ["DRAFT", "Not set"];
  const both = (a, v) => (
    <>{noAmount ? null : money(a)}<small className="tm-cell-sub">{fmtCount(v)} count</small></>
  );
  return (
    <Fragment>
      <tr>
        <td>
          <span className="tm2-who">
            {subs.length > 0
              ? <button type="button" className="tm2-chev" aria-expanded={expanded} aria-label={`${expanded ? "Hide" : "Show"} ${c.name}'s team`} onClick={onToggle}>{expanded ? "▾" : "▸"}</button>
              : <span className="tm2-chev" />}
            <Avatar name={c.name} />{c.name}
          </span>
        </td>
        <td>{ROLE_LABEL[c.role] || "—"}</td>
        <td>{reportsTo}</td>
        <td>
          <input className="cd-in tm2-cnt" type="number" min="0" step="0.01" inputMode="decimal" disabled={disabled}
            aria-label={`Target count for ${c.name}`} value={count} onChange={(e) => onCount(e.target.value)} />
        </td>
        <td>
          <input className="cd-in tm2-amt" type="number" min="0" step="0.01" inputMode="decimal" disabled={disabled || noAmount}
            aria-label={`Target amount for ${c.name}`} value={amount} onChange={(e) => onAmount(e.target.value)} />
        </td>
        <td>{c.child ? both(allocA, allocV) : "—"}</td>
        <td>{c.child ? both(Math.max(c.savedAmount - allocA, 0), Math.max(c.savedCount - allocV, 0)) : "—"}</td>
        <td><span className={`tm-pill ${status[0]}`}>{status[1]}</span></td>
      </tr>
      {expanded && subs.map((s) => (
        <tr key={s.id} className="tm2-sub">
          <td><span className="tm2-who tm2-indent"><Avatar name={s.employee} />{s.employee}</span></td>
          <td>{ROLE_LABEL[s.role] || "—"}</td><td>{c.name}</td><td>{fmtCount(num(s.target))}</td>
          <td>{noAmount ? "—" : money(s.target_amount)}</td><td>—</td><td>—</td>
          <td><span className={`tm-pill ${s.status}`}>{pretty(s.status)}</span></td>
        </tr>
      ))}
    </Fragment>
  );
}

// ---------- Employee detail drawer ----------
export function EmployeeDrawer({ row, onClose }) {
  const { notify } = useTargets();
  const [tab, setTab] = useState("won");
  const [deals, setDeals] = useState(null);
  const [hist, setHist] = useState(null);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    let live = true;
    setDeals(null); setHist(null); setTab("won");
    targetService.deals(row.id).then((d) => live && setDeals(d))
      .catch((e) => { if (live) { setDeals({ won: [], open: [], error: e.message }); notify(e.message, "bad"); } });
    targetService.history(row.id).then((h) => live && setHist(Array.isArray(h) ? h : []))
      .catch((e) => { if (live) { setHist([]); notify(e.message, "bad"); } });
    return () => { live = false; };
  }, [row.id, notify]);

  const history = (hist || []).filter((h) => h.after && "target_amount" in h.after
    && (h.action === "CREATED" || h.before?.target_amount !== h.after.target_amount));
  const tabs = [["won", "Won deals"], ["open", "Open deals"], ["history", "Target history"]];

  return (
    <>
      <div className="tm2-scrim" onClick={onClose} />
      <aside className="tm2-drawer" role="dialog" aria-modal="true" aria-label={`${row.name} details`}>
        <div className="tm2-drawer-head">
          <Avatar name={row.name} />
          <div>
            <h2>{row.name}</h2>
            <p className="cd-sub">{ROLE_LABEL[row.role] || "—"} · Reports to {row.reportsTo || "—"}</p>
          </div>
          <button type="button" className="cd-btn ghost sm" onClick={onClose} aria-label="Close details">Close</button>
        </div>
        <div className="tm2-drawer-cards">
          <StatCard label="Target" value={money(row.target)} />
          <StatCard label="Achieved" value={money(row.achieved)} />
          <StatCard label="Pending" value={money(row.pending)} />
          <StatCard label="Attainment" value={pct(row.pct)} tone={toneOf(row.pct)} />
        </div>
        <div className="tm2-tabs" role="tablist">
          {tabs.map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        {tab === "won" && <DealsTable rows={deals?.won} loading={!deals} empty={deals?.error || "No won deals in this period."} />}
        {tab === "open" && <DealsTable rows={deals?.open} loading={!deals} empty={deals?.error || "No open deals closing in this period."} />}
        {tab === "history" && (!hist ? <Skeleton rows={3} /> : !history.length ? <p className="cd-state">No amount changes yet.</p> : (
          <div className="cd-wrap">
            <table className="cd-table">
              <thead><tr><th>Changed</th><th>Old amount</th><th>New amount</th><th>Changed by</th></tr></thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id}>
                    <td>{fmtDate(String(h.changed_at).slice(0, 10))}</td>
                    <td>{money(h.before?.target_amount)}</td><td>{money(h.after.target_amount)}</td><td>{h.changed_by_name || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </aside>
    </>
  );
}

// ---------- Create / edit period (a period = the company-level target for a date range) ----------
const fieldErr = (data, k) => [data?.[k]].flat().filter(Boolean).join(" ");

export function PeriodModal({ row, onClose }) {
  const { serverPeriods, notify, refresh, goTo } = useTargets();
  const editing = !!row;
  const [types, setTypes] = useState([]);
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState({});
  const [f, setF] = useState(() => editing
    ? { name: row.name, type: row.period || "MONTHLY", start: row.start_date, end: row.end_date, amount: row.target_amount ?? "", typeId: "", count: "" }
    : { name: "", type: "MONTHLY", start: "", end: "", amount: "", typeId: "", count: "1" });

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape" && !busy) onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  useEffect(() => {
    if (editing) return;
    targetService.targetTypes().then((d) => {
      const list = (Array.isArray(d) ? d : d?.results || []).filter((t) => t.is_active);
      setTypes(list);
      setF((o) => ({ ...o, typeId: o.typeId || String(list[0]?.id || "") }));
    }).catch((e) => notify(e.message, "bad"));
  }, [editing, notify]);

  const set = (k, v) => setF((o) => {
    const n = { ...o, [k]: v };
    if ((k === "type" || k === "start") && n.type !== "CUSTOM" && n.start) n.end = endOf(n.type, n.start);
    return n;
  });

  const validate = () => {
    const e = {};
    if (!f.name.trim()) e.name = "Enter a name.";
    if (!f.start) e.start_date = "Pick a start date.";
    else if (f.type !== "CUSTOM" && f.start.slice(8) !== "01") e.start_date = "Must start on the 1st of a month.";
    if (!f.end) e.end_date = "Pick an end date.";
    else if (f.start && f.end < f.start) e.end_date = "End must be on or after the start date.";
    if (!(num(f.amount) > 0)) e.target_amount = "Enter an amount above zero.";
    if (!editing) {
      if (!f.typeId) e.target_type = "Select a target type.";
      if (!(num(f.count) > 0)) e.target_value = "Count must be above zero.";
    }
    if (f.start && f.end && !e.start_date && !e.end_date) {
      const clash = serverPeriods.find((p) => p.level === "ORGANIZATION" && p.period === f.type
        && p.start_date <= f.end && p.end_date >= f.start
        && !(editing && p.start_date === row.start_date && p.end_date === row.end_date));
      if (clash) e.start_date = `Overlaps an existing ${pretty(f.type)} period (${fmtDate(clash.start_date)} – ${fmtDate(clash.end_date)}).`;
    }
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = validate();
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const body = { name: f.name.trim(), period: f.type, start_date: f.start, end_date: f.end, target_amount: f.amount };
      if (editing) {
        await targetService.update(row.id, body);
      } else {
        const made = await targetService.create({ ...body, target_type: Number(f.typeId), level: "ORGANIZATION", target_value: f.count, priority: "MEDIUM" });
        await targetService.activate(made.id);   // drafts are not tracked or shown, so go live straight away
      }
      goTo(f.type, f.start, f.end);
      refresh();
      notify(editing ? "Period updated." : "Period created.");
      onClose();
    } catch (err) {
      const d = err.data && typeof err.data === "object" && !Array.isArray(err.data) ? err.data : {};
      setErrs({ ...d, _: [d.non_field_errors, d.detail, Array.isArray(err.data) ? err.data : null].flat().filter(Boolean).join(" ") || (Object.keys(d).length ? "" : err.message) });
      notify(err.message, "bad");
    } finally {
      setBusy(false);
    }
  };

  const typeOptions = [...TYPES, ["CUSTOM", "Custom range"], ...(f.type === "HALF_YEARLY" ? [["HALF_YEARLY", "Half year"]] : [])];
  const E = ({ k }) => (fieldErr(errs, k) ? <span className="err">{fieldErr(errs, k)}</span> : null);

  return (
    <div className="cd-modal" onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="cd-card cd-modal-box" role="dialog" aria-modal="true" aria-label={editing ? "Edit period" : "New period"}>
        <h2>{editing ? "Edit period" : "New period"}</h2>
        <form className="cd-form" onSubmit={submit} noValidate>
          {errs._ && <div className="cd-msg bad cd-span" role="alert">{errs._}</div>}
          <label className="cd-span">Name
            <input className="cd-in" value={f.name} placeholder="e.g. Q4 2026 sales target" onChange={(e) => set("name", e.target.value)} />
            <E k="name" />
          </label>
          <label>Period type
            <select className="cd-sel" value={f.type} onChange={(e) => set("type", e.target.value)}>
              {typeOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <E k="period" />
          </label>
          <label>Company target amount
            <input className="cd-in" type="number" min="0" step="0.01" inputMode="decimal" value={f.amount} onChange={(e) => set("amount", e.target.value)} />
            <E k="target_amount" />
          </label>
          <label>Start date
            <input className="cd-in" type="date" value={f.start} onChange={(e) => set("start", e.target.value)} />
            <E k="start_date" />
          </label>
          <label>End date {f.type !== "CUSTOM" && <span className="tm-hint">(filled from the type)</span>}
            <input className="cd-in" type="date" value={f.end} readOnly={f.type !== "CUSTOM"} onChange={(e) => set("end", e.target.value)} />
            <E k="end_date" />
          </label>
          {!editing && (
            <>
              <label>Target type
                <select className="cd-sel" value={f.typeId} onChange={(e) => set("typeId", e.target.value)}>
                  <option value="">Select type</option>
                  {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                {types.length === 0 && <span className="tm-hint">No target types yet. Create one on the Target management page.</span>}
                <E k="target_type" />
              </label>
              <label>Company target count <span className="tm-hint">(for the target type)</span>
                <input className="cd-in" type="number" min="0.01" step="0.01" value={f.count} onChange={(e) => set("count", e.target.value)} />
                <E k="target_value" />
              </label>
            </>
          )}
          <div className="cd-actions cd-span">
            <button className="cd-btn" disabled={busy}>{busy ? "Saving…" : editing ? "Save period" : "Create period"}</button>
            <button type="button" className="cd-btn ghost" onClick={onClose} disabled={busy}>Cancel</button>
          </div>
        </form>
      </div>
    </div>
  );
}