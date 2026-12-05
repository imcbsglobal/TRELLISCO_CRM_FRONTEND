import { useState } from "react";
import { actionLabel, fmtDateTime, useLoad } from "../ceo_section/orgApi";
import { teamService } from "./teamApi";
import { Card, DataTable, EmptyState, ErrorState, LoadingState, PageHeader, Pagination } from "../ceo_section/ui";
import { TeamSelect } from "./TeamBits";

const ACTIONS = ["team_created", "team_updated", "team_activated", "team_deactivated", "team_leader_assigned",
  "team_leader_changed", "team_leader_removed", "team_member_added", "team_member_removed"];

export default function TeamActivityHistory() {
  const [team, setTeam] = useState("");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useLoad(() => teamService.activity({ page, team, action }), [page, team, action]);
  const rows = data?.results || [];
  return (
    <>
      <PageHeader title="Team Activity History" sub="Team changes in your organization" />
      <div className="cd-filters">
        <div style={{ width: 260 }}><TeamSelect value={team} onChange={(v) => { setPage(1); setTeam(v); }} allowEmpty /></div>
        <select className="cd-sel" aria-label="Activity" value={action} onChange={(e) => { setPage(1); setAction(e.target.value); }}>
          <option value="">All activities</option>{ACTIONS.map((a) => <option key={a} value={a}>{actionLabel(a)}</option>)}
        </select>
      </div>
      {error ? <ErrorState message={error} onRetry={reload} />
        : loading && !rows.length ? <LoadingState />
        : !rows.length ? <Card><EmptyState title="No activity found" hint="Team changes will be listed here." /></Card>
        : (
          <>
            <Card><DataTable rows={rows} columns={[
              { header: "Activity", render: (a) => actionLabel(a.action) },
              { header: "Team", key: "team" },
              { header: "Performed by", key: "actor" },
              { header: "Affected employee", render: (a) => a.affected || "—" },
              { header: "Date and time", render: (a) => fmtDateTime(a.when) },
              { header: "Details", render: (a) => a.details || "—" },
            ]} /></Card>
            <Pagination page={page} count={data.count} pageSize={20} onPage={setPage} noun="activities" />
          </>
        )}
    </>
  );
}