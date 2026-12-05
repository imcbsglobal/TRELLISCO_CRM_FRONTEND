import { Link, useOutletContext, useParams } from "react-router-dom";
import { actionLabel, fmtDate, fmtDateTime, useLoad } from "../ceo_section/orgApi";
import { teamService } from "./teamApi";
import { Card, DataTable, EmptyState, ErrorState, LoadingState, PageHeader, StatusPill } from "../ceo_section/ui";

export default function TeamDetails() {
  const { id } = useParams();
  const { perms } = useOutletContext();
  const t = useLoad(() => teamService.get(id), [id]);
  const m = useLoad(() => teamService.members(id), [id]);
  const l = useLoad(() => teamService.leader(id), [id]);
  const a = useLoad(() => teamService.activity({ team: id, page_size: 10 }), [id]);
  const back = <Link className="cd-btn ghost" to="/dashboard/teams">Back to teams</Link>;

  if (t.loading) return <><PageHeader title="Team" actions={back} /><LoadingState /></>;
  if (t.error) return <><PageHeader title="Team" actions={back} /><ErrorState message={t.error} onRetry={t.reload} /></>;
  const team = t.data;
  const canAssign = !!perms["team_management.assign"];

  return (
    <>
      <PageHeader title={team.name} sub={`${team.code} · ${team.department?.name || "No department"}`}
        actions={<>{canAssign && <Link className="cd-btn ghost" to={`/dashboard/teams/leaders?team=${team.id}`}>Assign leader</Link>}
          {canAssign && <Link className="cd-btn ghost" to={`/dashboard/teams/members?team=${team.id}`}>Manage members</Link>}{back}</>} />
      <div className="cd-grid">
        <Card title="Details">
          <dl className="cd-dl">
            <dt>Status</dt><dd><StatusPill state={team.status} /></dd>
            <dt>Description</dt><dd>{team.description || "—"}</dd>
            <dt>Team leader</dt><dd>{team.leader ? `${team.leader.name} (${team.leader.role?.name || "—"})` : "Not assigned"}</dd>
            <dt>Members</dt><dd>{team.member_count}</dd>
            <dt>Created</dt><dd>{fmtDate(team.created_at)}{team.created_by ? ` by ${team.created_by}` : ""}</dd>
          </dl>
        </Card>
        <Card title="Leader history">
          {l.data?.history.length ? (
            <DataTable rows={l.data.history} rowKey={(_, i) => i} columns={[
              { header: "Leader", render: (h) => h.employee.name },
              { header: "From", render: (h) => fmtDate(h.start_date) },
              { header: "To", render: (h) => (h.is_active ? "Current" : fmtDate(h.end_date)) },
              { header: "Assigned by", key: "assigned_by" },
            ]} />
          ) : <EmptyState title="No leader assigned yet" />}
        </Card>
        <Card title="Members">
          {m.data?.members.length ? (
            <DataTable rows={m.data.members} rowKey={(r) => r.employee.id} columns={[
              { header: "Name", render: (r) => r.employee.name },
              { header: "Role", render: (r) => r.employee.role?.name || "—" },
              { header: "Department", render: (r) => r.employee.department || "—" },
              { header: "Status", render: (r) => <StatusPill state={r.employee.state} /> },
              { header: "Joined", render: (r) => fmtDate(r.joined_at) },
            ]} />
          ) : <EmptyState title="No members yet" />}
        </Card>
        <Card title="Recent activity">
          {a.data?.results.length ? (
            <DataTable rows={a.data.results} columns={[
              { header: "Activity", render: (x) => actionLabel(x.action) },
              { header: "By", key: "actor" },
              { header: "Employee", render: (x) => x.affected || "—" },
              { header: "When", render: (x) => fmtDateTime(x.when) },
            ]} />
          ) : <EmptyState title="No activity yet" />}
        </Card>
      </div>
    </>
  );
}