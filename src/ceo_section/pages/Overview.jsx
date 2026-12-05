import { useOutletContext } from "react-router-dom";
import { actionLabel, api, fmtDate, fmtDateTime, fullName, useLoad } from "../orgApi";
import Avatar from "./Avatar";
import { BarList, Card, ColumnChart, DataTable, EmptyState, ErrorState, LoadingState, PageHeader, StatCard, StatusPill } from "../ui";

// One dashboard: summary numbers, charts, and recent records, all from a single stats call.
export default function Overview() {
  const { me } = useOutletContext();
  const { data: s, error, loading, reload } = useLoad(() => api("/dashboard/stats/"), []);
  const first = me.employee.first_name || me.employee.username;
  const header = <PageHeader title="Dashboard" sub={`Welcome back, ${first}`} />;

  if (loading) return <>{header}<LoadingState /></>;
  if (error) return <>{header}<ErrorState message={error} onRetry={reload} /></>;

  const kpis = [
    ["Total users", s.total, "users"], ["Active users", s.active, "check"], ["Inactive users", s.inactive, "off"],
    ["Teams", s.teams_total, "team-project"], ["Projects", s.projects_total, "folder"],
  ];

  return (
    <>
      {header}

      <section className="cd-kpis" aria-label="Summary">
        {kpis.map(([label, v, icon]) => <StatCard key={label} label={label} value={v} icon={icon} />)}
      </section>

      <div className="cd-grid">
        <Card title="New users per month">
          <ColumnChart rows={s.monthly_users} title="New users per month, last 6 months" />
        </Card>
        <Card title="Activity in the last 14 days">
          <ColumnChart rows={s.activity_daily} title="Administrative actions per day, last 14 days" />
        </Card>

        <Card title="Users by role">
          <BarList rows={s.roles.map((r) => ({ name: r.name, count: r.count }))} />
        </Card>
        <Card title="Users by team">
          <BarList rows={s.teams} />
        </Card>

        <Card title="Recently created users">
          {s.recent_users.length ? (
            <DataTable
              rows={s.recent_users}
              columns={[
                { header: "Name", render: (u) => <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}><Avatar user={u} />{fullName(u)}</span> },
                { header: "Role", render: (u) => u.role?.name || "—" },
                { header: "Status", render: (u) => <StatusPill state={u.account_state} /> },
                { header: "Created", render: (u) => fmtDate(u.created_at) },
              ]}
            />
          ) : <EmptyState title="No users yet" hint="Users you add will appear here." />}
        </Card>
        <Card title="Recent activities">
          {s.activity.length ? (
            <DataTable
              rows={s.activity}
              rowKey={(_, i) => i}
              columns={[
                { header: "Activity", render: (a) => actionLabel(a.action) },
                { header: "By", key: "actor" },
                { header: "When", render: (a) => fmtDateTime(a.when) },
              ]}
            />
          ) : <EmptyState title="No activity yet" hint="Administrative actions will be listed here." />}
        </Card>
      </div>
    </>
  );
}