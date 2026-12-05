import { api, useLoad } from "../orgApi";
import { BarList, Card, ColumnChart, ErrorState, LoadingState, PageHeader } from "../ui";

export default function Analytics() {
  const { data: s, error, loading, reload } = useLoad(() => api("/dashboard/stats/"), []);
  const header = <PageHeader title="Analytics" sub="Users and activity in your organization" />;

  if (loading) return <>{header}<LoadingState /></>;
  if (error) return <>{header}<ErrorState message={error} onRetry={reload} /></>;

  return (
    <>
      {header}
      <div className="cd-grid">
        <Card title="New users per month">
          <ColumnChart rows={s.monthly_users} title="New users per month, last 6 months" />
        </Card>
        {s.activity_daily.length > 0 && (
          <Card title="Activity in the last 14 days">
            <ColumnChart rows={s.activity_daily} title="Administrative actions per day, last 14 days" />
          </Card>
        )}
        <Card title="Users by role"><BarList rows={s.roles} /></Card>
        <Card title="Users by team"><BarList rows={s.teams} /></Card>
      </div>
    </>
  );
}