import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ChevronLeft, Download, Printer, RotateCcw, Search } from "lucide-react";
import { EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from "../ceo_section/ui";
import "./ReportsAnalytics.scss";
import ReportsAssistant from "./ReportsAssistant";
import { downloadReport, getEmployee, getMeta, getReport } from "./reportsApi";
import { BASE, employeePath, groupOf, pathFor } from "./reportRoutes";

// Where a record opens from a table. These go to the list pages from your menu; point them at detail routes if you have them.
const RECORD_ROUTES = {
  lead: () => "/dashboard/lead-management/leads",
  activity: () => "/dashboard/activity-management/activities",
  "follow-up": () => "/dashboard/activity-management/followups/today",
  target: () => "/dashboard/target-management",
};

const PERIOD_KEYS = ["period", "year", "month", "quarter", "half", "date_from", "date_to"];
const SCOPE_KEYS = ["department", "team", "employee", "project"];
const CARRY = [...PERIOD_KEYS, ...SCOPE_KEYS]; // kept when a chart or tile opens another report

const FIELDS = {
  department: ["Department", "departments"],
  team: ["Team", "teams"],
  employee: ["Employee", "employees"],
  project: ["Project", "projects"],
  source: ["Lead source", "sources"],
  status: ["Status", "status"],
  activity_type: ["Activity type", "activity_types"],
  target_type: ["Target type", "target_types"],
};
const LEAD_FILTERS = ["department", "team", "employee", "project", "source"];
const WORK_FILTERS = ["department", "team", "employee", "project", "activity_type", "status"];
const SHOW = {
  dashboard: SCOPE_KEYS,
  leads: [...LEAD_FILTERS, "status"],
  "lead-sources": LEAD_FILTERS,
  "lead-conversion": LEAD_FILTERS,
  "lost-leads": LEAD_FILTERS,
  employees: SCOPE_KEYS,
  employee: ["project"],
  teams: ["department", "team"],
  projects: ["department", "employee", "project"],
  activities: WORK_FILTERS,
  "follow-ups": WORK_FILTERS,
  targets: [...SCOPE_KEYS, "target_type", "status"],
  "user-activity": ["department", "employee"],
  custom: [...LEAD_FILTERS],
  analysis: SCOPE_KEYS,
};
const ACTIVITY_STATUS = [["PENDING", "Pending"], ["IN_PROGRESS", "In progress"], ["COMPLETED", "Completed"], ["CANCELLED", "Cancelled"]];
const FOLLOWUP_STATUS = [["PENDING", "Pending"], ["RESCHEDULED", "Rescheduled"], ["COMPLETED", "Completed"], ["CANCELLED", "Cancelled"],
  ["UPCOMING", "Upcoming"], ["DUE_TODAY", "Due today"], ["OVERDUE", "Overdue"]];
const PERIODS = [["", "All dates"], ["monthly", "Monthly"], ["quarterly", "Quarterly"], ["half_yearly", "Half-yearly"], ["yearly", "Yearly"], ["custom", "Custom range"]];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const GROUPS = {
  leads: ["status", "source", "priority", "lost_reason", "project", "employee", "team", "month"],
  activities: ["status", "type", "priority", "employee", "project", "month"],
  "follow-ups": ["status", "type", "priority", "employee", "project", "month"],
};
const PALETTE = ["#1f5a43", "#c9822b", "#2f7f9d", "#a12a2a", "#7a8f3a", "#6b5b95", "#4d5d57"];

const fmt = (v, type) => {
  if (v === null || v === undefined || v === "") return "—";
  if (type === "percent") return `${Number(v).toLocaleString(undefined, { maximumFractionDigits: 1 })}%`;
  if (typeof v === "number") return v.toLocaleString(undefined, { maximumFractionDigits: 2 });
  return String(v);
};

function optionsFor(key, category, meta) {
  const f = meta?.filters || {};
  if (key === "status") {
    if (category === "activities") return ACTIVITY_STATUS.map(([id, name]) => ({ id, name }));
    if (category === "follow-ups") return FOLLOWUP_STATUS.map(([id, name]) => ({ id, name }));
    if (category === "targets") return f.target_statuses || [];
    return f.lead_statuses || [];
  }
  return f[FIELDS[key][1]] || [];
}

// ---------------------------------------------------------------- charts (plain SVG / CSS, no chart library)
function Legend({ series }) {
  if (series.length < 2) return null;
  return (
    <ul className="ra-legend">
      {series.map((s, i) => (
        <li key={s.name}><span className="ra-swatch" style={{ background: PALETTE[i % PALETTE.length] }} />{s.name}</li>
      ))}
    </ul>
  );
}

function BarChart({ chart, onDrill }) {
  const max = Math.max(1, ...chart.series.flatMap((s) => s.values));
  return (
    <div>
      <Legend series={chart.series} />
      <ul className="ra-bars">
        {chart.labels.map((label, i) => {
          const d = chart.drills?.[i];
          const body = (
            <>
              <span className="ra-bar-label" title={label}>{label}</span>
              <span className="ra-bar-tracks">
                {chart.series.map((s, k) => (
                  <span key={s.name} className="ra-bar-line">
                    <span className="ra-bar" style={{ width: `${(s.values[i] / max) * 100}%`, background: PALETTE[k % PALETTE.length] }} />
                    <span className="ra-bar-value">{fmt(s.values[i])}</span>
                  </span>
                ))}
              </span>
            </>
          );
          return (
            <li key={`${label}-${i}`}>
              {d ? <button type="button" className="ra-bar-row is-link" onClick={() => onDrill(d)}>{body}</button> : <div className="ra-bar-row">{body}</div>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function LineChart({ chart }) {
  const W = 640, H = 220, L = 38, R = 12, T = 12, B = 30;
  const n = chart.labels.length;
  const max = Math.max(1, ...chart.series.flatMap((s) => s.values));
  const x = (i) => L + (n <= 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const y = (v) => T + (1 - v / max) * (H - T - B);
  const step = Math.max(1, Math.ceil(n / 7));
  return (
    <div>
      <Legend series={chart.series} />
      <svg viewBox={`0 0 ${W} ${H}`} className="ra-line" role="img" aria-label={chart.title}>
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(max * t)} y2={y(max * t)} className="ra-grid" />
            <text x={L - 6} y={y(max * t) + 4} textAnchor="end" className="ra-axis">{Math.round(max * t)}</text>
          </g>
        ))}
        {chart.labels.map((l, i) => (i % step === 0 ? <text key={l + i} x={x(i)} y={H - 8} textAnchor="middle" className="ra-axis">{l}</text> : null))}
        {chart.series.map((s, k) => (
          <g key={s.name} stroke={PALETTE[k % PALETTE.length]} fill={PALETTE[k % PALETTE.length]}>
            <polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" strokeWidth="2" strokeLinejoin="round" />
            {s.values.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r="3" stroke="none"><title>{`${s.name}, ${chart.labels[i]}: ${v}`}</title></circle>
            ))}
          </g>
        ))}
      </svg>
    </div>
  );
}

function Donut({ chart, onDrill }) {
  const values = chart.series[0]?.values || [];
  const total = values.reduce((a, b) => a + b, 0);
  let acc = 0;
  return (
    <div className="ra-donut">
      <svg viewBox="0 0 42 42" role="img" aria-label={chart.title}>
        <circle cx="21" cy="21" r="15.915" className="ra-ring" />
        {values.map((v, i) => {
          const share = (v / total) * 100;
          const seg = <circle key={i} cx="21" cy="21" r="15.915" fill="none" stroke={PALETTE[i % PALETTE.length]} strokeWidth="6"
            strokeDasharray={`${share} ${100 - share}`} strokeDashoffset={25 - acc} />;
          acc += share;
          return seg;
        })}
        <text x="21" y="22.5" textAnchor="middle" className="ra-donut-total">{total.toLocaleString()}</text>
      </svg>
      <ul className="ra-donut-legend">
        {chart.labels.map((l, i) => {
          const d = chart.drills?.[i];
          const body = (<><span className="ra-swatch" style={{ background: PALETTE[i % PALETTE.length] }} /><span className="ra-grow">{l}</span><strong>{values[i].toLocaleString()}</strong><span className="ra-muted">{Math.round((values[i] / total) * 100)}%</span></>);
          return <li key={l + i}>{d ? <button type="button" className="is-link" onClick={() => onDrill(d)}>{body}</button> : <div>{body}</div>}</li>;
        })}
      </ul>
    </div>
  );
}

function ChartCard({ chart, onDrill }) {
  const empty = !chart.labels.length || chart.series.every((s) => s.values.every((v) => !v));
  return (
    <section className="cd-card">
      <h2>{chart.title}</h2>
      {empty ? <EmptyState title="Nothing to show for these filters" />
        : chart.type === "line" ? <LineChart chart={chart} />
        : chart.type === "donut" ? <Donut chart={chart} onDrill={onDrill} />
        : <BarChart chart={chart} onDrill={onDrill} />}
    </section>
  );
}

// ---------------------------------------------------------------- tiles and table
function Tiles({ tiles, onDrill }) {
  return (
    <div className="ra-tiles">
      {tiles.map((t) => {
        const inner = (<><span className="ra-tile-value">{fmt(t.value, t.format)}</span><span className="ra-tile-label">{t.label}</span></>);
        return t.drill
          ? <button key={t.key} type="button" className="ra-tile is-link" onClick={() => onDrill(t.drill)}>{inner}</button>
          : <div key={t.key} className="ra-tile">{inner}</div>;
      })}
    </div>
  );
}

function Table({ data, sp, setParam, onDrill }) {
  const [text, setText] = useState(sp.get("search") || "");
  const ordering = sp.get("ordering") || "";
  const pg = data.pagination;
  const cell = (row, col, first) => {
    const value = fmt(row[col.key], col.type);
    const l = row.link;
    if (!first || !l) return value;
    if (l.type === "employee") return <button type="button" className="ra-link" onClick={() => onDrill({ report: "employee", id: l.id })}>{value}</button>;
    if (l.type === "report") return <button type="button" className="ra-link" onClick={() => onDrill({ report: l.report, params: l.params })}>{value}</button>;
    const to = RECORD_ROUTES[l.type]?.(l.id);
    return to ? <Link to={to} className="ra-link">{value}</Link> : value;
  };
  return (
    <section className="cd-card">
      <div className="ra-table-bar">
        <h2>Details</h2>
        <form className="ra-search" onSubmit={(e) => { e.preventDefault(); setParam({ search: text.trim(), page: "" }); }}>
          <Search size={16} aria-hidden="true" />
          <input className="cd-in" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search" aria-label="Search this report" />
        </form>
      </div>
      {data.rows.length === 0 ? <EmptyState title="No records match these filters" hint="Widen the period or reset the filters." /> : (
        <div className="ra-scroll">
          <table className="cd-table">
            <thead>
              <tr>
                {data.columns.map((c) => {
                  const active = ordering.replace("-", "") === c.key;
                  const desc = ordering.startsWith("-");
                  return (
                    <th key={c.key} className={c.type === "number" || c.type === "percent" || c.type === "decimal" ? "num" : ""}
                      aria-sort={active ? (desc ? "descending" : "ascending") : "none"}>
                      {c.sortable
                        ? <button type="button" onClick={() => setParam({ ordering: active && !desc ? `-${c.key}` : c.key, page: "" })}>{c.label}{active ? (desc ? " ▼" : " ▲") : ""}</button>
                        : c.label}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row, i) => (
                <tr key={row.id ?? i}>
                  {data.columns.map((c, k) => (
                    <td key={c.key} className={c.type === "number" || c.type === "percent" || c.type === "decimal" ? "num" : ""}>{cell(row, c, k === 0)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {pg && pg.count > 0 && <Pagination page={pg.page} count={pg.count} pageSize={pg.page_size} onPage={(n) => setParam({ page: String(n) })} />}
    </section>
  );
}

// ---------------------------------------------------------------- tabs (reports grouped under one sidebar item)
function ReportTabs({ category, meta, sp }) {
  const group = groupOf(category);
  if (!group) return null;
  const open = new Set((meta?.reports || []).filter((r) => r.available).map((r) => r.slug));
  const tabs = group.tabs.filter((t) => open.has(t.slug));
  if (tabs.length < 2) return null;
  const active = category === "employee" ? "employees" : category;
  const carry = new URLSearchParams();
  CARRY.forEach((k) => sp.get(k) && carry.set(k, sp.get(k))); // the period and people filters follow you to the next tab
  const qs = carry.toString();
  return (
    <nav className="ra-tabs" aria-label="Report views">
      {tabs.map((t) => (
        <Link key={t.slug} to={`${BASE}/${t.path}${qs ? `?${qs}` : ""}`}
          className={`ra-tab${t.slug === active ? " is-active" : ""}`} aria-current={t.slug === active ? "page" : undefined}>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

// ---------------------------------------------------------------- filters
function Select({ label, value, onChange, options, blank = "All" }) {
  return (
    <label className="ra-field">
      <span>{label}</span>
      <select className="cd-sel" value={value || ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">{blank}</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </label>
  );
}

function Filters({ category, meta, sp, onApply, onReset }) {
  const [d, setD] = useState(() => Object.fromEntries(sp.entries()));
  const set = (k) => (v) => setD((x) => ({ ...x, [k]: v }));
  const period = d.period || "";
  const now = new Date();
  const shown = SHOW[category] || [];
  const active = [...sp.keys()].filter((k) => ![ "r", "id", "page", "ordering", "search"].includes(k)).length;
  const dataset = d.dataset || "leads";
  return (
    <details className="cd-card ra-filters" open>
      <summary>Filters{active ? ` (${active} applied)` : ""}</summary>
      <form onSubmit={(e) => { e.preventDefault(); onApply(d); }}>
        <div className="ra-filter-grid">
          <Select label="Period" value={period} onChange={set("period")} options={PERIODS.slice(1).map(([id, name]) => ({ id, name }))} blank="All dates" />
          {period && period !== "custom" && (
            <label className="ra-field"><span>Year</span>
              <input className="cd-in" type="number" min="2000" max="2100" value={d.year || now.getFullYear()} onChange={(e) => set("year")(e.target.value)} /></label>
          )}
          {period === "monthly" && <Select label="Month" value={d.month || String(now.getMonth() + 1)} onChange={set("month")} options={MONTHS.map((m, i) => ({ id: String(i + 1), name: m }))} blank="Current" />}
          {period === "quarterly" && <Select label="Quarter" value={d.quarter} onChange={set("quarter")} options={[1, 2, 3, 4].map((n) => ({ id: String(n), name: `Q${n}` }))} blank="Current" />}
          {period === "half_yearly" && <Select label="Half" value={d.half} onChange={set("half")} options={[{ id: "1", name: "First half" }, { id: "2", name: "Second half" }]} blank="Current" />}
          {period === "custom" && (
            <>
              <label className="ra-field"><span>From</span><input className="cd-in" type="date" value={d.date_from || ""} onChange={(e) => set("date_from")(e.target.value)} /></label>
              <label className="ra-field"><span>To</span><input className="cd-in" type="date" value={d.date_to || ""} onChange={(e) => set("date_to")(e.target.value)} /></label>
            </>
          )}
          {shown.map((k) => <Select key={k} label={k === "status" && category === "leads" ? "Lead status" : FIELDS[k][0]} value={d[k]} onChange={set(k)} options={optionsFor(k, category, meta)} />)}
          {category === "follow-ups" && (
            <Select label="Follow-up timing" value={d.when} onChange={set("when")} blank="Any"
              options={[["today", "Today"], ["due_today", "Due later today"], ["upcoming", "Upcoming"], ["overdue", "Overdue"], ["open", "All open"]].map(([id, name]) => ({ id, name }))} />
          )}
          {category === "custom" && (
            <>
              <Select label="Data" value={dataset} onChange={(v) => setD((x) => ({ ...x, dataset: v, group_by: "", metric: "" }))} blank="Leads"
                options={[["leads", "Leads"], ["activities", "Activities"], ["follow-ups", "Follow-ups"]].map(([id, name]) => ({ id, name }))} />
              <Select label="Group by" value={d.group_by} onChange={set("group_by")} blank="Status"
                options={GROUPS[dataset].map((g) => ({ id: g, name: g.replace("_", " ") }))} />
              {dataset === "leads" && <Select label="Measure" value={d.metric} onChange={set("metric")} blank="Number of records" options={[{ id: "expected_value", name: "Expected value" }]} />}
            </>
          )}
        </div>
        <div className="ra-filter-actions">
          <button type="submit" className="cd-btn">Apply filters</button>
          <button type="button" className="cd-btn ghost" onClick={() => { setD({}); onReset(); }}><RotateCcw size={15} aria-hidden="true" /> Reset</button>
        </div>
      </form>
    </details>
  );
}

// ---------------------------------------------------------------- page
// `category` comes from the route (see index.jsx). Filters live in the query string, so every view can be bookmarked.
export default function ReportsAnalytics({ category = "dashboard" }) {
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const { id } = useParams();
  const [meta, setMeta] = useState(null);
  const [metaError, setMetaError] = useState("");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [result, setResult] = useState({ key: "", data: null, error: "" });

  const params = useMemo(() => Object.fromEntries(sp.entries()), [sp]);
  const key = `${category}|${id}|${sp.toString()}`;

  useEffect(() => {
    let live = true;
    getMeta().then((m) => live && setMeta(m)).catch((e) => live && setMetaError(e.message));
    return () => { live = false; };
  }, []);

  useEffect(() => {
    let live = true;
    const run = category === "employee" ? getEmployee(id, params) : getReport(category, params);
    run.then((data) => live && setResult({ key, data, error: "" }))
      .catch((e) => live && setResult({ key, data: null, error: e.message }));
    return () => { live = false; };
  }, [key, category, id, params]);

  const loading = result.key !== key;
  const data = loading ? null : result.data;
  const setParam = (patch) => {
    const next = new URLSearchParams(sp);
    Object.entries(patch).forEach(([k, v]) => (v === "" || v == null ? next.delete(k) : next.set(k, v)));
    if (!("page" in patch)) next.delete("page");
    setSp(next);
  };
  // A tile, chart bar or table link opens another report, keeping the period and the people / project filters.
  const drill = (d) => {
    const next = new URLSearchParams();
    CARRY.forEach((k) => sp.get(k) && next.set(k, sp.get(k)));
    Object.entries(d.params || {}).forEach(([k, v]) => v !== null && v !== undefined && next.set(k, String(v)));
    const path = d.report === "employee" ? employeePath(d.id) : pathFor(d.report);
    const qs = next.toString();
    navigate(qs ? `${path}?${qs}` : path);
  };
  const apply = (draft) => {
    const next = new URLSearchParams();
    Object.entries(draft).forEach(([k, v]) => !["page", "ordering", "search"].includes(k) && v && next.set(k, String(v)));
    setSp(next);
  };
  const exportAs = async (kind, target = category) => {
    setBusy(target === category ? kind : target);
    setNotice("");
    try {
      await downloadReport(target, params, kind);
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy("");
    }
  };

  const canExport = meta?.can_export && category !== "employee";
  const actions = (
    <div className="cd-actions">
      <button type="button" className="cd-btn ghost" onClick={() => window.print()}><Printer size={16} aria-hidden="true" />&nbsp;Print</button>
      {canExport && ["csv", "xlsx", "pdf"].map((k) => (
        <button key={k} type="button" className="cd-btn ghost" disabled={!!busy} onClick={() => exportAs(k)}>
          <Download size={16} aria-hidden="true" />&nbsp;{busy === k ? "Preparing…" : k === "xlsx" ? "Excel" : k.toUpperCase()}
        </button>
      ))}
      {canExport && (category === "analysis" || category === "dashboard") && (
        <button type="button" className="cd-btn" disabled={!!busy} onClick={() => exportAs("xlsx", "all")}>
          <Download size={16} aria-hidden="true" />&nbsp;{busy === "all" ? "Preparing…" : "All reports (Excel)"}
        </button>
      )}
    </div>
  );

  return (
    <div className="ra">
      <PageHeader title={data?.title || "Reports and analytics"} sub={data?.filters_text ? `Showing: ${data.filters_text}` : undefined} actions={actions} />
      {metaError && <ErrorState message={metaError} />}
      {notice && <ErrorState message={notice} />}
      {meta && <ReportTabs category={category} meta={meta} sp={sp} />}
      {meta && SHOW[category] && (
        <Filters key={sp.toString()} category={category} meta={meta} sp={sp} onApply={apply} onReset={() => setSp({})} />
      )}
      {category === "employee" && (
        <button type="button" className="ra-link ra-back" onClick={() => navigate(pathFor("employees"))}><ChevronLeft size={15} aria-hidden="true" /> All employees</button>
      )}
      {loading && <LoadingState text="Loading report…" />}
      {result.key === key && result.error && <ErrorState message={result.error} onRetry={() => setResult({ key: "", data: null, error: "" })} />}
      {data && (
        <div className="ra-stack">
          <div className="ra-print-head"><h2>{data.title}</h2><p>{data.filters_text}. Generated {data.generated_at}.</p></div>
          {data.profile && <p className="ra-profile">{[data.profile.employee_id, data.profile.department, data.profile.role].filter(Boolean).join(", ")}</p>}
          {data.summary.length > 0 && <Tiles tiles={data.summary} onDrill={drill} />}
          {data.charts.length > 0 && <div className="ra-charts">{data.charts.map((c) => <ChartCard key={c.key} chart={c} onDrill={drill} />)}</div>}
          {data.columns.length > 0 && <Table key={`${category}-${id}`} data={data} sp={sp} setParam={setParam} onDrill={drill} />}
          {data.notes.map((n) => <p key={n} className="ra-note">{n}</p>)}
        </div>
      )}
      {meta && <ReportsAssistant category={category} id={id} params={params} reports={meta.reports} onOpen={(slug) => drill({ report: slug })} />}
    </div>
  );
}