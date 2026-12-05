// Call History (activities of type CALL) and an Overview page that switches between the two dashboards.
import { useState } from "react";
import { Card, DataTable, Pagination } from "../ceo_section/ui";
import { activityApi } from "./activityService";
import { useRowActions } from "./Actions";
import { ActivityDashboard } from "./ActivityPages";
import { FollowUpDashboard } from "./FollowUpPages";
import { Badge, Feedback, Filters, PAGE_SIZE, Page, fmtDateTime, people, useAsync, useOptions } from "./activityUi";

const duration = (r) => {
  if (!r.end_at || !r.activity_at) return "—";
  const mins = Math.round((new Date(r.end_at) - new Date(r.activity_at)) / 60000);
  return mins >= 0 ? `${mins} min` : "—";
};

const columns = (renderActions) => [
  { header: "Ref", render: (r) => r.reference },
  { header: "Lead", render: (r) => <div className="am-cell">{r.lead_name}<small>{r.lead_phone || r.lead_reference}</small></div> },
  { header: "Called by", render: (r) => r.assigned_to_name || "—" },
  { header: "Date & time", render: (r) => fmtDateTime(r.activity_at) },
  { header: "Duration", render: duration },
  { header: "Outcome", render: (r) => r.outcome || "—" },
  { header: "Status", render: (r) => <Badge value={r.status} label={r.status_label} /> },
  { header: "", render: renderActions },
];

export function CallHistory() {
  const { data: o } = useOptions();
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const patch = (p) => { setFilters((f) => ({ ...f, ...p })); setPage(1); };
  const list = useAsync(
    () => activityApi.activities("", { ...filters, type: "CALL", page, page_size: PAGE_SIZE }),
    [JSON.stringify(filters), page],
  );
  const { renderActions, modal } = useRowActions("activity", list.reload, o?.can);
  const rows = list.data?.results || [];
  const selects = [
    { key: "status", placeholder: "All statuses", options: o?.activity_statuses },
    { key: "employee", placeholder: "All employees", options: people(o?.employees) },
  ];
  return (
    <Page title="Call history" subtitle="All calls made by your team.">
      <Card>
        <Filters value={filters} onChange={patch} selects={selects} />
        <Feedback loading={list.loading && !list.data} error={list.error} onRetry={list.reload}
          empty={!list.loading && !list.error && !rows.length && "No calls match these filters."} />
        {rows.length > 0 && <DataTable columns={columns(renderActions)} rows={rows} />}
        <Pagination page={page} count={list.data?.count || 0} pageSize={PAGE_SIZE} onPage={setPage} noun="calls" />
      </Card>
      {modal}
    </Page>
  );
}

export function Overview() {
  const [tab, setTab] = useState("activity");
  return (
    <>
      <div className="am-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "activity"} className={tab === "activity" ? "is-on" : ""} onClick={() => setTab("activity")}>Activities</button>
        <button type="button" role="tab" aria-selected={tab === "followup"} className={tab === "followup" ? "is-on" : ""} onClick={() => setTab("followup")}>Follow-ups</button>
      </div>
      {tab === "activity" ? <ActivityDashboard /> : <FollowUpDashboard />}
    </>
  );
}