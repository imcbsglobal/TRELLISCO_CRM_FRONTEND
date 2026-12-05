// Activity Dashboard, All / My / Team Activities, Create Activity.
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BarList, Card, ColumnChart, DataTable, Pagination, StatCard } from "../ceo_section/ui";
import { activityApi } from "./activityService";
import ActivityForm from "./ActivityForm";
import { useRowActions } from "./Actions";
import { BASE, Badge, Feedback, Filters, PAGE_SIZE, Page, fmtDateTime, people, useAsync, useOptions } from "./activityUi";

const NewButton = ({ can }) => {
  const nav = useNavigate();
  return can?.create ? <button type="button" className="cd-btn" onClick={() => nav(`${BASE}/create`)}>New activity</button> : null;
};

const columns = (renderActions) => [
  { header: "Ref", render: (r) => r.reference },
  { header: "Activity", render: (r) => <div className="am-cell"><strong>{r.title}</strong><small>{r.type_label}</small></div> },
  { header: "Lead", render: (r) => <div className="am-cell">{r.lead_name}<small>{r.lead_reference}</small></div> },
  { header: "Assigned to", render: (r) => r.assigned_to_name || "—" },
  { header: "Date & time", render: (r) => fmtDateTime(r.activity_at) },
  { header: "Priority", render: (r) => <Badge value={r.priority} label={r.priority_label} /> },
  { header: "Status", render: (r) => <Badge value={r.status} label={r.status_label} /> },
  { header: "", render: renderActions },
];

export function ActivityDashboard() {
  const { data: o } = useOptions();
  const dash = useAsync(() => activityApi.activityDashboard(), []);
  const recent = useAsync(() => activityApi.activities("", { page_size: 6 }), []);
  const { renderActions, modal } = useRowActions("activity", () => { recent.reload(); dash.reload(); }, o?.can);
  const a = dash.data?.activity;
  const cards = a?.cards;
  const trend = (a?.daily_trend || []).slice(-14).map((d) => ({ label: d.date.slice(8), value: d.activities }));
  const types = (a?.type_distribution || []).filter((t) => t.count > 0).map((t) => ({ name: t.label, count: t.count }));
  const rows = recent.data?.results || [];
  return (
    <Page title="Activity dashboard" subtitle="Calls, meetings and visits across your leads." actions={<NewButton can={o?.can} />}>
      <Feedback loading={dash.loading && !dash.data} error={dash.error} onRetry={dash.reload} />
      {cards && (
        <div className="cd-kpis">
          <Link className="am-link" to={`${BASE}/activities`}><StatCard label="Total activities" value={cards.total} /></Link>
          <StatCard label={<>Pending<small className="am-note">{cards.in_progress} in progress</small></>} value={cards.pending} />
          <StatCard label="Completed" value={cards.completed} />
          <StatCard label="Today's activities" value={cards.today} />
        </div>
      )}
      {a && (
        <div className="cd-grid">
          <Card title="Last 14 days"><ColumnChart rows={trend} title="Activities per day over the last 14 days" /></Card>
          <Card title="By type"><BarList rows={types} /></Card>
        </div>
      )}
      <Card title="Recent activities">
        <Feedback loading={recent.loading && !recent.data} error={recent.error} onRetry={recent.reload}
          empty={!recent.loading && !recent.error && !rows.length && "No activities yet."} />
        {rows.length > 0 && <DataTable columns={columns(renderActions)} rows={rows} />}
      </Card>
      {modal}
    </Page>
  );
}

const TITLES = {
  "": ["All activities", "Every activity inside your access."],
  mine: ["My activities", "Activities assigned to you."],
  team: ["Team activities", "Activities of the teams you lead or belong to."],
};

export function ActivityList({ scope = "" }) {
  const { data: o } = useOptions();
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const patch = (p) => { setFilters((f) => ({ ...f, ...p })); setPage(1); };
  const list = useAsync(() => activityApi.activities(scope, { ...filters, page, page_size: PAGE_SIZE }), [scope, JSON.stringify(filters), page]);
  const { renderActions, modal } = useRowActions("activity", list.reload, o?.can);
  const rows = list.data?.results || [];
  const selects = [
    { key: "type", placeholder: "All types", options: o?.activity_types },
    { key: "priority", placeholder: "All priorities", options: o?.priorities },
    { key: "status", placeholder: "All statuses", options: o?.activity_statuses },
    ...(scope === "mine" ? [] : [{ key: "employee", placeholder: "All employees", options: people(o?.employees) }]),
  ];
  const [title, subtitle] = TITLES[scope];
  return (
    <Page title={title} subtitle={subtitle} actions={<NewButton can={o?.can} />}>
      <Card>
        <Filters value={filters} onChange={patch} selects={selects} />
        <Feedback loading={list.loading && !list.data} error={list.error} onRetry={list.reload}
          empty={!list.loading && !list.error && !rows.length && "No activities match these filters."} />
        {rows.length > 0 && <DataTable columns={columns(renderActions)} rows={rows} />}
        <Pagination page={page} count={list.data?.count || 0} pageSize={PAGE_SIZE} onPage={setPage} noun="activities" />
      </Card>
      {modal}
    </Page>
  );
}

export function CreateActivityPage() {
  const nav = useNavigate();
  return (
    <Page title="Create activity" subtitle="Record a customer interaction or plan one.">
      <Card className="am-form-card">
        <ActivityForm onSaved={() => nav(`${BASE}/activities`)} onCancel={() => nav(-1)} />
      </Card>
    </Page>
  );
}