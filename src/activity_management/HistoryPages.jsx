// Activity History and Follow-up History feeds.
import { useState } from "react";
import { Card, Pagination } from "../ceo_section/ui";
import { activityApi } from "./activityService";
import { Feedback, Filters, PAGE_SIZE, Page, Timeline, fmtDateTime, useAsync, useOptions } from "./activityUi";

const show = (v) => (v == null || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));
const diff = (prev = {}, next = {}) => Object.keys(next).map((k) => `${k.replace(/_/g, " ")}: ${show(prev[k])} → ${show(next[k])}`).join(" | ");

function Feed({ title, subtitle, load, toItem, empty }) {
  const { data: o } = useOptions();
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const patch = (p) => { setFilters((f) => ({ ...f, ...p })); setPage(1); };
  const list = useAsync(() => load({ ...filters, page, page_size: PAGE_SIZE }), [JSON.stringify(filters), page]);
  const rows = list.data?.results || [];
  return (
    <Page title={title} subtitle={subtitle}>
      <Card>
        <Filters search={false} value={filters} onChange={patch} selects={[{ key: "action", placeholder: "All actions", options: o?.history_actions }]} />
        <Feedback loading={list.loading && !list.data} error={list.error} onRetry={list.reload} empty={!list.loading && !list.error && !rows.length && empty} />
        {rows.length > 0 && <Timeline items={rows.map(toItem)} />}
        <Pagination page={page} count={list.data?.count || 0} pageSize={PAGE_SIZE} onPage={setPage} noun="entries" />
      </Card>
    </Page>
  );
}

export const ActivityHistory = () => (
  <Feed title="Activity history" subtitle="Every change made to activities, newest first." empty="No activity history yet."
    load={activityApi.activityHistory}
    toItem={(h) => ({ key: h.id, action: h.action, at: h.created_at, title: `${h.activity_reference} · ${h.activity_title}`,
      meta: `By ${h.changed_by_name}`, note: diff(h.previous_values, h.new_values), reason: h.reason })} />
);

export const FollowUpHistory = () => (
  <Feed title="Follow-up history" subtitle="Completions, reschedules and reassignments." empty="No follow-up history yet."
    load={activityApi.followUpHistory}
    toItem={(h) => ({
      key: h.id, action: h.action, at: h.changed_at, title: `${h.follow_up_reference} · ${h.lead_name}`, meta: `By ${h.changed_by_name}`,
      reason: h.reason,
      note: [h.new_due_at && `Due: ${fmtDateTime(h.previous_due_at)} → ${fmtDateTime(h.new_due_at)}`,
        h.new_status && `Status: ${h.previous_status || "—"} → ${h.new_status}`,
        h.new_employee_name && `Assigned: ${h.previous_employee_name || "—"} → ${h.new_employee_name}`].filter(Boolean).join(" | ") })} />
);