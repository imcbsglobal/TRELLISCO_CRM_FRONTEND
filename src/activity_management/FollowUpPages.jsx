// Follow-up Dashboard, Today / Upcoming / Overdue / Completed lists, Calendar.
import { useState } from "react";
import { Link } from "react-router-dom";
import { Card, DataTable, Pagination, StatCard } from "../ceo_section/ui";
import { activityApi } from "./activityService";
import { useRowActions } from "./Actions";
import { BASE, Badge, Feedback, Filters, PAGE_SIZE, Page, dayKey, fmtDateTime, fmtTime, people, useAsync, useOptions } from "./activityUi";

const to = (p) => `${BASE}/followups/${p}`;

const columns = (renderActions, done) => [
  { header: "Ref", render: (r) => r.reference },
  { header: "Follow-up", render: (r) => <div className="am-cell"><strong>{r.title}</strong><small>{r.type_label}{r.reschedule_count ? ` · rescheduled ${r.reschedule_count}×` : ""}</small></div> },
  { header: "Lead", render: (r) => <div className="am-cell">{r.lead_name}<small>{r.lead_phone || r.lead_reference}</small></div> },
  { header: "Assigned to", render: (r) => r.assigned_to_name || "—" },
  { header: done ? "Completed" : "Due", render: (r) => fmtDateTime(done ? r.completed_at : r.due_at) },
  { header: "Priority", render: (r) => <Badge value={r.priority} label={r.priority_label} /> },
  { header: "Status", render: (r) => <Badge value={r.display_status} /> },
  { header: "", render: renderActions },
];

export function FollowUpDashboard() {
  const { data: o } = useOptions();
  const dash = useAsync(() => activityApi.followUpDashboard(), []);
  const today = useAsync(() => activityApi.followUps("today", { page_size: 6 }), []);
  const { renderActions, modal } = useRowActions("followup", () => { dash.reload(); today.reload(); }, o?.can);
  const cards = dash.data?.follow_up.cards;
  const oldest = dash.data?.follow_up.overdue_analysis.oldest || [];
  const rows = today.data?.results || [];
  return (
    <Page title="Follow-up dashboard" subtitle="What is due, what is coming and what slipped.">
      <Feedback loading={dash.loading && !dash.data} error={dash.error} onRetry={dash.reload} />
      {cards && (
        <div className="cd-kpis">
          <Link className="am-link" to={to("today")}><StatCard label="Today's follow-ups" value={cards.today} /></Link>
          <Link className="am-link" to={to("upcoming")}><StatCard label="Upcoming" value={cards.upcoming} /></Link>
          <Link className="am-link" to={to("overdue")}><StatCard label="Overdue" value={cards.overdue} /></Link>
          <Link className="am-link" to={to("completed")}>
            <StatCard label={<>Completed<small className="am-note">{cards.completion_rate}% completion · {cards.on_time_rate}% on time</small></>} value={cards.completed} />
          </Link>
        </div>
      )}
      <Card title="Due today">
        <Feedback loading={today.loading && !today.data} error={today.error} onRetry={today.reload}
          empty={!today.loading && !today.error && !rows.length && "Nothing due today."} />
        {rows.length > 0 && <DataTable columns={columns(renderActions, false)} rows={rows} />}
      </Card>
      <Card title="Longest overdue">
        {dash.data && oldest.length === 0 && <p className="am-muted">No overdue follow-ups.</p>}
        {oldest.length > 0 && (
          <DataTable rows={oldest} columns={[
            { header: "Ref", render: (r) => r.reference }, { header: "Lead", render: (r) => r.lead_name },
            { header: "Was due", render: (r) => fmtDateTime(r.due_at) }, { header: "Assigned to", render: (r) => r.assigned_to_name || "Unassigned" },
          ]} />
        )}
        {oldest.length > 0 && <p><Link className="am-anchor" to={to("overdue")}>View all overdue follow-ups</Link></p>}
      </Card>
      {modal}
    </Page>
  );
}

const BUCKETS = {
  today: ["Today's follow-ups", "Open follow-ups scheduled for today."],
  upcoming: ["Upcoming follow-ups", "Scheduled from tomorrow onwards."],
  overdue: ["Overdue follow-ups", "Still open and past their scheduled time."],
  completed: ["Completed follow-ups", "Follow-ups that have been done."],
};

export function FollowUpList({ bucket }) {
  const { data: o } = useOptions();
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const patch = (p) => { setFilters((f) => ({ ...f, ...p })); setPage(1); };
  const list = useAsync(() => activityApi.followUps(bucket, { ...filters, page, page_size: PAGE_SIZE }), [bucket, JSON.stringify(filters), page]);
  const { renderActions, modal } = useRowActions("followup", list.reload, o?.can);
  const rows = list.data?.results || [];
  const selects = [
    { key: "type", placeholder: "All types", options: o?.activity_types },
    { key: "priority", placeholder: "All priorities", options: o?.priorities },
    { key: "employee", placeholder: "All employees", options: people(o?.employees) },
  ];
  const [title, subtitle] = BUCKETS[bucket];
  return (
    <Page title={title} subtitle={subtitle}>
      <Card>
        <Filters value={filters} onChange={patch} selects={selects} />
        <Feedback loading={list.loading && !list.data} error={list.error} onRetry={list.reload}
          empty={!list.loading && !list.error && !rows.length && "No follow-ups here."} />
        {rows.length > 0 && <DataTable columns={columns(renderActions, bucket === "completed")} rows={rows} />}
        <Pagination page={page} count={list.data?.count || 0} pageSize={PAGE_SIZE} onPage={setPage} noun="follow-ups" />
      </Card>
      {modal}
    </Page>
  );
}

// ---------------------------------------------------------------- calendar
const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function FollowUpCalendar() {
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [sel, setSel] = useState(dayKey(new Date()));
  const y = month.getFullYear();
  const m = month.getMonth();
  const start = dayKey(new Date(y, m, 1));
  const end = dayKey(new Date(y, m + 1, 0));
  const cal = useAsync(() => activityApi.calendar(start, end), [start, end]);
  const byDay = {};
  (cal.data?.events || []).forEach((e) => { (byDay[dayKey(new Date(e.start))] ||= []).push(e); });
  const cells = [...Array(new Date(y, m, 1).getDay()).fill(null), ...Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => new Date(y, m, i + 1))];
  const go = (n) => setMonth(new Date(y, m + n, 1));
  const kindClass = (e) => (e.is_overdue ? "overdue" : e.kind);
  const todayKey = dayKey(new Date());
  const picked = byDay[sel] || [];
  return (
    <Page title="Follow-up calendar" subtitle="Activities and follow-ups for the month.">
      <Card>
        <div className="am-calbar">
          <button type="button" className="cd-btn ghost sm" onClick={() => go(-1)} aria-label="Previous month">Previous</button>
          <h2>{month.toLocaleString(undefined, { month: "long", year: "numeric" })}</h2>
          <button type="button" className="cd-btn ghost sm" onClick={() => go(1)} aria-label="Next month">Next</button>
          <button type="button" className="cd-btn ghost sm" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setSel(dayKey(d)); }}>Today</button>
          <span className="am-legend"><i className="am-key am-key--activity" />Activity <i className="am-key am-key--follow_up" />Follow-up <i className="am-key am-key--overdue" />Overdue</span>
        </div>
        <Feedback loading={cal.loading && !cal.data} error={cal.error} onRetry={cal.reload} />
        <div className="am-cal">
          {WEEK.map((w) => <div key={w} className="am-cal__dow">{w}</div>)}
          {cells.map((d, i) => {
            if (!d) return <div key={`b${i}`} className="am-cal__cell am-cal__cell--blank" />;
            const k = dayKey(d);
            const ev = byDay[k] || [];
            return (
              <button type="button" key={k} className={`am-cal__cell${k === sel ? " is-selected" : ""}${k === todayKey ? " is-today" : ""}`} onClick={() => setSel(k)}>
                <b>{d.getDate()}</b>
                {ev.slice(0, 2).map((e) => <span key={`${e.kind}${e.id}`} className={`am-ev am-ev--${kindClass(e)}`}>{fmtTime(e.start)} {e.lead_name}</span>)}
                {ev.length > 2 && <em>+{ev.length - 2} more</em>}
              </button>
            );
          })}
        </div>
      </Card>
      <Card title={new Date(`${sel}T00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}>
        {picked.length === 0 && <p className="am-muted">Nothing scheduled.</p>}
        {picked.length > 0 && (
          <DataTable rows={picked} rowKey={(e) => `${e.kind}${e.id}`} columns={[
            { header: "Time", render: (e) => fmtTime(e.start) },
            { header: "Lead", render: (e) => <div className="am-cell">{e.lead_name}<small>{e.reference}</small></div> },
            { header: "Type", render: (e) => (e.kind === "activity" ? "Activity" : "Follow-up") },
            { header: "Assigned to", render: (e) => e.assigned_to_name || "Unassigned" },
            { header: "Status", render: (e) => <Badge value={e.display_status} /> },
          ]} />
        )}
      </Card>
    </Page>
  );
}