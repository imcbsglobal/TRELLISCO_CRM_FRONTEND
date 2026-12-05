import { Link } from "react-router-dom";
import { actionLabel, fmtDate, fmtDateTime, useLoad } from "../ceo_section/orgApi";
import { teamService } from "./teamApi";
import { BarList, Card, DataTable, EmptyState, ErrorState, LoadingState, PageHeader, StatCard, StatusPill } from "../ceo_section/ui";

export default function TeamDashboard() {
  const { data: s, error, loading, reload } = useLoad(() => teamService.stats(), []);
  const header = <PageHeader title="Team Dashboard" sub="Teams, leaders and members in your organization" />;
  if (loading) return <>{header}<LoadingState /></>;
  if (error) return <>{header}<ErrorState message={error} onRetry={reload} /></>;
  const kpis = [["Total teams", s.total, "team-project"], ["Active teams", s.active, "check"], ["Inactive teams", s.inactive, "off"],
    ["Team leaders", s.leaders, "access"], ["Team members", s.members, "users"], ["Teams without a leader", s.without_leader, "activities"]];
  return (
    <>
      {header}
      <section className="cd-kpis" aria-label="Summary">{kpis.map(([l, v, icon]) => <StatCard key={l} label={l} value={v} icon={icon} />)}</section>
      <div className="cd-grid">
        <Card title="Teams by department"><BarList rows={s.by_department} /></Card>
        <Card title="Members per team"><BarList rows={s.members_per_team} /></Card>
        <Card title="Recently created teams">
          {s.recent_teams.length ? (
            <DataTable rows={s.recent_teams} columns={[
              { header: "Team", render: (t) => <Link to={`/dashboard/teams/${t.id}`}>{t.name}</Link> },
              { header: "Leader", render: (t) => t.leader?.name || "—" },
              { header: "Status", render: (t) => <StatusPill state={t.status} /> },
              { header: "Created", render: (t) => fmtDate(t.created_at) },
            ]} />
          ) : <EmptyState title="No teams yet" hint="Teams you create will appear here." />}
        </Card>
        <Card title="Recent team activity">
          {s.activity.length ? (
            <DataTable rows={s.activity} columns={[
              { header: "Activity", render: (a) => actionLabel(a.action) },
              { header: "Team", key: "team" },
              { header: "By", key: "actor" },
              { header: "When", render: (a) => fmtDateTime(a.when) },
            ]} />
          ) : <EmptyState title="No activity yet" hint="Team changes will be listed here." />}
        </Card>
      </div>
    </>
  );
}