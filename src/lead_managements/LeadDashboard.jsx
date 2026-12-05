import { leadService, useLoad, useStatusRegistry } from "./leadService";
import { SOURCE, SOURCE_COLOR } from "./leadConstants";
import { Card, ColumnChart, ErrorState, LoadingState, PageHeader } from "./leadParts";

// [label, key in data.cards, colour, suffix]
const TILES = [
  ["Total leads", "total", "#579bfc"], ["Unassigned", "unassigned", "#fdab3d"], ["Assigned", "assigned", "#a25ddc"],
  ["Converted", "converted", "#00c875"], ["Lost", "lost", "#df2f4a"],
  ["Conversion rate", "conversion_rate", "#037f4c", "%"], ["Overdue follow-ups", "overdue_follow_ups", "#e2445c"],
];

// Horizontal bars, each in its own colour.
function ColorBars({ rows }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  if (!rows.length) return <p className="cd-sub">Nothing to show yet.</p>;
  return (
    <ul className="ld-bars">
      {rows.map((r) => (
        <li key={r.name}>
          <span className="ld-bar-name">{r.name}</span>
          <span className="ld-bar-track"><span style={{ width: `${(r.count / max) * 100}%`, background: r.color }} /></span>
          <span className="ld-bar-n">{r.count}</span>
        </li>
      ))}
    </ul>
  );
}

export default function LeadDashboard() {
  useStatusRegistry();   // lead type names and colours
  const { data, error, loading, reload } = useLoad(() => leadService.dashboard(), []);

  if (loading && !data) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const c = data.cards || {};
  const month = (m) => ({ label: m.label || m.month, value: m.count });
  const pipeline = (data.status_distribution || []).map((x) => ({ name: x.label, count: x.count, color: x.color }));
  const sources = (data.source_distribution || []).map((r) => ({ name: SOURCE[r.key] || r.label || r.key, count: r.count, color: SOURCE_COLOR[r.key] || "#c4c4c4" }));
  const total = pipeline.reduce((n, r) => n + r.count, 0);

  return (
    <>
      <PageHeader title="Lead dashboard" sub="Where your leads stand right now." />
      <div className="ld-tiles">
        {TILES.map(([label, key, color, suffix = ""]) => (
          <div key={key} className="ld-tile" style={{ "--c": color }}>
            <span>{label}</span>
            <strong>{c[key] ?? 0}{suffix}</strong>
          </div>
        ))}
      </div>
      <div className="cd-grid">
        <Card title="Pipeline">
          {total > 0 && (
            <div className="ld-stack" role="img" aria-label="Share of leads by status">
              {pipeline.filter((r) => r.count).map((r) => <span key={r.name} style={{ flex: r.count, background: r.color }} title={`${r.name}: ${r.count}`} />)}
            </div>
          )}
          <ColorBars rows={pipeline} />
        </Card>
        <Card title="Leads by source"><ColorBars rows={sources} /></Card>
        <Card title="Leads created per month">
          <ColumnChart title="Leads created per month" rows={(data.monthly_generation || []).map(month)} />
        </Card>
        <Card title="Conversions per month">
          <ColumnChart title="Conversions per month" rows={(data.monthly_conversion || []).map(month)} />
        </Card>
      </div>
    </>
  );
}