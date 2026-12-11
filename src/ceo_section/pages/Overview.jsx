import { useCallback, useRef, useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import { actionLabel, api, fmtDateTime, useLoad } from "../orgApi";
import { getMeta, getReport } from "../../reports_analytics/reportsApi";
import { pathFor } from "../../reports_analytics/reportRoutes";
import Avatar from "./Avatar";
import { DataTable, EmptyState, ErrorState, LoadingState } from "../ui";

// Styles for this page only. Uses the dashboard's own variables (--ink, --muted, --line, --tint ...).
const DASH_CSS = `
.md { display:flex; flex-direction:column; gap:20px; }
.md-head h1 { margin:0; font-size:1.6rem; font-weight:800; letter-spacing:-.5px; }
.md-head p { margin:2px 0 0; color:var(--muted); font-size:.9rem; }
.md-row { display:grid; gap:20px; }
.md-row.r1 { grid-template-columns:repeat(3,minmax(0,1fr)); }
.md-row.r2 { grid-template-columns:minmax(0,1.75fr) minmax(0,1fr); }
.md-row.r3 { grid-template-columns:minmax(0,1fr) minmax(0,1.9fr); }
.md-card { background:#fff; border:1px solid var(--line); border-radius:20px; padding:22px 24px; min-width:0; }
.md-card-head { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; flex-wrap:wrap; margin-bottom:18px; }
.md-card-head h2 { margin:0; font-size:1.02rem; font-weight:700; }
.md-card-head small { display:block; margin-top:3px; color:var(--muted); font-size:.82rem; }
.md-tools { display:flex; align-items:center; gap:12px; flex-wrap:wrap; }

.md-sel { appearance:none; -webkit-appearance:none; min-height:36px; padding:0 34px 0 14px; font:inherit; font-size:.85rem; font-weight:600; color:var(--ink); background:#fff url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%230f1115' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'><path d='M6 9l6 6 6-6'/></svg>") no-repeat right 12px center; border:1px solid var(--line); border-radius:12px; cursor:pointer; }
.md-sel:hover { background-color:var(--hover); }

/* stat cards */
.md-stat-top { display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:22px; }
.md-stat-name { display:flex; align-items:center; gap:10px; color:var(--muted); font-size:.92rem; font-weight:500; }
.md-ico { width:34px; height:34px; display:grid; place-items:center; border-radius:10px; }
.md-ico.a { background:#e5ecff; color:#3b5bdb; } .md-ico.b { background:#f6e8ff; color:#9b51e0; } .md-ico.c { background:#ffe8da; color:#e8590c; }
.md-stat-val { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
.md-stat-val strong { font-size:2.15rem; font-weight:600; letter-spacing:-1px; line-height:1.1; font-variant-numeric:tabular-nums; }
.md-delta { display:inline-flex; align-items:center; gap:3px; padding:2px 8px; border-radius:7px; font-size:.78rem; font-weight:600; border:1px solid; }
.md-delta.up { background:#e8f8ef; color:#16794a; border-color:#bfe9d1; }
.md-delta.down { background:#fdecec; color:#b42323; border-color:#f4c6c6; }
.md-stat p { margin:8px 0 0; color:var(--muted); font-size:.88rem; }
.md-wait { margin:0; padding:20px 0; color:var(--muted); font-size:.9rem; }

/* grouped bar chart */
.md-legend { display:flex; gap:16px; flex-wrap:wrap; align-items:center; font-size:.8rem; color:var(--muted); }
.md-legend span { display:inline-flex; align-items:center; gap:6px; }
.md-dot { width:11px; height:11px; border-radius:3px; flex:none; display:inline-block; }
.md-bars { display:grid; grid-auto-flow:column; grid-auto-columns:minmax(0,1fr); gap:6px; height:290px; }
.md-month { position:relative; height:100%; display:flex; flex-direction:column; align-items:center; min-width:0; border-radius:12px; outline:0; }
.md-month:hover, .md-month:focus-visible { background:#faf9fb; }
.md-stack { flex:1; width:100%; display:flex; align-items:flex-end; justify-content:center; gap:4px; padding:0 2px; position:relative; }
.md-bar { flex:1; max-width:14px; min-height:0; border-radius:8px; transition:height .25s; }
.md-month > span { margin-top:10px; font-size:.82rem; color:var(--muted); white-space:nowrap; }
.md-tip { position:absolute; left:50%; transform:translateX(-50%); z-index:5; display:flex; flex-direction:column; gap:4px; padding:8px 12px; background:#1d1d20; color:#fff; border-radius:10px; font-size:.78rem; font-weight:600; white-space:nowrap; pointer-events:none; box-shadow:0 8px 20px rgba(15,17,21,.2); }
.md-tip i { display:inline-block; width:7px; height:7px; border-radius:50%; margin-right:6px; }

/* donut */
.md-donut { display:flex; flex-direction:column; align-items:center; gap:18px; }
.md-donut svg { width:100%; max-width:260px; height:auto; }
.md-donut .t { font-size:23px; font-weight:700; text-anchor:middle; fill:var(--ink); }
.md-donut .s { font-size:10.5px; text-anchor:middle; fill:var(--muted); }
.md-donut .legend { justify-content:center; }

/* top sources */
.md-list { list-style:none; margin:0; padding:0; display:grid; }
.md-list li { display:flex; align-items:center; gap:12px; padding:13px 0; border-top:1px solid var(--tint); font-size:.92rem; }
.md-list li:first-child { border-top:0; }
.md-logo { flex:none; width:28px; height:28px; display:grid; place-items:center; border-radius:8px; color:#fff; font-size:.8rem; font-weight:800; }
.md-list b { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:700; }
.md-list span { color:var(--muted); font-size:.82rem; white-space:nowrap; }
.md-list em { font-style:normal; font-weight:700; font-size:.82rem; min-width:34px; text-align:right; }
.md-more { width:34px; height:34px; display:grid; place-items:center; border:0; border-radius:10px; background:none; color:var(--muted); cursor:pointer; text-decoration:none; }
.md-more:hover { background:var(--hover); color:var(--ink); }
.md-all { font-size:.85rem; font-weight:700; color:var(--ink); text-decoration:none; border-bottom:1px solid #c9cdd3; }

/* table */
.md-wrap { overflow-x:auto; }
.md-table { width:100%; border-collapse:collapse; font-size:.88rem; }
.md-table th { text-align:left; padding:0 10px 12px; font-size:.84rem; font-weight:600; color:var(--ink); white-space:nowrap; }
.md-table td { padding:14px 10px; border-top:1px solid var(--tint); white-space:nowrap; color:var(--muted); vertical-align:middle; }
.md-table tr.on td { background:#faf9fb; }
.md-table input { width:16px; height:16px; margin:0; }
.md-who { display:flex; align-items:center; gap:12px; }
.md-who a { display:block; color:var(--ink); font-weight:700; text-decoration:none; }
.md-who a:hover { text-decoration:underline; }
.md-who small { display:block; color:var(--muted); font-size:.78rem; }
.md-pill { display:inline-block; padding:4px 16px; border-radius:999px; font-size:.82rem; font-weight:600; color:#1c2a24; background:#eaf59a; }
.md-pill.won { background:#a9efc7; } .md-pill.lost { background:#fbd0d0; }

/* new leads (stacked area) */
.md-area-wrap { position:relative; }
.md-area { width:100%; height:auto; display:block; touch-action:pan-y; }
.md-area text { font-size:11px; fill:var(--muted); }
.md-area .grid { stroke:var(--tint); }
.md-area .cursor { stroke:#0f1115; stroke-width:2; }
.md-area-tip { position:absolute; top:6px; transform:translateX(-50%); z-index:5; display:flex; flex-direction:column; gap:5px; padding:10px 14px; background:#1d1d20; color:#fff; border-radius:10px; font-size:.8rem; font-weight:600; white-space:nowrap; pointer-events:none; box-shadow:0 8px 20px rgba(15,17,21,.2); }
.md-area-tip i { display:inline-block; width:8px; height:8px; border-radius:50%; margin-right:8px; }

/* activity heat map */
.md-heat { display:grid; gap:6px; align-items:center; }
.md-heat .rl { font-size:.82rem; color:var(--muted); white-space:nowrap; }
.md-cell { display:block; width:100%; aspect-ratio:1/1; max-height:34px; border-radius:7px; }
.md-heat .dl { font-size:.8rem; color:var(--muted); text-align:center; padding-top:6px; }
.md-scale { display:flex; align-items:center; gap:6px; margin-top:14px; font-size:.78rem; color:var(--muted); }
.md-scale .md-cell { width:16px; height:16px; max-height:none; border-radius:5px; }
.md-note { margin:10px 0 0; font-size:.78rem; color:var(--muted); }
.md-row.r4 { grid-template-columns:minmax(0,1fr) minmax(0,1.1fr); }
.md-row.r4.one { grid-template-columns:minmax(0,1fr); }

@media (max-width:1180px) { .md-row.r2, .md-row.r3, .md-row.r4 { grid-template-columns:minmax(0,1fr); } }
@media (max-width:860px) { .md-row.r1 { grid-template-columns:minmax(0,1fr); } .md-bars { height:220px; gap:2px; } .md-card { padding:18px; } }
`;

// ---------------------------------------------------------------- helpers
const LEADS_PAGE = "/dashboard/lead-management/leads";
const WINDOWS = [[7, "Last 7 days"], [30, "Last 30 days"], [90, "Last 90 days"], [365, "Last year"]];
const SERIES = [["Created", "#dcb8fb"], ["Converted", "#f2682f"], ["Lost", "#fae1c6"]];
const DONUT = ["#f2682f", "#dcb8fb", "#fae1c6", "#b9cdf5", "#b8e6cf", "#e4e4e7"];
const LOGO = ["#f2682f", "#7c5cff", "#2f9e8f", "#e0a100", "#3b82c4"];

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
// The `days` days ending today, moved back by `back` whole windows (back = 1 is the window before).
function windowOf(days, back = 0) {
  const end = new Date(); end.setHours(0, 0, 0, 0); end.setDate(end.getDate() - days * back);
  const start = new Date(end); start.setDate(start.getDate() - (days - 1));
  return { date_from: iso(start), date_to: iso(end) };
}
function monthsBack(n) {
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - (n - 1));
  return { date_from: iso(d), date_to: iso(new Date()) };
}
const CHART_RANGES = { 12: ["Last 12 months", () => ({})], 6: ["Last 6 months", () => monthsBack(6)], year: ["This year", () => ({ period: "yearly" })] };

const tileValue = (rep, key) => rep?.summary?.find((t) => t.key === key)?.value ?? 0;
const num = (v) => Number(v || 0).toLocaleString(undefined, { maximumFractionDigits: 1 });
const when = (s) => {
  const d = s ? new Date(String(s).replace(" ", "T")) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString(undefined, { month: "short", day: "2-digit", year: "numeric" }) : "";
};
function delta(cur, prev, points) {
  if (points) { const d = cur - prev; return { text: `${Math.abs(d).toFixed(1)} pts`, up: d >= 0 }; }
  if (!prev) return cur ? { text: "New", up: true } : null;
  const d = ((cur - prev) * 100) / prev;
  return { text: `${Math.abs(d).toFixed(1)}%`, up: d >= 0 };
}

const PieIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9h-9z" /><path d="M15 3.5A9 9 0 0 1 20.5 9H15z" /></svg>
);
const Dots = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg>
);

function WindowSelect({ value, onChange, label = "Period" }) {
  return (
    <select className="md-sel" value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label}>
      {WINDOWS.map(([d, name]) => <option key={d} value={d}>{name}</option>)}
    </select>
  );
}

// ---------------------------------------------------------------- row 1: three figures, each with its own period
function Metric({ icon, title, field, caption, percent = false, fetchLeads }) {
  const [days, setDays] = useState(30);
  const { data, error, loading } = useLoad(async () => {
    const [cur, prev] = await Promise.all([
      fetchLeads({ ...windowOf(days), page_size: 1 }), fetchLeads({ ...windowOf(days, 1), page_size: 1 })]);
    return { cur: Number(tileValue(cur, field)), prev: Number(tileValue(prev, field)) };
  }, [days]);
  const d = data ? delta(data.cur, data.prev, percent) : null;
  return (
    <section className="md-card md-stat">
      <div className="md-stat-top">
        <span className="md-stat-name"><span className={`md-ico ${icon}`}><PieIcon /></span>{title}</span>
        <WindowSelect value={days} onChange={setDays} label={`${title} period`} />
      </div>
      {error ? <p className="md-wait">{error}</p> : !data ? <p className="md-wait">{loading ? "Loading…" : ""}</p> : (
        <>
          <div className="md-stat-val">
            <strong>{percent ? `${num(data.cur)}%` : num(data.cur)}</strong>
            {d && <span className={`md-delta ${d.up ? "up" : "down"}`}>{d.up ? "↑" : "↓"} {d.text}</span>}
          </div>
          <p>{caption}</p>
        </>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- row 2: grouped bars + donut
function Bars({ labels, series }) {
  const [hover, setHover] = useState(-1);
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  return (
    <div className="md-bars" onMouseLeave={() => setHover(-1)}>
      {labels.map((label, i) => {
        const tall = Math.max(...series.map((s) => s.values[i] || 0));
        return (
          <div key={`${label}-${i}`} className="md-month" tabIndex={0} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)}
            onBlur={() => setHover(-1)} onClick={() => setHover(hover === i ? -1 : i)}
            aria-label={`${label}: ${series.map((s) => `${s.name} ${s.values[i] || 0}`).join(", ")}`}>
            <div className="md-stack">
              {series.map((s, k) => (
                <span key={s.name} className="md-bar" style={{ height: `${Math.max(((s.values[i] || 0) / max) * 100, s.values[i] ? 2 : 0)}%`, background: SERIES[k][1] }} />
              ))}
              {hover === i && (
                <div className="md-tip" style={{ bottom: `calc(${(tall / max) * 100}% + 8px)` }} role="status">
                  {series.map((s, k) => <span key={s.name}><i style={{ background: SERIES[k][1] }} />{s.name}: {s.values[i] || 0}</span>)}
                </div>
              )}
            </div>
            <span>{label}</span>
          </div>
        );
      })}
    </div>
  );
}

function Traffic({ fetchTrend }) {
  const [range, setRange] = useState("12");
  const { data, error, loading } = useLoad(() => fetchTrend(CHART_RANGES[range][1]()), [range]);
  return (
    <section className="md-card">
      <div className="md-card-head">
        <h2>Lead traffic</h2>
        <div className="md-tools">
          <div className="md-legend">{SERIES.map(([name, color]) => <span key={name}><i className="md-dot" style={{ background: color }} />{name}</span>)}</div>
          <select className="md-sel" value={range} onChange={(e) => setRange(e.target.value)} aria-label="Chart period">
            {Object.entries(CHART_RANGES).map(([k, [name]]) => <option key={k} value={k}>{name}</option>)}
          </select>
        </div>
      </div>
      {error ? <ErrorState message={error} /> : !data ? <p className="md-wait">{loading ? "Loading…" : ""}</p>
        : data.labels.length ? <Bars labels={data.labels} series={data.series} /> : <EmptyState title="No data yet" />}
    </section>
  );
}

function Donut({ rows, total }) {
  const R = 70, C = 2 * Math.PI * R, GAP = rows.length > 1 ? 3 : 0;
  let acc = 0;
  return (
    <div className="md-donut">
      <svg viewBox="0 0 200 200" role="img" aria-label="Leads by source">
        <g transform="rotate(-90 100 100)">
          <circle cx="100" cy="100" r={R} fill="none" stroke="#f1f1f3" strokeWidth="34" />
          {rows.map((r, i) => {
            const len = Math.max((r.value / total) * C - GAP, 1);
            const seg = <circle key={r.label} cx="100" cy="100" r={R} fill="none" stroke={DONUT[i % DONUT.length]} strokeWidth="34"
              strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc}><title>{`${r.label}: ${r.value}`}</title></circle>;
            acc += (r.value / total) * C;
            return seg;
          })}
        </g>
        <text x="100" y="100" className="t">{total.toLocaleString()}</text>
        <text x="100" y="118" className="s">Total leads</text>
      </svg>
      <div className="md-legend legend">
        {rows.map((r, i) => <span key={r.label}><i className="md-dot" style={{ background: DONUT[i % DONUT.length] }} />{r.label}</span>)}
      </div>
    </div>
  );
}

const sourceRows = (rep) => {
  const c = (rep?.charts || []).find((x) => x.key === "source");
  return (c?.labels || []).map((label, i) => ({ label, value: c.series[0].values[i] })).filter((r) => r.value > 0);
};

function Sources({ fetchLeads }) {
  const [days, setDays] = useState(30);
  const { data, error, loading } = useLoad(() => fetchLeads({ ...windowOf(days), page_size: 1 }), [days]);
  const rows = data ? sourceRows(data) : [];
  const total = rows.reduce((a, r) => a + r.value, 0);
  return (
    <section className="md-card">
      <div className="md-card-head">
        <h2>Lead sources</h2>
        <WindowSelect value={days} onChange={setDays} label="Lead sources period" />
      </div>
      {error ? <ErrorState message={error} /> : !data ? <p className="md-wait">{loading ? "Loading…" : ""}</p>
        : total ? <Donut rows={rows} total={total} /> : <EmptyState title="No leads in this period" />}
    </section>
  );
}

// ---------------------------------------------------------------- row 3: new leads (stacked area) + activity heat map
const AREA = ["#5b7be0", "#c9ec80", "#bcd9f8", "#dcb8fb"]; // bottom band first
const HEAT = ["#d3e5fa", "#c9ec80", "#8aa6ee", "#4d6edc"]; // none, low, medium, high
const LEAD_DAYS = [[7, "Last 7 days"], [14, "Last 14 days"], [30, "Last 30 days"]];
const HEAT_DAYS = [[7, "Last 7 days"], [14, "Last 14 days"]];
const asDate = (iso) => new Date(`${iso}T00:00:00`);

const curve = (pts) => pts.reduce((d, [x, y], i, all) => (i === 0 ? `M${x},${y}`
  : `${d} C${(all[i - 1][0] + x) / 2},${all[i - 1][1]} ${(all[i - 1][0] + x) / 2},${y} ${x},${y}`), "");

function AreaChart({ days, series }) {
  const [hover, setHover] = useState(-1);
  const W = 560, H = 250, L = 30, R = 8, T = 12, B = 26;
  const n = days.length;
  const totals = days.map((_, i) => series.reduce((a, s) => a + (s.values[i] || 0), 0));
  const max = Math.max(2, Math.ceil(Math.max(...totals) / 2) * 2);
  const x = (i) => L + (n <= 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const y = (v) => T + (1 - v / max) * (H - T - B);
  // running totals, so band k sits on top of bands 0..k-1
  const cum = series.map((_, k) => days.map((__, i) => series.slice(0, k + 1).reduce((a, s) => a + (s.values[i] || 0), 0)));
  const band = (k) => {
    const top = days.map((_, i) => [x(i), y(cum[k][i])]);
    const low = days.map((_, i) => [x(i), y(k ? cum[k - 1][i] : 0)]).reverse();
    return `${curve(top)} L${low[0][0]},${low[0][1]} ${curve(low).replace(/^M/, "L")} Z`;
  };
  const move = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    setHover(n <= 1 ? 0 : Math.min(n - 1, Math.max(0, Math.round(((px - L) / (W - L - R)) * (n - 1)))));
  };
  const step = Math.max(1, Math.ceil(n / 7));
  const label = (iso) => (n <= 7 ? asDate(iso).toLocaleDateString(undefined, { weekday: "short" }) : `${asDate(iso).getDate()}/${asDate(iso).getMonth() + 1}`);
  return (
    <div className="md-area-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="md-area" role="img" aria-label="New leads per day by source"
        onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(-1)}>
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(max * t)} y2={y(max * t)} className="grid" />
            <text x={L - 8} y={y(max * t) + 4} textAnchor="end">{Math.round(max * t)}</text>
          </g>
        ))}
        {series.map((s, k) => <path key={s.name} d={band(k)} fill={AREA[k % AREA.length]}><title>{s.name}</title></path>)}
        {days.map((iso, i) => (i % step === 0 ? <text key={iso} x={x(i)} y={H - 6} textAnchor="middle">{label(iso)}</text> : null))}
        {hover >= 0 && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className="cursor" />}
      </svg>
      {hover >= 0 && (
        <div className="md-area-tip" style={{ left: `${Math.min(80, Math.max(20, (x(hover) / W) * 100))}%` }} role="status">
          {[...series].reverse().map((s, r) => {
            const k = series.length - 1 - r;
            return <span key={s.name}><i style={{ background: AREA[k % AREA.length] }} />{s.name} - {s.values[hover] || 0}</span>;
          })}
        </div>
      )}
    </div>
  );
}

function NewLeads() {
  const [days, setDays] = useState(7);
  const { data, error, loading } = useLoad(() => getReport("dashboard-charts", { part: "leads", days }), [days]);
  return (
    <section className="md-card">
      <div className="md-card-head">
        <div><h2>New leads</h2><small>By source, per day</small></div>
        <select className="md-sel" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="New leads period">
          {LEAD_DAYS.map(([d, name]) => <option key={d} value={d}>{name}</option>)}
        </select>
      </div>
      {error ? <ErrorState message={error} /> : !data ? <p className="md-wait">{loading ? "Loading…" : ""}</p>
        : data.total ? (
          <>
            <AreaChart days={data.days} series={data.series} />
            <div className="md-legend" style={{ marginTop: 12 }}>
              {data.series.map((s, k) => <span key={s.name}><i className="md-dot" style={{ background: AREA[k % AREA.length] }} />{s.name}</span>)}
            </div>
          </>
        ) : <EmptyState title="No new leads in this period" />}
    </section>
  );
}

function Heat({ data }) {
  const n = data.days.length;
  const level = (v) => (v <= 0 ? 0 : Math.min(3, Math.ceil((v / data.max) * 3)));
  const month = (iso) => asDate(iso).toLocaleDateString(undefined, { month: "short" });
  const first = month(data.days[0]), last = month(data.days[n - 1]);
  return (
    <div>
      <div className="md-heat" style={{ gridTemplateColumns: `44px repeat(${n}, minmax(0,1fr))` }} role="group" aria-label="Activities by time of day and date">
        {data.rows.map((row, r) => (
          <FragmentRow key={row} label={row}>
            {data.days.map((iso, c) => {
              const v = data.cells[r][c];
              return <span key={iso} className="md-cell" style={{ background: HEAT[level(v)] }}
                title={`${asDate(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ${row}: ${v} ${v === 1 ? "activity" : "activities"}`} />;
            })}
          </FragmentRow>
        ))}
        <span className="rl">{first === last ? first : `${first}–${last}`}</span>
        {data.days.map((iso) => <span key={iso} className="dl">{asDate(iso).getDate()}</span>)}
      </div>
      <div className="md-scale">Less{HEAT.map((c) => <span key={c} className="md-cell" style={{ background: c }} />)}More</div>
      {data.outside > 0 && <p className="md-note">{data.outside} more scheduled outside 8 AM – 8 PM.</p>}
    </div>
  );
}
// One heat-map row: its time label followed by its cells (grid children, no wrapper element).
function FragmentRow({ label, children }) {
  return <><span className="rl">{label}</span>{children}</>;
}

function ActivityHeat() {
  const [days, setDays] = useState(14);
  const { data, error, loading } = useLoad(() => getReport("dashboard-charts", { part: "activity", days }), [days]);
  return (
    <section className="md-card">
      <div className="md-card-head">
        <div><h2>Activity</h2><small>Activities scheduled, by time of day</small></div>
        <select className="md-sel" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Activity period">
          {HEAT_DAYS.map(([d, name]) => <option key={d} value={d}>{name}</option>)}
        </select>
      </div>
      {error ? <ErrorState message={error} /> : !data ? <p className="md-wait">{loading ? "Loading…" : ""}</p>
        : data.total || data.outside ? <Heat data={data} /> : <EmptyState title="No activities in this period" />}
    </section>
  );
}

// ---------------------------------------------------------------- row 4: top sources list + recent leads table
function TopSources({ fetchLeads }) {
  const { data, error, loading } = useLoad(() => fetchLeads({ ...windowOf(90), page_size: 1 }), []);
  const rows = data ? sourceRows(data).slice(0, 5) : [];
  const total = data ? sourceRows(data).reduce((a, r) => a + r.value, 0) : 0;
  return (
    <section className="md-card">
      <div className="md-card-head">
        <div><h2>Top lead sources</h2><small>Last 90 days</small></div>
        <Link to={pathFor("lead-sources")} className="md-more" aria-label="Open the lead sources report"><Dots /></Link>
      </div>
      {error ? <ErrorState message={error} /> : !data ? <p className="md-wait">{loading ? "Loading…" : ""}</p>
        : rows.length ? (
          <ul className="md-list">
            {rows.map((r, i) => (
              <li key={r.label}>
                <span className="md-logo" style={{ background: LOGO[i % LOGO.length] }} aria-hidden="true">{r.label.slice(0, 1).toUpperCase()}</span>
                <b title={r.label}>{r.label}</b>
                <span>{r.value.toLocaleString()} leads</span>
                <em>{Math.round((r.value / total) * 100)}%</em>
              </li>
            ))}
          </ul>
        ) : <EmptyState title="No leads yet" />}
    </section>
  );
}

function RecentLeads({ fetchLeads }) {
  const [days, setDays] = useState(90);
  const [picked, setPicked] = useState({});
  const { data, error, loading } = useLoad(async () => {
    const [rep, meta] = await Promise.all([fetchLeads({ ...windowOf(days), page_size: 6, ordering: "-created" }), getMeta()]);
    // The report names a lead's status by its label. The won / lost statuses are found by their key (from the report's
    // own "converted" and "lost" tiles) and turned into labels, so the pill colour never depends on a fixed name.
    const label = (k) => (meta.filters?.lead_statuses || []).find((s) => s.id === k)?.name;
    const key = (t) => rep.summary?.find((x) => x.key === t)?.drill?.params?.status;
    return { rows: rep.rows, won: label(key("converted")), lost: label(key("lost")) };
  }, [days]);
  const rows = data?.rows || [];
  const all = rows.length > 0 && rows.every((r) => picked[r.id]);
  return (
    <section className="md-card">
      <div className="md-card-head">
        <div><h2>Recent leads</h2><small>Newest first</small></div>
        <div className="md-tools">
          <Link to={`${pathFor("leads")}`} className="md-all">View all</Link>
          <WindowSelect value={days} onChange={setDays} label="Recent leads period" />
        </div>
      </div>
      {error ? <ErrorState message={error} /> : !data ? <p className="md-wait">{loading ? "Loading…" : ""}</p>
        : rows.length ? (
          <div className="md-wrap">
            <table className="md-table">
              <thead>
                <tr>
                  <th><input type="checkbox" checked={all} aria-label="Select all"
                    onChange={(e) => setPicked(e.target.checked ? Object.fromEntries(rows.map((r) => [r.id, true])) : {})} /></th>
                  <th>Status</th><th>Lead</th><th>Source</th><th>Reference</th><th>Date</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const [first, ...rest] = String(r.name || "").split(" ");
                  const tone = data.won && r.status === data.won ? "won" : data.lost && r.status === data.lost ? "lost" : "";
                  return (
                    <tr key={r.id} className={picked[r.id] ? "on" : ""}>
                      <td><input type="checkbox" checked={!!picked[r.id]} aria-label={`Select ${r.name}`}
                        onChange={(e) => setPicked({ ...picked, [r.id]: e.target.checked })} /></td>
                      <td><span className={`md-pill ${tone}`}>{r.status}</span></td>
                      <td>
                        <div className="md-who">
                          <Avatar user={{ first_name: first, last_name: rest.join(" ") }} size={38} />
                          <div><Link to={LEADS_PAGE}>{r.name}</Link><small>{r.owner}</small></div>
                        </div>
                      </td>
                      <td>{r.source}</td>
                      <td>{r.reference}</td>
                      <td>{when(r.created)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <EmptyState title="No leads in this period" />}
    </section>
  );
}

// ---------------------------------------------------------------- page
// Everything comes from the Reports section (same numbers, filters and permissions). A user who may not open
// the lead reports sees the organisation figures from the user-management stats instead.
export default function Overview() {
  const { me, perms } = useOutletContext();
  const canLeads = !!perms["reports.view"] && !!perms["lead_management.view"];
  const canActivity = !!perms["reports.view"] && !!perms["activity_management.view"];
  const first = me.employee.first_name || me.employee.username;

  // One request per distinct query: cards that show the same period share the answer.
  const cache = useRef(new Map());
  const fetchLeads = useCallback((params) => {
    const key = JSON.stringify(params);
    if (!cache.current.has(key)) {
      cache.current.set(key, getReport("leads", params).catch((e) => { cache.current.delete(key); throw e; }));
    }
    return cache.current.get(key);
  }, []);
  // Created / Converted / Lost per month, from the conversion and lost-lead reports (same month axis).
  const fetchTrend = useCallback(async (params) => {
    const q = { ...params, page_size: 1 };
    const [conv, lost] = await Promise.all([getReport("lead-conversion", q), getReport("lost-leads", q)]);
    const pick = (rep) => (rep.charts || []).find((c) => c.key === "monthly");
    const a = pick(conv), b = pick(lost);
    const labels = (a?.labels || []).map((l) => String(l).split(" ")[0]);
    const created = a?.series?.find((s) => s.name === "Created")?.values || [];
    const converted = a?.series?.find((s) => s.name === "Converted")?.values || [];
    const lostValues = b?.series?.[0]?.values || [];
    return { labels, series: [{ name: "Created", values: created }, { name: "Converted", values: converted }, { name: "Lost", values: labels.map((_, i) => lostValues[i] || 0) }] };
  }, []);

  const stats = useLoad(() => (canLeads ? Promise.resolve(null) : api("/dashboard/stats/")), [canLeads]);
  const s = stats.data;

  return (
    <div className="md">
      <style>{DASH_CSS}</style>
      <div className="md-head"><h1>My Dashboard</h1><p>Welcome back, {first}</p></div>

      {canLeads ? (
        <>
          <div className="md-row r1">
            <Metric icon="a" title="Total leads" field="total" caption="Leads created in this period" fetchLeads={fetchLeads} />
            <Metric icon="b" title="Converted leads" field="converted" caption="Leads that are now converted" fetchLeads={fetchLeads} />
            <Metric icon="c" title="Conversion rate" field="rate" percent caption="Share of created leads converted" fetchLeads={fetchLeads} />
          </div>
          <div className="md-row r2">
            <Traffic fetchTrend={fetchTrend} />
            <Sources fetchLeads={fetchLeads} />
          </div>
          <div className={`md-row r4${canActivity ? "" : " one"}`}>
            <NewLeads />
            {canActivity && <ActivityHeat />}
          </div>
          <div className="md-row r3">
            <TopSources fetchLeads={fetchLeads} />
            <RecentLeads fetchLeads={fetchLeads} />
          </div>
        </>
      ) : (
        <>
          {stats.loading && !s && <LoadingState />}
          {stats.error && <ErrorState message={stats.error} onRetry={stats.reload} />}
          {s && (
            <>
              <div className="md-row r1">
                {[["a", "Total users", s.total, "Everyone in your organization"], ["b", "Active users", s.active, "Users who can sign in"],
                  ["c", "Projects", s.projects_total, "Projects in your organization"]].map(([icon, title, v, caption]) => (
                  <section key={title} className="md-card md-stat">
                    <div className="md-stat-top"><span className="md-stat-name"><span className={`md-ico ${icon}`}><PieIcon /></span>{title}</span></div>
                    <div className="md-stat-val"><strong>{num(v)}</strong></div>
                    <p>{caption}</p>
                  </section>
                ))}
              </div>
              {canActivity && <div className="md-row r4 one"><ActivityHeat /></div>}
              <section className="md-card">
                <div className="md-card-head"><h2>Recent activities</h2></div>
                {s.activity.length ? (
                  <DataTable rows={s.activity} rowKey={(_, i) => i}
                    columns={[{ header: "Activity", render: (a) => actionLabel(a.action) }, { header: "By", key: "actor" },
                      { header: "When", render: (a) => fmtDateTime(a.when) }]} />
                ) : <EmptyState title="No activity yet" hint="Administrative actions will be listed here." />}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}